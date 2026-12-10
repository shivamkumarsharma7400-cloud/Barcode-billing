import {
  formatReceiptAmount,
  numberToIndianRupeesWords,
} from './money';
import { buildMerchantUpiUri, paymentMethodDisplayName } from './billing';
import { Invoice, PaperWidthMm } from './types';

export interface ReceiptDocument {
  paperWidthMm: PaperWidthMm;
  columns: number;
  lines: string[];
  plainText: string;
  upiUri: string | null;
  escPosBytes: Uint8Array;
}

function centerText(text: string, width: number): string {
  const trimmed = text.trim();
  if (trimmed.length >= width) return trimmed.slice(0, width);
  const leftPad = Math.floor((width - trimmed.length) / 2);
  return ' '.repeat(leftPad) + trimmed;
}

function leftRightText(left: string, right: string, width: number): string {
  const r = right.trim();
  const maxLeft = Math.max(1, width - r.length - 1);
  const l = left.trim().slice(0, maxLeft);
  const spaces = Math.max(1, width - l.length - r.length);
  return l + ' '.repeat(spaces) + r;
}

function wrapText(text: string, width: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (word.length > width) {
      if (current) {
        lines.push(current);
        current = '';
      }
      for (let i = 0; i < word.length; i += width) {
        lines.push(word.slice(i, i + width));
      }
      continue;
    }
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= width) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function formatReceiptDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  const dd = d.getDate().toString().padStart(2, '0');
  const mm = (d.getMonth() + 1).toString().padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function formatReceiptTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  let hours = d.getHours();
  const mins = d.getMinutes().toString().padStart(2, '0');
  const ampm = hours >= 12 ? 'pm' : 'am';
  hours = hours % 12 || 12;
  return `${hours}:${mins}${ampm}`;
}

/**
 * Formats an immutable saved Invoice into a narrow monochrome thermal receipt
 * matching the reference layout for 58mm (32 cols) or 80mm (48 cols) paper.
 */
export function formatThermalReceipt(
  invoice: Invoice,
  paperWidthMm: PaperWidthMm = 58,
): ReceiptDocument {
  const cols = paperWidthMm === 80 ? 48 : 32;
  const sep = '-'.repeat(cols);
  const shop = invoice.shopSnapshot;
  const lines: string[] = [];

  lines.push(centerText(shop.shopName || 'Retail Store', cols));
  if (shop.addressLine.trim()) {
    for (const line of wrapText(shop.addressLine, cols)) {
      lines.push(centerText(line, cols));
    }
  }
  if (shop.phone.trim()) {
    lines.push(centerText(`Ph: ${shop.phone.trim()}`, cols));
  }
  if (shop.gstin.trim()) {
    lines.push(centerText(`GSTIN: ${shop.gstin.trim()}`, cols));
  }
  lines.push(centerText(invoice.mode === 'retail' ? 'TAX INVOICE' : 'TAX INVOICE', cols));
  lines.push(sep);

  lines.push(leftRightText(`Bill ${invoice.invoiceNumber}`, formatReceiptDate(invoice.createdAtIso), cols));
  lines.push(leftRightText('Time', formatReceiptTime(invoice.createdAtIso), cols));
  lines.push(`Reverse charge: ${invoice.reverseCharge ? 'Yes' : 'No'}`);
  if (invoice.customer?.name) {
    for (const line of wrapText(`Customer: ${invoice.customer.name}`, cols)) {
      lines.push(line);
    }
  }
  lines.push(sep);

  let totalQty = 0;
  for (const item of invoice.items) {
    totalQty += item.quantity;
    for (const nameLine of wrapText(item.name, cols)) {
      lines.push(nameLine);
    }
    if (item.hsnSac) {
      lines.push(`  HSN/SAC ${item.hsnSac}`);
    }
    const qtyPrice = `  ${item.quantity} x ${formatReceiptAmount(item.unitPricePaise)}`;
    const amt = formatReceiptAmount(item.lineTotalPaise);
    lines.push(leftRightText(qtyPrice, amt, cols));
  }

  lines.push(sep);
  lines.push(`Items: ${invoice.items.length} - Qty: ${totalQty}`);
  lines.push(leftRightText('Subtotal', formatReceiptAmount(invoice.subtotalPaise), cols));

  if (invoice.extraCharge && invoice.extraCharge.amountPaise > 0) {
    lines.push(
      leftRightText(
        invoice.extraCharge.label,
        formatReceiptAmount(invoice.extraCharge.amountPaise),
        cols,
      ),
    );
  }
  if (invoice.discount && invoice.discount.amountPaise > 0) {
    lines.push(
      leftRightText(
        invoice.discount.label,
        `-${formatReceiptAmount(invoice.discount.amountPaise)}`,
        cols,
      ),
    );
  }

  for (const grp of invoice.taxGroups) {
    const suffix = grp.taxInclusive ? ' (included)' : '';
    lines.push(
      leftRightText(
        `CGST ${grp.cgstRateLabel}${suffix}`,
        formatReceiptAmount(grp.cgstPaise),
        cols,
      ),
    );
    lines.push(
      leftRightText(
        `SGST ${grp.sgstRateLabel}${suffix}`,
        formatReceiptAmount(grp.sgstPaise),
        cols,
      ),
    );
  }

  lines.push(leftRightText('TOTAL', formatReceiptAmount(invoice.totalPaise), cols));
  for (const wordLine of wrapText(numberToIndianRupeesWords(invoice.totalPaise), cols)) {
    lines.push(wordLine);
  }
  lines.push(leftRightText('Paid by', paymentMethodDisplayName(invoice.paymentMethod), cols));
  lines.push(sep);

  const upiUri = buildMerchantUpiUri(invoice);
  if (upiUri) {
    lines.push(centerText('[UPI QR CODE]', cols));
    lines.push(centerText('Scan to pay by UPI', cols));
    lines.push(sep);
  }

  lines.push(centerText('Thank you! Please visit again.', cols));

  const escPosBytes = buildEscPosPayload(lines, upiUri, shop.shopName, cols);

  return {
    paperWidthMm,
    columns: cols,
    lines,
    plainText: lines.join('\n'),
    upiUri,
    escPosBytes,
  };
}

