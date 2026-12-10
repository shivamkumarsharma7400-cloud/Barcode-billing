/**
 * Formats integer paise into Indian Rupee currency string, e.g. 23000 -> "₹230.00".
 */
export function formatInr(paise: number, symbol: '₹' | 'Rs.' = '₹'): string {
  const safe = Number.isFinite(paise) ? Math.round(paise) : 0;
  const negative = safe < 0;
  const abs = Math.abs(safe);
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  const formattedRupees = rupees.toLocaleString('en-IN');
  const remStr = rem.toString().padStart(2, '0');
  return `${negative ? '-' : ''}${symbol}${formattedRupees}.${remStr}`;
}

/**
 * Formats integer paise for receipt output without grouping commas if compact,
 * matching reference receipt style ("Rs.50.00", "Rs.230.00").
 */
export function formatReceiptAmount(paise: number): string {
  const safe = Number.isFinite(paise) ? Math.round(paise) : 0;
  const negative = safe < 0;
  const abs = Math.abs(safe);
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  return `${negative ? '-' : ''}Rs.${rupees}.${rem.toString().padStart(2, '0')}`;
}

/**
 * Parses a decimal rupee input string (e.g. "50", "50.5", "100.00") into integer paise.
 */
export function parseRupeesToPaise(input: string): number | null {
  const cleaned = input.trim().replace(/[₹,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    return null;
  }
  const [whole, frac = ''] = cleaned.split('.');
  const rupees = parseInt(whole, 10);
  const paise = parseInt(frac.padEnd(2, '0'), 10);
  return rupees * 100 + paise;
}

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS = [
  '',
  '',
  'Twenty',
  'Thirty',
  'Forty',
  'Fifty',
  'Sixty',
  'Seventy',
  'Eighty',
  'Ninety',
];

function twoDigitsToWords(n: number): string {
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return o === 0 ? TENS[t] : `${TENS[t]} ${ONES[o]}`;
}

function intToIndianWords(num: number): string {
  if (num === 0) return 'Zero';
  const parts: string[] = [];
  const crore = Math.floor(num / 10000000);
  num %= 10000000;
  const lakh = Math.floor(num / 100000);
  num %= 100000;
  const thousand = Math.floor(num / 1000);
  num %= 1000;
  const hundred = Math.floor(num / 100);
  const rest = num % 100;

  if (crore > 0) parts.push(`${intToIndianWords(crore)} Crore`);
  if (lakh > 0) parts.push(`${twoDigitsToWords(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${twoDigitsToWords(thousand)} Thousand`);
  if (hundred > 0) parts.push(`${ONES[hundred]} Hundred`);
  if (rest > 0) parts.push(twoDigitsToWords(rest));

  return parts.join(' ').trim();
}

/**
 * Converts integer paise to Indian currency words, e.g. 23000 -> "Rupees Two Hundred Thirty Only".
 */
export function numberToIndianRupeesWords(paise: number): string {
  const safe = Math.max(0, Math.round(paise));
  const rupees = Math.floor(safe / 100);
  const rem = safe % 100;
  const rupeeWords = intToIndianWords(rupees);
  if (rem === 0) {
    return `Rupees ${rupeeWords} Only`;
  }
  const paiseWords = twoDigitsToWords(rem);
  return `Rupees ${rupeeWords} and ${paiseWords} Paise Only`;
}
