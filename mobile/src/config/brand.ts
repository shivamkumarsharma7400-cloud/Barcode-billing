export interface AppBrandConfig {
  appName: string;
  shortMark: string;
  defaultInvoicePrefix: string;
  qrPaymentLabel: string;
  qrLabelNote: string;
}

/**
 * Configurable original app brand identity.
 * Update this single object to rebrand the mobile POS and matching website.
 */
export const APP_BRAND: AppBrandConfig = {
  appName: 'KoshBill',
  shortMark: 'KB',
  defaultInvoicePrefix: 'KHZ',
  // Exact third chip label in the reference video is partially occluded by the user's thumb
  // ("QR ..."); implemented clearly as "QR / UPI" and documented as an inference.
  qrPaymentLabel: 'QR / UPI',
  qrLabelNote: 'Reference label after "QR" is obscured by thumb; labelled "QR / UPI".',
};
