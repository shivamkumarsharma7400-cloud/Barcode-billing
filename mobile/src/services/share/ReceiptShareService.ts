import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import QRCode from 'qrcode';
import { formatInr, numberToIndianRupeesWords } from '../../domain/money';
import { buildMerchantUpiUri, paymentMethodDisplayName } from '../../domain/billing';
import { formatThermalReceipt } from '../../domain/receiptFormatter';
import { Invoice, PaperWidthMm } from '../../domain/types';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDateDisplay(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export async function buildShareableReceiptHtml(
  invoice: Invoice,
  paperWidthMm: PaperWidthMm = 58,
): Promise<string> {
  const shop = invoice.shopSnapshot;
  const upiUri = buildMerchantUpiUri(invoice);
  let qrSvgMarkup = '';
  if (upiUri) {
    try {
      qrSvgMarkup = await QRCode.toString(upiUri, {
        type: 'svg',
        width: 148,
        margin: 1,
      });
    } catch {
      qrSvgMarkup = '';
    }
  }

  const totalQty = invoice.items.reduce((acc, item) => acc + item.quantity, 0);
  const maxWidthPx = paperWidthMm === 80 ? 380 : 290;

  const itemRows = invoice.items
    .map(
      (item) => `
      <div class="item">
        <div class="item-name">${escapeHtml(item.name)}</div>
        ${item.hsnSac ? `<div class="item-meta">HSN/SAC ${escapeHtml(item.hsnSac)}</div>` : ''}
        ${item.unitLabel ? `<div class="item-meta">${escapeHtml(item.unitLabel)}</div>` : ''}
        <div class="row">
          <span>${item.quantity} &times; ${escapeHtml(formatInr(item.unitPricePaise))}</span>
          <span>${escapeHtml(formatInr(item.lineTotalPaise))}</span>
        </div>
      </div>`,
    )
    .join('');

  const taxRows = invoice.taxGroups
    .map((grp) => {
      const inc = grp.taxInclusive ? ' (included)' : '';
      return `
        <div class="row muted">
          <span>CGST ${escapeHtml(grp.cgstRateLabel)}${inc}</span>
          <span>${escapeHtml(formatInr(grp.cgstPaise))}</span>
        </div>
        <div class="row muted">
          <span>SGST ${escapeHtml(grp.sgstRateLabel)}${inc}</span>
          <span>${escapeHtml(formatInr(grp.sgstPaise))}</span>
        </div>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>Receipt ${escapeHtml(invoice.invoiceNumber)}</title>
<style>
  body { font-family: 'Courier New', Courier, monospace; background: #fff; color: #111; margin: 0; padding: 16px; }
  .paper { max-width: ${maxWidthPx}px; margin: 0 auto; border: 1px solid #e5e7eb; padding: 16px 14px; }
  .center { text-align: center; }
  .shop { font-size: 17px; font-weight: 700; margin-bottom: 2px; }
  .meta { font-size: 11px; line-height: 1.45; }
  .sep { border-top: 1px dashed #9ca3af; margin: 10px 0; }
  .row { display: flex; justify-content: space-between; font-size: 12px; line-height: 1.5; gap: 8px; }
  .item { margin-bottom: 7px; }
  .item-name { font-size: 12px; font-weight: 700; word-break: break-word; }
  .item-meta { font-size: 10px; color: #4b5563; padding-left: 8px; }
  .muted { color: #374151; }
  .total-row { font-size: 14px; font-weight: 700; margin-top: 4px; }
  .words { font-size: 11px; margin-top: 4px; }
  .qr-wrap { text-align: center; margin: 8px 0; }
  .qr-wrap svg { width: 130px; height: 130px; }
  .footer { text-align: center; font-size: 11px; margin-top: 8px; }
</style>
</head>
<body>
  <div class="paper">
    <div class="center shop">${escapeHtml(shop.shopName)}</div>
    ${shop.addressLine ? `<div class="center meta">${escapeHtml(shop.addressLine)}</div>` : ''}
    ${shop.phone ? `<div class="center meta">Ph: ${escapeHtml(shop.phone)}</div>` : ''}
    ${shop.gstin ? `<div class="center meta">GSTIN: ${escapeHtml(shop.gstin)}</div>` : ''}
    <div class="center meta" style="margin-top:4px;font-weight:700;">TAX INVOICE</div>
    <div class="sep"></div>
    <div class="row"><span>Bill ${escapeHtml(invoice.invoiceNumber)}</span><span>${escapeHtml(formatDateDisplay(invoice.createdAtIso))}</span></div>
    <div class="row"><span>Reverse charge: ${invoice.reverseCharge ? 'Yes' : 'No'}</span><span></span></div>
    ${invoice.customer?.name ? `<div class="meta">Customer: ${escapeHtml(invoice.customer.name)}</div>` : ''}
    <div class="sep"></div>
    ${itemRows}
    <div class="sep"></div>
    <div class="meta">Items: ${invoice.items.length} - Qty: ${totalQty}</div>
    <div class="row"><span>Subtotal</span><span>${escapeHtml(formatInr(invoice.subtotalPaise))}</span></div>
    ${invoice.extraCharge && invoice.extraCharge.amountPaise > 0 ? `<div class="row"><span>${escapeHtml(invoice.extraCharge.label)}</span><span>${escapeHtml(formatInr(invoice.extraCharge.amountPaise))}</span></div>` : ''}
    ${invoice.discount && invoice.discount.amountPaise > 0 ? `<div class="row"><span>${escapeHtml(invoice.discount.label)}</span><span>-${escapeHtml(formatInr(invoice.discount.amountPaise))}</span></div>` : ''}
    ${taxRows}
    <div class="row total-row"><span>TOTAL</span><span>${escapeHtml(formatInr(invoice.totalPaise))}</span></div>
    <div class="words">${escapeHtml(numberToIndianRupeesWords(invoice.totalPaise))}</div>
    <div class="row" style="margin-top:4px;"><span>Paid by</span><span>${escapeHtml(paymentMethodDisplayName(invoice.paymentMethod))}</span></div>
    ${
      qrSvgMarkup
        ? `<div class="sep"></div><div class="qr-wrap">${qrSvgMarkup}<div class="meta">Scan to pay by UPI</div></div>`
        : ''
    }
    <div class="sep"></div>
    <div class="footer">Thank you! Please visit again.</div>
  </div>
</body>
</html>`;
}

export interface ShareReceiptResult {
  shared: boolean;
  method: 'native_share_sheet' | 'web_share' | 'download_fallback';
  message: string;
}

export async function shareInvoiceReceipt(
  invoice: Invoice,
  paperWidthMm: PaperWidthMm = 58,
): Promise<ShareReceiptResult> {
  const html = await buildShareableReceiptHtml(invoice, paperWidthMm);

  if (Platform.OS === 'web') {
    const receiptDoc = formatThermalReceipt(invoice, paperWidthMm);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Receipt ${invoice.invoiceNumber}`,
          text: receiptDoc.plainText,
        });
        return {
          shared: true,
          method: 'web_share',
          message: `Shared receipt ${invoice.invoiceNumber}.`,
        };
      } catch {
        // User cancelled or web share blocked; fall through to download
      }
    }

    if (typeof document !== 'undefined') {
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${invoice.invoiceNumber}-receipt.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      return {
        shared: true,
        method: 'download_fallback',
        message: `Downloaded shareable receipt ${invoice.invoiceNumber}-receipt.html.`,
      };
    }

    return {
      shared: false,
      method: 'download_fallback',
      message: 'Sharing is unavailable in this environment.',
    };
  }

  const { uri } = await Print.printToFileAsync({ html });
  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    await Print.printAsync({ html });
    return {
      shared: true,
      method: 'native_share_sheet',
      message: `Opened Android Print/Save dialog for ${invoice.invoiceNumber}.`,
    };
  }

  await Sharing.shareAsync(uri, {
    mimeType: 'application/pdf',
    dialogTitle: `Share Receipt ${invoice.invoiceNumber}`,
    UTI: 'com.adobe.pdf',
  });

  return {
    shared: true,
    method: 'native_share_sheet',
    message: `Opened share sheet for ${invoice.invoiceNumber}.`,
  };
}
