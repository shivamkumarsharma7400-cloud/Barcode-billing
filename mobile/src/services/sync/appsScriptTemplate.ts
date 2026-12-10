/**
 * Exact copy-paste ready Google Apps Script backend for KartPOS Google Sheets Sync.
 */
export const GOOGLE_SHEETS_APPS_SCRIPT = `/**
 * KartPOS — Google Sheets Sync Backend (Apps Script)
 * 1. Open your Google Sheet -> Extensions -> Apps Script
 * 2. Delete existing code, paste this script, and click Save
 * 3. Click Deploy -> New deployment -> Web app
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 4. Copy the Web App URL and paste it in KartPOS -> Settings -> Sheet
 */

const SHEETS = {
  PRODUCTS: 'Products',
  CUSTOMERS: 'Customers',
  INVOICES: 'Invoices',
};

const PRODUCT_HEADERS = [
  'id', 'name', 'barcode', 'alternateBarcodes', 'priceRupees',
  'taxRatePercent', 'taxMode', 'unit', 'hsnCode', 'category',
  'stockQty', 'lowStockThreshold', 'updatedAt'
];

const CUSTOMER_HEADERS = [
  'id', 'name', 'phone', 'gstin', 'address', 'notes',
  'totalBillsCount', 'totalSpentRupees', 'updatedAt'
];

const INVOICE_HEADERS = [
  'invoiceNumber', 'createdAt', 'billingMode', 'customerName', 'customerPhone',
  'paymentMethod', 'itemsCount', 'unitsCount', 'taxRupees', 'totalRupees',
  'itemsSummary', 'operatorName'
];

function getOrCreateSheet(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function readSheetObjects(sheet, headers) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  const values = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
  return values
    .filter(row => row.some(cell => String(cell).trim() !== ''))
    .map(row => {
      const obj = {};
      headers.forEach((h, i) => { obj[h] = row[i]; });
      return obj;
    });
}

function writeSheetObjects(sheet, headers, rows) {
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, headers.length).clearContent();
  }
  if (!rows || rows.length === 0) return;
  const matrix = rows.map(item => headers.map(h => item[h] !== undefined && item[h] !== null ? item[h] : ''));
  sheet.getRange(2, 1, matrix.length, headers.length).setValues(matrix);
}

function jsonOut(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const action = (e && e.parameter && e.parameter.action) ? e.parameter.action : 'ping';
    const prodSheet = getOrCreateSheet(SHEETS.PRODUCTS, PRODUCT_HEADERS);
    const custSheet = getOrCreateSheet(SHEETS.CUSTOMERS, CUSTOMER_HEADERS);
    const invSheet = getOrCreateSheet(SHEETS.INVOICES, INVOICE_HEADERS);

    if (action === 'pull') {
      return jsonOut({
        ok: true,
        sheetTitle: ss.getName(),
        products: readSheetObjects(prodSheet, PRODUCT_HEADERS),
        customers: readSheetObjects(custSheet, CUSTOMER_HEADERS),
        counts: {
          products: Math.max(0, prodSheet.getLastRow() - 1),
          customers: Math.max(0, custSheet.getLastRow() - 1),
          invoices: Math.max(0, invSheet.getLastRow() - 1),
        },
      });
    }

    return jsonOut({
      ok: true,
      sheetTitle: ss.getName(),
      counts: {
        products: Math.max(0, prodSheet.getLastRow() - 1),
        customers: Math.max(0, custSheet.getLastRow() - 1),
        invoices: Math.max(0, invSheet.getLastRow() - 1),
      },
    });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const body = JSON.parse((e && e.postData && e.postData.contents) ? e.postData.contents : '{}');
    const action = body.action || 'sync_all';

    const prodSheet = getOrCreateSheet(SHEETS.PRODUCTS, PRODUCT_HEADERS);
    const custSheet = getOrCreateSheet(SHEETS.CUSTOMERS, CUSTOMER_HEADERS);
    const invSheet = getOrCreateSheet(SHEETS.INVOICES, INVOICE_HEADERS);

    if (Array.isArray(body.products)) {
      writeSheetObjects(prodSheet, PRODUCT_HEADERS, body.products);
    }

    if (Array.isArray(body.customers)) {
      writeSheetObjects(custSheet, CUSTOMER_HEADERS, body.customers);
    }

    if (body.invoice) {
      const inv = body.invoice;
      invSheet.appendRow(INVOICE_HEADERS.map(h => inv[h] !== undefined && inv[h] !== null ? inv[h] : ''));
    } else if (action === 'sync_all' && Array.isArray(body.invoices) && body.invoices.length > 0) {
      const existing = readSheetObjects(invSheet, INVOICE_HEADERS);
      const seen = {};
      existing.forEach(r => { seen[String(r.invoiceNumber)] = true; });
      body.invoices.forEach(inv => {
        if (!seen[String(inv.invoiceNumber)]) {
          invSheet.appendRow(INVOICE_HEADERS.map(h => inv[h] !== undefined && inv[h] !== null ? inv[h] : ''));
        }
      });
    }

    return jsonOut({
      ok: true,
      sheetTitle: ss.getName(),
      syncedAt: new Date().toISOString(),
      counts: {
        products: Math.max(0, prodSheet.getLastRow() - 1),
        customers: Math.max(0, custSheet.getLastRow() - 1),
        invoices: Math.max(0, invSheet.getLastRow() - 1),
      },
    });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}`;
