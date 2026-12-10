import { APP_BRAND } from '../config/brand';
import { AppSettings, Customer, Product, ShopProfile } from '../domain/types';

/**
 * Clearly labelled demonstration shop profile matching the reference video fixtures.
 * Replace these values in Shop Profile settings before live store use.
 * Note: UPI ID is intentionally empty by default so no arbitrary decorative QR is emitted.
 */
export const DEFAULT_DEMO_SHOP_PROFILE: ShopProfile = {
  shopName: 'Mani Stores',
  addressLine: 'Tuckerammal puram',
  phone: '9488502985',
  gstin: '33AAPFU0939F1Z2',
  invoicePrefix: APP_BRAND.defaultInvoicePrefix,
  nextInvoiceSequence: 3,
  operatorName: 'Owner',
  upiId: '',
  upiPayeeName: 'Mani Stores',
  isDemoProfile: true,
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  scanSoundEnabled: true,
  scanHapticsEnabled: true,
  paperWidthMm: 58,
  printerConnectionType: 'preview_only',
  printerName: 'No printer paired (Preview mode)',
  printerAddress: '',
  printerPort: 9100,
  googleSheetWebAppUrl: '',
  googleSheetAutoSync: true,
  googleSheetTitle: '',
  lastSheetSyncedAt: null,
};

export const DEMO_CUSTOMERS: Customer[] = [];

/**
 * Clearly labelled reference demonstration products.
 * Test barcodes (TEST-1001..1003) are synthetic demo codes — map real package barcodes in Products.
 * Tax rates (5% GST on Honey/Wafers, 18% GST on Coffee) are demo fixtures matching the video receipt.
 */
export const DEMO_PRODUCTS: Product[] = [
  {
    id: 'demo-dabur-honey',
    name: 'Dabur Honey',
    pricePaise: 5000,
    taxInclusive: true,
    gstRateBps: 500,
    hsnSac: '0409',
    unitLabel: undefined,
    categoryIcon: 'tag',
    barcodes: ['TEST-1001'],
    stockQty: 24,
    lowStockThreshold: 5,
    isDemo: true,
    createdAt: '2026-11-29T08:00:00.000Z',
    updatedAt: '2026-11-29T08:00:00.000Z',
  },
  {
    id: 'demo-dukes-waffy',
    name: 'Dukes Waffy Choco Wafer Roll',
    pricePaise: 10000,
    taxInclusive: true,
    gstRateBps: 500,
    hsnSac: '3005',
    unitLabel: '250 g',
    categoryIcon: 'wafer',
    barcodes: ['TEST-1002'],
    stockQty: 18,
    lowStockThreshold: 5,
    isDemo: true,
    createdAt: '2026-11-29T08:00:00.000Z',
    updatedAt: '2026-11-29T08:00:00.000Z',
  },
  {
    id: 'demo-nescafe-sunrise',
    name: 'Nescafe Sunrise Coffeepowder',
    pricePaise: 8000,
    taxInclusive: true,
    gstRateBps: 1800,
    hsnSac: undefined,
    unitLabel: '45 g',
    categoryIcon: 'coffee',
    barcodes: ['TEST-1003'],
    stockQty: 30,
    lowStockThreshold: 5,
    isDemo: true,
    createdAt: '2026-11-29T08:00:00.000Z',
    updatedAt: '2026-11-29T08:00:00.000Z',
  },
];
