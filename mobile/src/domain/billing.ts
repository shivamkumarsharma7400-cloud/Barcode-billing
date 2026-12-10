import {
  ActiveCartState,
  CartItem,
  CartTotals,
  Invoice,
  InvoiceLineSnapshot,
  PaymentMethod,
  Product,
  ShopProfile,
  TaxGroupBreakdown,
} from './types';
import { APP_BRAND } from '../config/brand';

function formatRatePercent(bps: number): string {
  const pct = bps / 100;
  return Number.isInteger(pct) ? `${pct}%` : `${pct.toFixed(1)}%`;
}

/**
 * Computes consistent integer-paise cart totals and grouped CGST/SGST breakdowns.
 * Ensures cart, invoice detail, shared receipt, and thermal receipt agree to the paisa.
 */
export function calculateCartTotals(cart: ActiveCartState): CartTotals {
  let distinctItems = 0;
  let totalQty = 0;
  let subtotalPaise = 0;

  const groupMap = new Map<
    string,
    { gstRateBps: number; taxInclusive: boolean; grossPaise: number }
  >();

  for (const item of cart.items) {
    if (item.quantity <= 0) continue;
    distinctItems += 1;
    totalQty += item.quantity;
    const linePaise = item.unitPricePaise * item.quantity;
    subtotalPaise += linePaise;

    if (item.gstRateBps > 0) {
      const key = `${item.gstRateBps}_${item.taxInclusive ? 'inc' : 'exc'}`;
      const existing = groupMap.get(key);
      if (existing) {
        existing.grossPaise += linePaise;
      } else {
        groupMap.set(key, {
          gstRateBps: item.gstRateBps,
          taxInclusive: item.taxInclusive,
          grossPaise: linePaise,
        });
      }
    }
  }

  const sortedGroups = Array.from(groupMap.values()).sort((a, b) => {
    if (a.gstRateBps !== b.gstRateBps) return a.gstRateBps - b.gstRateBps;
    return a.taxInclusive === b.taxInclusive ? 0 : a.taxInclusive ? -1 : 1;
  });

  let includedTaxPaise = 0;
  let exclusiveTaxPaise = 0;
  const taxGroups: TaxGroupBreakdown[] = [];

  for (const grp of sortedGroups) {
    let totalTaxPaise: number;
    let taxableValuePaise: number;
    if (grp.taxInclusive) {
      totalTaxPaise = Math.round(
        (grp.grossPaise * grp.gstRateBps) / (10000 + grp.gstRateBps),
      );
      taxableValuePaise = grp.grossPaise - totalTaxPaise;
      includedTaxPaise += totalTaxPaise;
    } else {
      taxableValuePaise = grp.grossPaise;
      totalTaxPaise = Math.round((grp.grossPaise * grp.gstRateBps) / 10000);
      exclusiveTaxPaise += totalTaxPaise;
    }
    const halfCgst = Math.floor(totalTaxPaise / 2);
    const halfSgst = totalTaxPaise - halfCgst;
    const halfBps = grp.gstRateBps / 2;

    taxGroups.push({
      gstRateBps: grp.gstRateBps,
      gstRateLabel: formatRatePercent(grp.gstRateBps),
      cgstRateLabel: formatRatePercent(halfBps),
      sgstRateLabel: formatRatePercent(halfBps),
      taxInclusive: grp.taxInclusive,
      taxableValuePaise,
      cgstPaise: halfCgst,
      sgstPaise: halfSgst,
      totalTaxPaise,
    });
  }

  const extraChargePaise = cart.extraCharge ? Math.max(0, cart.extraCharge.amountPaise) : 0;
  const rawDiscountPaise = cart.discount ? Math.max(0, cart.discount.amountPaise) : 0;
  const preDiscountTotal = subtotalPaise + exclusiveTaxPaise + extraChargePaise;
  const discountPaise = Math.min(rawDiscountPaise, preDiscountTotal);
  const totalPaise = Math.max(0, preDiscountTotal - discountPaise);

  return {
    distinctItems,
    totalQty,
    subtotalPaise,
    exclusiveTaxPaise,
    includedTaxPaise,
    extraChargePaise,
    discountPaise,
    totalPaise,
    taxGroups,
  };
}

export function createEmptyCart(): ActiveCartState {
  return {
    mode: 'retail',
    items: [],
    customer: null,
    extraCharge: null,
    discount: null,
    paymentMethod: 'cash',
    lastAddedProductId: null,
    updatedAt: new Date().toISOString(),
  };
}

