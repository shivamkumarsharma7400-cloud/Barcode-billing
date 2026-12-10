import { paymentMethodDisplayName } from '../../domain/billing';
import {
  Customer,
  Invoice,
  Product,
  ProductCategoryIcon,
} from '../../domain/types';

export interface SheetCounts {
  products: number;
  customers: number;
  invoices: number;
}

export interface SheetPingResult {
  ok: boolean;
  sheetTitle?: string;
  counts?: SheetCounts;
  error?: string;
}

export interface SheetPullResult {
  ok: boolean;
  sheetTitle?: string;
  products: Product[];
  customers: Customer[];
  counts?: SheetCounts;
  error?: string;
}

export interface SheetSyncResult {
  ok: boolean;
  sheetTitle?: string;
  syncedAt?: string;
  counts?: SheetCounts;
  error?: string;
}

const VALID_CATEGORIES: ProductCategoryIcon[] = [
  'tag',
  'wafer',
  'coffee',
  'bottle',
  'box',
];

function normalizeCategory(raw: unknown): ProductCategoryIcon {
  const s = String(raw ?? '').trim().toLowerCase() as ProductCategoryIcon;
  return VALID_CATEGORIES.includes(s) ? s : 'box';
}

function toRupeesNumber(paise: number): number {
  return Number((Math.round(paise) / 100).toFixed(2));
}

function fromRupeesToPaise(val: unknown): number {
  const num = Number(String(val ?? '0').replace(/[₹,\s]/g, ''));
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100);
}

export function serializeProductForSheet(p: Product): Record<string, string | number> {
  return {
    id: p.id,
    name: p.name,
    barcode: p.barcodes[0] ?? '',
    alternateBarcodes: p.barcodes.slice(1).join(', '),
    priceRupees: toRupeesNumber(p.pricePaise),
    taxRatePercent: p.gstRateBps / 100,
    taxMode: p.taxInclusive ? 'inclusive' : 'exclusive',
    unit: p.unitLabel ?? '',
    hsnCode: p.hsnSac ?? '',
    category: p.categoryIcon,
    stockQty: p.stockQty,
    lowStockThreshold: p.lowStockThreshold ?? 5,
    updatedAt: p.updatedAt,
  };
}

export function deserializeProductFromSheet(
  row: Record<string, unknown>,
  index: number,
): Product | null {
  const name = String(row.name ?? '').trim();
  if (!name) return null;

  const primaryBarcode = String(row.barcode ?? '').trim();
  const altBarcodes = String(row.alternateBarcodes ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const barcodes = Array.from(
    new Set([primaryBarcode, ...altBarcodes].filter(Boolean)),
  );

  const taxPct = Number(row.taxRatePercent ?? 0);
  const gstRateBps = Number.isFinite(taxPct) && taxPct >= 0 ? Math.round(taxPct * 100) : 0;
  const taxModeRaw = String(row.taxMode ?? 'inclusive').trim().toLowerCase();
  const taxInclusive = taxModeRaw !== 'exclusive';

  const stockRaw = Number(row.stockQty ?? 0);
  const thresholdRaw = Number(row.lowStockThreshold ?? 5);
  const now = new Date().toISOString();
  const updatedAt = String(row.updatedAt ?? '').trim() || now;
  const id = String(row.id ?? '').trim() || `sheet-prod-${index + 1}-${Date.now().toString(36)}`;

  return {
    id,
    name,
    pricePaise: fromRupeesToPaise(row.priceRupees),
    taxInclusive,
    gstRateBps,
    hsnSac: String(row.hsnCode ?? '').trim() || undefined,
    unitLabel: String(row.unit ?? '').trim() || undefined,
    categoryIcon: normalizeCategory(row.category),
    barcodes,
    stockQty: Number.isFinite(stockRaw) ? Math.max(0, Math.round(stockRaw)) : 0,
    lowStockThreshold: Number.isFinite(thresholdRaw)
      ? Math.max(0, Math.round(thresholdRaw))
      : 5,
    isDemo: id.startsWith('demo-'),
    createdAt: updatedAt,
    updatedAt,
  };
}

export function serializeCustomerForSheet(c: Customer): Record<string, string | number> {
  return {
    id: c.id,
    name: c.name,
    phone: c.phone,
    gstin: c.gstin ?? '',
    address: c.address ?? '',
    notes: c.notes ?? '',
    totalBillsCount: c.totalBillsCount,
    totalSpentRupees: toRupeesNumber(c.totalSpentPaise),
    updatedAt: c.updatedAt,
  };
}

export function deserializeCustomerFromSheet(
  row: Record<string, unknown>,
  index: number,
): Customer | null {
  const name = String(row.name ?? '').trim();
  if (!name) return null;

  const bills = Number(row.totalBillsCount ?? 0);
  const now = new Date().toISOString();
  const updatedAt = String(row.updatedAt ?? '').trim() || now;
  const id = String(row.id ?? '').trim() || `sheet-cust-${index + 1}-${Date.now().toString(36)}`;

  return {
    id,
    name,
    phone: String(row.phone ?? '').trim(),
    gstin: String(row.gstin ?? '').trim() || undefined,
    address: String(row.address ?? '').trim() || undefined,
    notes: String(row.notes ?? '').trim() || undefined,
    totalBillsCount: Number.isFinite(bills) ? Math.max(0, Math.round(bills)) : 0,
    totalSpentPaise: fromRupeesToPaise(row.totalSpentRupees),
    updatedAt,
  };
}

export function serializeInvoiceForSheet(inv: Invoice): Record<string, string | number> {
  const unitsCount = inv.items.reduce((acc, i) => acc + i.quantity, 0);
  const taxPaise = inv.includedTaxPaise + inv.exclusiveTaxPaise;
  const itemsSummary = inv.items
    .map((i) => `${i.name} x${i.quantity}`)
    .join('; ');

  return {
    invoiceNumber: inv.invoiceNumber,
    createdAt: inv.createdAtIso,
    billingMode: inv.mode,
    customerName: inv.customer?.name ?? '',
    customerPhone: inv.customer?.phone ?? '',
    paymentMethod: paymentMethodDisplayName(inv.paymentMethod),
    itemsCount: inv.items.length,
    unitsCount,
    taxRupees: toRupeesNumber(taxPaise),
    totalRupees: toRupeesNumber(inv.totalPaise),
    itemsSummary,
    operatorName: inv.operatorName,
  };
}

export function validateWebAppUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!trimmed.startsWith('https://')) return null;
  return trimmed;
}