function encodeAscii(str: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    out.push(code >= 32 && code <= 126 ? code : 63);
  }
  return out;
}

/**
 * Generates standard ESC/POS command stream for 58mm/80mm thermal printers.
 */
function buildEscPosPayload(
  lines: string[],
  upiUri: string | null,
  shopName: string,
  _cols: number,
): Uint8Array {
  const bytes: number[] = [];
  // ESC @ (Initialize printer)
  bytes.push(0x1b, 0x40);

  for (let idx = 0; idx < lines.length; idx += 1) {
    const line = lines[idx];
    if (line.includes('[UPI QR CODE]') && upiUri) {
      // Center align
      bytes.push(0x1b, 0x61, 0x01);
      // QR Code Model 2 (GS ( k)
      const data = encodeAscii(upiUri);
      const len = data.length + 3;
      const pL = len & 0xff;
      const pH = (len >> 8) & 0xff;
      // Select model 2
      bytes.push(0x1d, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00);
      // Module size 5
      bytes.push(0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, 0x05);
      // Error correction M (49)
      bytes.push(0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, 0x31);
      // Store data
      bytes.push(0x1d, 0x28, 0x6b, pL, pH, 0x31, 0x50, 0x30, ...data);
      // Print QR
      bytes.push(0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30);
      bytes.push(0x0a);
      // Left align
      bytes.push(0x1b, 0x61, 0x00);
      continue;
    }

    const isShopHeader = idx === 0 && line.trim() === shopName.trim();
    const isTotal = line.startsWith('TOTAL ');
    if (isShopHeader) {
      // Double width + double height
      bytes.push(0x1d, 0x21, 0x11);
    } else if (isTotal) {
      // Emphasized bold on
      bytes.push(0x1b, 0x45, 0x01);
    }

    bytes.push(...encodeAscii(line), 0x0a);

    if (isShopHeader) {
      bytes.push(0x1d, 0x21, 0x00);
    } else if (isTotal) {
      bytes.push(0x1b, 0x45, 0x00);
    }
  }

  // Feed 3 lines & partial cut (GS V 66 0)
  bytes.push(0x1b, 0x64, 0x03, 0x1d, 0x56, 0x42, 0x00);
  return new Uint8Array(bytes);
}
