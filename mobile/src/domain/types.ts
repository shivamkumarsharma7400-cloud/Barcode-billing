export type ProductCategoryIcon = 'tag' | 'wafer' | 'coffee' | 'bottle' | 'box';

export type CartMode = 'retail' | 'invoice';

export type PaymentMethod = 'cash' | 'card' | 'qr_upi';

export type PaperWidthMm = 58 | 80;

export interface Product {
  id: string;
  name: string;
  /** Stored strictly in integer minor units (paise). */
  pricePaise: number;
  /** Explicit flag: true if retail price already includes GST, false if GST is added on top. */
  taxInclusive: boolean;
  /** GST rate in basis points: e.g. 500 = 5%, 1800 = 18%. */
  gstRateBps: number;
  hsnSac?: string;
  unitLabel?: string;
  categoryIcon: ProductCategoryIcon;
  barcodes: string[];
  stockQty: number;
  lowStockThreshold: number;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  productId: string;
  name: string;
  unitPricePaise: number;
  quantity: number;
  taxInclusive: boolean;
  gstRateBps: number;
  hsnSac?: string;
  unitLabel?: string;
  categoryIcon: ProductCategoryIcon;
}

export interface CartAdjustment {
  label: string;
  amountPaise: number;
}

export interface CustomerInfo {
  id?: string;
  name: string;
  phone?: string;
  gstin?: string;
  address?: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  gstin?: string;
  address?: string;
  notes?: string;
  totalBillsCount: number;
  totalSpentPaise: number;
  updatedAt: string;
}

export interface ActiveCartState {
  mode: CartMode;
  items: CartItem[];
  customer: CustomerInfo | null;
  extraCharge: CartAdjustment | null;
  discount: CartAdjustment | null;
  paymentMethod: PaymentMethod;
  lastAddedProductId: string | null;
  updatedAt: string;
}

export interface HeldCart {
  id: string;
  label: string;
  cart: ActiveCartState;
  totalPaise: number;
  itemCount: number;
  heldAt: string;
}

export interface TaxGroupBreakdown {
  gstRateBps: number;
  gstRateLabel: string;
  cgstRateLabel: string;
  sgstRateLabel: string;
  taxInclusive: boolean;
  taxableValuePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  totalTaxPaise: number;
}

export interface CartTotals {
  distinctItems: number;
  totalQty: number;
  /** Sum of line prices as displayed (before extra charges/discounts and before adding exclusive tax). */
  subtotalPaise: number;
  exclusiveTaxPaise: number;
  includedTaxPaise: number;
  extraChargePaise: number;
  discountPaise: number;
  totalPaise: number;
  taxGroups: TaxGroupBreakdown[];
}

export interface InvoiceLineSnapshot {
  productId: string;
  name: string;
  unitPricePaise: number;
  quantity: number;
  lineTotalPaise: number;
  taxInclusive: boolean;
  gstRateBps: number;
  hsnSac?: string;
  unitLabel?: string;
  categoryIcon: ProductCategoryIcon;
}

export interface InvoiceHistoryEntry {
  actor: string;
  action: string;
  timestampIso: string;
  amountPaise: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  mode: CartMode;
  createdAtIso: string;
  items: InvoiceLineSnapshot[];
  customer: CustomerInfo | null;
  extraCharge: CartAdjustment | null;
  discount: CartAdjustment | null;
  subtotalPaise: number;
  exclusiveTaxPaise: number;
  includedTaxPaise: number;
  totalPaise: number;
  taxGroups: TaxGroupBreakdown[];
  paymentMethod: PaymentMethod;
  /** Payment method is recorded locally; never claims external bank/PSP verification. */
  paymentStatusNote: string;
  operatorName: string;
  reverseCharge: boolean;
  history: InvoiceHistoryEntry[];
  /** Snapshot of shop profile at the moment of sale so historical invoices stay immutable. */
  shopSnapshot: ShopProfile;
}

export interface ShopProfile {
  shopName: string;
  addressLine: string;
  phone: string;
  gstin: string;
  invoicePrefix: string;
  nextInvoiceSequence: number;
  operatorName: string;
  /** Merchant UPI VPA; empty string when unconfigured so no arbitrary QR is generated. */
  upiId: string;
  upiPayeeName: string;
  isDemoProfile: boolean;
}

export interface AppSettings {
  scanSoundEnabled: boolean;
  scanHapticsEnabled: boolean;
  paperWidthMm: PaperWidthMm;
  printerConnectionType: 'preview_only' | 'bluetooth_escpos' | 'tcp_escpos';
  printerName: string;
  printerAddress: string;
  printerPort: number;
  googleSheetWebAppUrl: string;
  googleSheetAutoSync: boolean;
  googleSheetTitle: string;
  lastSheetSyncedAt: string | null;
}