export async function pingGoogleSheet(rawUrl: string): Promise<SheetPingResult> {
  const url = validateWebAppUrl(rawUrl);
  if (!url) {
    return {
      ok: false,
      error: 'Enter a valid https:// Google Apps Script Web App URL.',
    };
  }
  try {
    const sep = url.includes('?') ? '&' : '?';
    const res = await fetch(`${url}${sep}action=ping`, { method: 'GET' });
    const text = await res.text();
    const data = JSON.parse(text) as SheetPingResult;
    if (!data.ok) {
      return { ok: false, error: data.error || 'Sheet returned an error.' };
    }
    return data;
  } catch (err) {
    return {
      ok: false,
      error: `Could not reach Google Sheet (${err instanceof Error ? err.message : 'Network error'}).`,
    };
  }
}

export async function pullFromGoogleSheet(rawUrl: string): Promise<SheetPullResult> {
  const url = validateWebAppUrl(rawUrl);
  if (!url) {
    return {
      ok: false,
      products: [],
      customers: [],
      error: 'Enter a valid https:// Google Apps Script Web App URL.',
    };
  }
  try {
    const sep = url.includes('?') ? '&' : '?';
    const res = await fetch(`${url}${sep}action=pull`, { method: 'GET' });
    const text = await res.text();
    const data = JSON.parse(text) as {
      ok: boolean;
      sheetTitle?: string;
      products?: Record<string, unknown>[];
      customers?: Record<string, unknown>[];
      counts?: SheetCounts;
      error?: string;
    };

    if (!data.ok) {
      return {
        ok: false,
        products: [],
        customers: [],
        error: data.error || 'Pull failed.',
      };
    }

    const products = (data.products ?? [])
      .map((r, i) => deserializeProductFromSheet(r, i))
      .filter((p): p is Product => p !== null);

    const customers = (data.customers ?? [])
      .map((r, i) => deserializeCustomerFromSheet(r, i))
      .filter((c): c is Customer => c !== null);

    return {
      ok: true,
      sheetTitle: data.sheetTitle,
      products,
      customers,
      counts: data.counts,
    };
  } catch (err) {
    return {
      ok: false,
      products: [],
      customers: [],
      error: `Pull failed (${err instanceof Error ? err.message : 'Network error'}).`,
    };
  }
}

export async function pushToGoogleSheet(
  rawUrl: string,
  payload: {
    action: 'sync_all' | 'sale' | 'sync_products' | 'sync_customers';
    products?: Product[];
    customers?: Customer[];
    invoice?: Invoice;
    invoices?: Invoice[];
  },
): Promise<SheetSyncResult> {
  const url = validateWebAppUrl(rawUrl);
  if (!url) {
    return {
      ok: false,
      error: 'Google Sheet Web App URL is not configured.',
    };
  }

  try {
    const bodyObj: Record<string, unknown> = { action: payload.action };
    if (payload.products) {
      bodyObj.products = payload.products.map(serializeProductForSheet);
    }
    if (payload.customers) {
      bodyObj.customers = payload.customers.map(serializeCustomerForSheet);
    }
    if (payload.invoice) {
      bodyObj.invoice = serializeInvoiceForSheet(payload.invoice);
    }
    if (payload.invoices) {
      bodyObj.invoices = payload.invoices.map(serializeInvoiceForSheet);
    }

    // Use text/plain so Apps Script receives JSON without browser CORS preflight issues
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(bodyObj),
    });
    const text = await res.text();
    const data = JSON.parse(text) as SheetSyncResult;
    if (!data.ok) {
      return { ok: false, error: data.error || 'Sync failed.' };
    }
    return data;
  } catch (err) {
    return {
      ok: false,
      error: `Sync failed (${err instanceof Error ? err.message : 'Network error'}).`,
    };
  }
}
