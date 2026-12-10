import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addProductToCart,
  buildInvoiceFromCart,
  buildMerchantUpiUri,
  calculateCartTotals,
  createEmptyCart,
  formatInvoiceNumber,
  updateCartItemQuantity,
} from '../src/domain/billing';
import {
  formatInr,
  numberToIndianRupeesWords,
  parseRupeesToPaise,
} from '../src/domain/money';
import { formatThermalReceipt } from '../src/domain/receiptFormatter';
import {
  DEFAULT_DEMO_SHOP_PROFILE,
  DEMO_PRODUCTS,
} from '../src/data/demoCatalogue';
import {
  deserializeCustomerFromSheet,
  deserializeProductFromSheet,
  serializeCustomerForSheet,
  serializeInvoiceForSheet,
  serializeProductForSheet,
} from '../src/services/sync/GoogleSheetsSyncService';

test('Reference three-product demo flow produces ₹230.00 and exact inclusive GST breakdown', () => {
  let cart = createEmptyCart();
  for (const prod of DEMO_PRODUCTS) {
    cart = addProductToCart(cart, prod, 1);
  }
  const totals = calculateCartTotals(cart);

  assert.equal(totals.distinctItems, 3);
  assert.equal(totals.totalQty, 3);
  assert.equal(totals.subtotalPaise, 23000);
  assert.equal(totals.exclusiveTaxPaise, 0);
  assert.equal(totals.totalPaise, 23000);

  // 5% inclusive on ₹150.00 -> ₹7.14 (CGST ₹3.57 + SGST ₹3.57)
  // 18% inclusive on ₹80.00 -> ₹12.20 (CGST ₹6.10 + SGST ₹6.10)
  assert.equal(totals.taxGroups.length, 2);
  assert.equal(totals.taxGroups[0].gstRateBps, 500);
  assert.equal(totals.taxGroups[0].cgstPaise, 357);
  assert.equal(totals.taxGroups[0].sgstPaise, 357);
  assert.equal(totals.taxGroups[0].totalTaxPaise, 714);

  assert.equal(totals.taxGroups[1].gstRateBps, 1800);
  assert.equal(totals.taxGroups[1].cgstPaise, 610);
  assert.equal(totals.taxGroups[1].sgstPaise, 610);
  assert.equal(totals.taxGroups[1].totalTaxPaise, 1220);
});

test('Tax-exclusive product adds GST cleanly on top without floating point drift', () => {
  const exclusiveProd = {
    ...DEMO_PRODUCTS[0],
    id: 'exc-1',
    pricePaise: 10000,
    taxInclusive: false,
    gstRateBps: 1800,
  };
  let cart = createEmptyCart();
  cart = addProductToCart(cart, exclusiveProd, 2);
  const totals = calculateCartTotals(cart);

  assert.equal(totals.subtotalPaise, 20000);
  assert.equal(totals.exclusiveTaxPaise, 3600);
  assert.equal(totals.totalPaise, 23600);
});

test('Quantity updates, charges, discounts, and currency words are exact', () => {
  let cart = createEmptyCart();
  cart = addProductToCart(cart, DEMO_PRODUCTS[0], 1); // ₹50
  cart = updateCartItemQuantity(cart, DEMO_PRODUCTS[0].id, 3); // ₹150
  cart.extraCharge = { label: 'Carry bag', amountPaise: 500 }; // +₹5
  cart.discount = { label: 'Promo', amountPaise: 1000 }; // -₹10
  const totals = calculateCartTotals(cart);

  assert.equal(totals.subtotalPaise, 15000);
  assert.equal(totals.totalPaise, 14500);
  assert.equal(formatInr(23000), '₹230.00');
  assert.equal(parseRupeesToPaise('100.50'), 10050);
  assert.equal(numberToIndianRupeesWords(23000), 'Rupees Two Hundred Thirty Only');
});