export function addProductToCart(
  cart: ActiveCartState,
  product: Product,
  deltaQty = 1,
): ActiveCartState {
  const existingIndex = cart.items.findIndex((i) => i.productId === product.id);
  const nextItems = [...cart.items];

  if (existingIndex >= 0) {
    const existing = nextItems[existingIndex];
    const nextQty = existing.quantity + deltaQty;
    if (nextQty <= 0) {
      nextItems.splice(existingIndex, 1);
    } else {
      nextItems[existingIndex] = { ...existing, quantity: nextQty };
    }
  } else if (deltaQty > 0) {
    nextItems.push({
      productId: product.id,
      name: product.name,
      unitPricePaise: product.pricePaise,
      quantity: deltaQty,
      taxInclusive: product.taxInclusive,
      gstRateBps: product.gstRateBps,
      hsnSac: product.hsnSac,
      unitLabel: product.unitLabel,
      categoryIcon: product.categoryIcon,
    });
  }

  return {
    ...cart,
    items: nextItems,
    lastAddedProductId: deltaQty > 0 ? product.id : cart.lastAddedProductId,
    updatedAt: new Date().toISOString(),
  };
}

export function updateCartItemQuantity(
  cart: ActiveCartState,
  productId: string,
  nextQty: number,
): ActiveCartState {
  const nextItems =
    nextQty <= 0
      ? cart.items.filter((i) => i.productId !== productId)
      : cart.items.map((i) =>
          i.productId === productId ? { ...i, quantity: nextQty } : i,
        );

  return {
    ...cart,
    items: nextItems,
    lastAddedProductId:
      cart.lastAddedProductId === productId && nextQty <= 0
        ? nextItems[nextItems.length - 1]?.productId ?? null
        : cart.lastAddedProductId,
    updatedAt: new Date().toISOString(),
  };
}

export function formatInvoiceNumber(prefix: string, seq: number): string {
  const cleanPrefix = (prefix || APP_BRAND.defaultInvoicePrefix).trim().toUpperCase();
  return `${cleanPrefix}-${seq.toString().padStart(4, '0')}`;
}

export function paymentMethodDisplayName(method: PaymentMethod): string {
  switch (method) {
    case 'cash':
      return 'Cash';
    case 'card':
      return 'Card';
    case 'qr_upi':
      return APP_BRAND.qrPaymentLabel;
  }
}

export function buildInvoiceFromCart(
  cart: ActiveCartState,
  shop: ShopProfile,
  id: string,
  invoiceNumber: string,
  createdAtIso: string,
): Invoice {
  const totals = calculateCartTotals(cart);
  const items: InvoiceLineSnapshot[] = cart.items
    .filter((i) => i.quantity > 0)
    .map((i) => ({
      productId: i.productId,
      name: i.name,
      unitPricePaise: i.unitPricePaise,
      quantity: i.quantity,
      lineTotalPaise: i.unitPricePaise * i.quantity,
      taxInclusive: i.taxInclusive,
      gstRateBps: i.gstRateBps,
      hsnSac: i.hsnSac,
      unitLabel: i.unitLabel,
      categoryIcon: i.categoryIcon,
    }));

  const operatorName = shop.operatorName.trim() || 'Owner';

  return {
    id,
    invoiceNumber,
    mode: cart.mode,
    createdAtIso,
    items,
    customer: cart.customer ? { ...cart.customer } : null,
    extraCharge: cart.extraCharge ? { ...cart.extraCharge } : null,
    discount: cart.discount ? { ...cart.discount } : null,
    subtotalPaise: totals.subtotalPaise,
    exclusiveTaxPaise: totals.exclusiveTaxPaise,
    includedTaxPaise: totals.includedTaxPaise,
    totalPaise: totals.totalPaise,
    taxGroups: totals.taxGroups,
    paymentMethod: cart.paymentMethod,
    paymentStatusNote: `Recorded locally as ${paymentMethodDisplayName(cart.paymentMethod)} (manual POS confirmation)`,
    operatorName,
    reverseCharge: false,
    history: [
      {
        actor: operatorName,
        action: 'Sale recorded',
        timestampIso: createdAtIso,
        amountPaise: totals.totalPaise,
      },
    ],
    shopSnapshot: { ...shop },
  };
}

/**
 * Generates an NPCI UPI payment URI only when a valid merchant VPA is configured.
 */
export function buildMerchantUpiUri(invoice: Invoice): string | null {
  const vpa = invoice.shopSnapshot.upiId.trim();
  if (!vpa || !vpa.includes('@')) {
    return null;
  }
  const payee = (invoice.shopSnapshot.upiPayeeName || invoice.shopSnapshot.shopName).trim();
  const amountRupees = (invoice.totalPaise / 100).toFixed(2);
  const params = new URLSearchParams({
    pa: vpa,
    pn: payee,
    am: amountRupees,
    cu: 'INR',
    tn: `Bill ${invoice.invoiceNumber}`,
  });
  return `upi://pay?${params.toString()}`;
}
