import { AppSettings, Invoice } from '../../domain/types';
import { formatThermalReceipt, ReceiptDocument } from '../../domain/receiptFormatter';

export type PrintOutcomeStatus =
  | 'confirmed_printed'
  | 'dispatched_unverified'
  | 'preview_only'
  | 'failed';

export interface PrintResult {
  status: PrintOutcomeStatus;
  message: string;
  document: ReceiptDocument;
  byteLength: number;
}

export interface DiscoveredPrinter {
  id: string;
  name: string;
  transport: 'bluetooth_escpos' | 'tcp_escpos';
  address: string;
  port?: number;
  note: string;
}

/**
 * Replaceable printer adapter contract.
 * Keeps ESC/POS transport details isolated from invoice/cart logic and
 * distinguishes job dispatch from confirmed physical paper completion.
 */
export interface ThermalPrinterAdapter {
  readonly adapterName: string;
  discoverPrinters(): Promise<DiscoveredPrinter[]>;
  printReceipt(invoice: Invoice, settings: AppSettings): Promise<PrintResult>;
  printTestPage(shopName: string, settings: AppSettings): Promise<PrintResult>;
}

class DefaultThermalPrinterAdapter implements ThermalPrinterAdapter {
  readonly adapterName = 'ESC/POS Pluggable Adapter (Preview + LAN/BT Bridge)';

  async discoverPrinters(): Promise<DiscoveredPrinter[]> {
    // Real Bluetooth SPP discovery requires a custom Android native module
    // (not bundled in managed Expo Go). Users can also configure a LAN ESC/POS IP:9100 printer.
    return [];
  }

  async printReceipt(invoice: Invoice, settings: AppSettings): Promise<PrintResult> {
    const document = formatThermalReceipt(invoice, settings.paperWidthMm);
    const byteLength = document.escPosBytes.byteLength;

    if (settings.printerConnectionType === 'preview_only') {
      return {
        status: 'preview_only',
        message:
          'Generated ESC/POS receipt in Preview mode. No physical printer is paired — connect an ESC/POS printer in Printer Settings or print via Android Print Service.',
        document,
        byteLength,
      };
    }

    if (settings.printerConnectionType === 'tcp_escpos') {
      if (!settings.printerAddress.trim()) {
        return {
          status: 'failed',
          message: 'Printer IP address is empty. Check Printer Settings.',
          document,
          byteLength,
        };
      }
      // Browser/Expo JS cannot open raw TCP sockets without a native module or local bridge.
      // A native Android build can bind react-native-tcp-socket here and transmit document.escPosBytes.
      return {
        status: 'failed',
        message: `Raw TCP/IP socket to ${settings.printerAddress}:${settings.printerPort} requires an Android custom dev/production build with native TCP/SPP module. Receipt preview remains available and the sale is safely saved.`,
        document,
        byteLength,
      };
    }

    return {
      status: 'failed',
      message:
        'Bluetooth Classic (SPP) / BLE thermal printing requires a native Android dev build paired to your printer. Sale is safely saved; you can reprint or share anytime.',
      document,
      byteLength,
    };
  }

  async printTestPage(shopName: string, settings: AppSettings): Promise<PrintResult> {
    const dummyInvoice: Invoice = {
      id: 'test-print',
      invoiceNumber: 'TEST-0000',
      mode: 'retail',
      createdAtIso: new Date().toISOString(),
      items: [
        {
          productId: 'test-item',
          name: 'Printer Width Alignment Test Item',
          unitPricePaise: 1000,
          quantity: 1,
          lineTotalPaise: 1000,
          taxInclusive: true,
          gstRateBps: 500,
          categoryIcon: 'box',
        },
      ],
      customer: null,
      extraCharge: null,
      discount: null,
      subtotalPaise: 1000,
      exclusiveTaxPaise: 0,
      includedTaxPaise: 48,
      totalPaise: 1000,
      taxGroups: [
        {
          gstRateBps: 500,
          gstRateLabel: '5%',
          cgstRateLabel: '2.5%',
          sgstRateLabel: '2.5%',
          taxInclusive: true,
          taxableValuePaise: 952,
          cgstPaise: 24,
          sgstPaise: 24,
          totalTaxPaise: 48,
        },
      ],
      paymentMethod: 'cash',
      paymentStatusNote: 'Test print',
      operatorName: 'Owner',
      reverseCharge: false,
      history: [],
      shopSnapshot: {
        shopName: shopName || 'Test Shop',
        addressLine: `${settings.paperWidthMm}mm Thermal Alignment Test`,
        phone: '',
        gstin: '',
        invoicePrefix: 'TEST',
        nextInvoiceSequence: 1,
        operatorName: 'Owner',
        upiId: '',
        upiPayeeName: '',
        isDemoProfile: true,
      },
    };
    return this.printReceipt(dummyInvoice, settings);
  }
}

export const thermalPrinterAdapter: ThermalPrinterAdapter =
  new DefaultThermalPrinterAdapter();