test('Invoice snapshot and thermal receipt agree and wrap safely for 58mm and 80mm', () => {
  let cart = createEmptyCart();
  for (const prod of DEMO_PRODUCTS) {
    cart = addProductToCart(cart, prod, 1);
  }
  const invoiceNumber = formatInvoiceNumber(
    DEFAULT_DEMO_SHOP_PROFILE.invoicePrefix,
    DEFAULT_DEMO_SHOP_PROFILE.nextInvoiceSequence,
  );
  assert.equal(invoiceNumber, 'KHZ-0003');

  const invoice = buildInvoiceFromCart(
    cart,
    DEFAULT_DEMO_SHOP_PROFILE,
    'inv-1',
    invoiceNumber,
    '2026-11-29T13:45:00.000Z',
  );

  // Default demo profile has empty UPI ID -> no arbitrary decorative QR
  assert.equal(buildMerchantUpiUri(invoice), null);

  const doc58 = formatThermalReceipt(invoice, 58);
  assert.equal(doc58.columns, 32);
  assert.equal(doc58.upiUri, null);
  for (const line of doc58.lines) {
    assert.ok(line.length <= 32, `58mm line exceeded 32 chars: "${line}"`);
  }
  assert.ok(doc58.plainText.includes('Bill KHZ-0003'));
  assert.ok(doc58.plainText.includes('Rs.230.00'));
  assert.ok(doc58.plainText.includes('Rupees Two Hundred Thirty Only'));
  assert.ok(doc58.escPosBytes.length > 100);

  // Configured UPI ID emits valid NPCI UPI URI
  const withUpi = {
    ...invoice,
    shopSnapshot: {
      ...invoice.shopSnapshot,
      upiId: 'manistores@upi',
      upiPayeeName: 'Mani Stores',
    },
  };
  const doc80 = formatThermalReceipt(withUpi, 80);
  assert.equal(doc80.columns, 48);
  assert.ok(doc80.upiUri?.startsWith('upi://pay?'));
  for (const line of doc80.lines) {
    assert.ok(line.length <= 48, `80mm line exceeded 48 chars: "${line}"`);
  }
});

test('Google Sheets serialization round-trips products, stock, customers, and invoices', () => {
  const prod = DEMO_PRODUCTS[1]; // Dukes Waffy
  const row = serializeProductForSheet(prod);
  assert.equal(row.name, 'Dukes Waffy Choco Wafer Roll');
  assert.equal(row.priceRupees, 100);
  assert.equal(row.taxRatePercent, 5);
  assert.equal(row.taxMode, 'inclusive');
  assert.equal(row.stockQty, 18);
  assert.equal(row.lowStockThreshold, 5);

  const restored = deserializeProductFromSheet(row, 0);
  assert.ok(restored);
  assert.equal(restored.pricePaise, 10000);
  assert.equal(restored.gstRateBps, 500);
  assert.equal(restored.stockQty, 18);
  assert.deepEqual(restored.barcodes, ['TEST-1002']);

  const custRow = serializeCustomerForSheet({
    id: 'cust-1',
    name: 'Ramesh Kirana',
    phone: '9876543210',
    gstin: '33ABCDE1234F1Z5',
    address: 'Main Bazaar',
    notes: 'Regular',
    totalBillsCount: 4,
    totalSpentPaise: 46050,
    updatedAt: '2026-12-10T00:00:00.000Z',
  });
  assert.equal(custRow.totalSpentRupees, 460.5);
  const custRestored = deserializeCustomerFromSheet(custRow, 0);
  assert.ok(custRestored);
  assert.equal(custRestored.totalSpentPaise, 46050);
  assert.equal(custRestored.totalBillsCount, 4);

  let cart = createEmptyCart();
  cart = addProductToCart(cart, DEMO_PRODUCTS[0], 1);
  const inv = buildInvoiceFromCart(
    cart,
    DEFAULT_DEMO_SHOP_PROFILE,
    'inv-sheet',
    'KHZ-0009',
    '2026-12-10T00:00:00.000Z',
  );
  const invRow = serializeInvoiceForSheet(inv);
  assert.equal(invRow.invoiceNumber, 'KHZ-0009');
  assert.equal(invRow.totalRupees, 50);
  assert.equal(invRow.itemsCount, 1);
  assert.equal(invRow.unitsCount, 1);
});
