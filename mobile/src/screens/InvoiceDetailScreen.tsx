import React, { useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CompactModalSheet } from '../components/CompactModalSheet';
import { ProductCategoryBadge } from '../components/ProductCategoryBadge';
import { QrCodeSvg } from '../components/QrCodeSvg';
import { formatInr } from '../domain/money';
import { paymentMethodDisplayName } from '../domain/billing';
import { formatThermalReceipt } from '../domain/receiptFormatter';
import { Invoice } from '../domain/types';
import { PrintResult, thermalPrinterAdapter } from '../services/printer/PrinterAdapter';
import { shareInvoiceReceipt } from '../services/share/ReceiptShareService';
import { usePos } from '../state/PosStore';
import { COLORS, RADII, SPACING } from '../theme/tokens';

interface InvoiceDetailScreenProps {
  invoice: Invoice;
  onBack: () => void;
  onOpenPrinterSettings: () => void;
}

function formatInvoiceDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const datePart = d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const timePart = d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  return `${datePart} · ${timePart}`;
}

function formatHistoryDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const datePart = d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const timePart = d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  return `${datePart}, ${timePart}`;
}

export const InvoiceDetailScreen: React.FC<InvoiceDetailScreenProps> = ({
  invoice,
  onBack,
  onOpenPrinterSettings,
}) => {
  const insets = useSafeAreaInsets();
  const { settings } = usePos();
  const [moreExpanded, setMoreExpanded] = useState(false);
  const [printModalVisible, setPrintModalVisible] = useState(false);
  const [printResult, setPrintResult] = useState<PrintResult | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [sharingBusy, setSharingBusy] = useState(false);

  const totalQty = invoice.items.reduce((acc, i) => acc + i.quantity, 0);

  const handlePrintPress = async () => {
    const res = await thermalPrinterAdapter.printReceipt(invoice, settings);
    setPrintResult(res);
    setPrintModalVisible(true);
  };

  const handleSharePress = async () => {
    if (sharingBusy) return;
    setSharingBusy(true);
    try {
      const res = await shareInvoiceReceipt(invoice, settings.paperWidthMm);
      setActionFeedback(res.message);
    } catch {
      setActionFeedback('Could not open share sheet on this device.');
    } finally {
      setSharingBusy(false);
    }
  };

  const receiptDoc =
    printResult?.document ?? formatThermalReceipt(invoice, settings.paperWidthMm);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Top Bar */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={onBack}
          style={styles.backHit}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel="Back"
        >
          <Ionicons name="chevron-back" size={22} color={COLORS.textPrimary} />
          <Text style={styles.invoiceNumberTitle}>{invoice.invoiceNumber}</Text>
        </TouchableOpacity>
      </View>

      {/* Scrollable content behind fixed bottom bar */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: 88 + Math.max(insets.bottom, 10) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Prominent centered total hero card */}
        <View style={styles.heroCard}>
          <Text style={styles.heroTotal}>{formatInr(invoice.totalPaise)}</Text>
          <View style={styles.timestampRow}>
            <Ionicons name="time-outline" size={13} color={COLORS.textSecondary} />
            <Text style={styles.timestampText}>
              {formatInvoiceDateTime(invoice.createdAtIso)}
            </Text>
          </View>

          <View style={styles.heroChipsRow}>
            <View style={styles.paymentPill}>
              <Ionicons
                name={
                  invoice.paymentMethod === 'cash'
                    ? 'cash-outline'
                    : invoice.paymentMethod === 'card'
                      ? 'card-outline'
                      : 'qr-code-outline'
                }
                size={13}
                color={COLORS.lavenderChipText}
              />
              <Text style={styles.paymentPillText}>
                {paymentMethodDisplayName(invoice.paymentMethod)}
              </Text>
            </View>

            <View style={styles.itemsCountPill}>
              <Ionicons
                name="receipt-outline"
                size={13}
                color={COLORS.textSecondary}
              />
              <Text style={styles.itemsCountPillText}>
                {totalQty} {totalQty === 1 ? 'item' : 'items'}
              </Text>
            </View>
          </View>
        </View>

        {actionFeedback ? (
          <View style={styles.feedbackBanner}>
            <Text style={styles.feedbackText}>{actionFeedback}</Text>
          </View>
        ) : null}

        {/* Purchased products card */}
        <View style={styles.card}>
          {invoice.items.map((item, idx) => (
            <View
              key={`${item.productId}-${idx}`}
              style={[
                styles.itemRow,
                idx < invoice.items.length - 1 && styles.rowDivider,
              ]}
            >
              <ProductCategoryBadge
                icon={item.categoryIcon}
                variant="letter"
                label={item.name}
                tintIndex={idx}
                size={34}
              />
              <View style={styles.itemBody}>
                <Text style={styles.itemName}>{item.name}</Text>
                <Text style={styles.itemMeta}>
                  {item.quantity} × {formatInr(item.unitPricePaise)}
                </Text>
                {item.hsnSac ? (
                  <Text style={styles.itemSubMeta}>HSN/SAC {item.hsnSac}</Text>
                ) : null}
                {item.unitLabel ? (
                  <Text style={styles.itemSubMeta}>{item.unitLabel}</Text>
                ) : null}
              </View>
              <Text style={styles.itemLineTotal}>
                {formatInr(item.lineTotalPaise)}
              </Text>
            </View>
          ))}
        </View>

        {/* Subtotal and grouped tax breakdowns */}
        <View style={styles.card}>
          <View style={styles.taxRow}>
            <Text style={styles.taxLabel}>Subtotal</Text>
            <Text style={styles.taxVal}>{formatInr(invoice.subtotalPaise)}</Text>
          </View>

          {invoice.extraCharge && invoice.extraCharge.amountPaise > 0 ? (
            <View style={styles.taxRow}>
              <Text style={styles.taxLabel}>{invoice.extraCharge.label}</Text>
              <Text style={styles.taxVal}>
                +{formatInr(invoice.extraCharge.amountPaise)}
              </Text>
            </View>
          ) : null}

          {invoice.discount && invoice.discount.amountPaise > 0 ? (
            <View style={styles.taxRow}>
              <Text style={styles.taxLabel}>{invoice.discount.label}</Text>
              <Text style={[styles.taxVal, { color: COLORS.successText }]}>
                -{formatInr(invoice.discount.amountPaise)}
              </Text>
            </View>
          ) : null}

          {invoice.taxGroups.map((grp) => (
            <React.Fragment key={`${grp.gstRateBps}_${grp.taxInclusive}`}>
              <View style={styles.taxRow}>
                <Text style={styles.taxLabel}>CGST {grp.cgstRateLabel}</Text>
                <Text style={styles.taxVal}>{formatInr(grp.cgstPaise)}</Text>
              </View>
              <View style={styles.taxRow}>
                <Text style={styles.taxLabel}>SGST {grp.sgstRateLabel}</Text>
                <Text style={styles.taxVal}>{formatInr(grp.sgstPaise)}</Text>
              </View>
            </React.Fragment>
          ))}
        </View>

        {/* More actions expandable row */}
        <View style={styles.card}>
          <TouchableOpacity
            style={styles.moreActionsHeader}
            onPress={() => setMoreExpanded((v) => !v)}
            activeOpacity={0.75}
          >
            <View style={styles.moreActionsLeft}>
              <View style={styles.moreIconCircle}>
                <Ionicons
                  name="ellipsis-horizontal"
                  size={15}
                  color={COLORS.lavenderChipText}
                />
              </View>
              <Text style={styles.moreActionsTitle}>More actions</Text>
            </View>
            <Ionicons
              name={moreExpanded ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={COLORS.textSecondary}
            />
          </TouchableOpacity>

          {moreExpanded ? (
            <View style={styles.moreExpandedBody}>
              <TouchableOpacity
                style={styles.moreActionLink}
                onPress={() => void handlePrintPress()}
              >
                <Ionicons
                  name="document-text-outline"
                  size={16}
                  color={COLORS.primaryBlue}
                />
                <Text style={styles.moreActionLinkText}>
                  View {settings.paperWidthMm}mm Thermal Receipt Preview
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.moreActionLink}
                onPress={onOpenPrinterSettings}
              >
                <Ionicons
                  name="settings-outline"
                  size={16}
                  color={COLORS.primaryBlue}
                />
                <Text style={styles.moreActionLinkText}>
                  Configure Thermal Printer ({settings.paperWidthMm}mm)
                </Text>
              </TouchableOpacity>
              <Text style={styles.auditNote}>
                {invoice.paymentStatusNote}
                {invoice.customer?.name ? ` · Customer: ${invoice.customer.name}` : ''}
              </Text>
            </View>
          ) : null}
        </View>

        {/* HISTORY section */}
        <Text style={styles.sectionCaption}>HISTORY</Text>
        <View style={styles.card}>
          {invoice.history.map((entry, idx) => (
            <View key={idx} style={styles.historyRow}>
              <View style={styles.historyLeft}>
                <View style={styles.historyPlusCircle}>
                  <Ionicons name="add" size={14} color={COLORS.lavenderChipText} />
                </View>
                <View>
                  <Text style={styles.historyActor}>{entry.actor}</Text>
                  <Text style={styles.historyTime}>
                    {formatHistoryDateTime(entry.timestampIso)}
                  </Text>
                </View>
              </View>
              <Text style={styles.historyAmt}>{formatInr(entry.amountPaise)}</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* Fixed bottom bar: Share receipt + Print */}
      <View
        style={[
          styles.bottomBar,
          { paddingBottom: Math.max(insets.bottom, 10) + 6 },
        ]}
      >
        <TouchableOpacity
          style={styles.shareBtn}
          onPress={() => void handleSharePress()}
          disabled={sharingBusy}
          activeOpacity={0.85}
        >
          <Ionicons
            name="share-social-outline"
            size={17}
            color={COLORS.textPrimary}
          />
          <Text style={styles.shareBtnText}>
            {sharingBusy ? 'Preparing...' : 'Share receipt'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.printBtn}
          onPress={() => void handlePrintPress()}
          activeOpacity={0.85}
        >
          <Ionicons name="print-outline" size={17} color={COLORS.white} />
          <Text style={styles.printBtnText}>Print</Text>
        </TouchableOpacity>
      </View>

      {/* Monochrome Thermal Receipt Preview & Adapter Status Modal */}
      <CompactModalSheet
        visible={printModalVisible}
        title={`Thermal Receipt (${settings.paperWidthMm}mm)`}
        subtitle={
          printResult?.status === 'confirmed_printed'
            ? 'Confirmed printed'
            : printResult?.status === 'dispatched_unverified'
              ? 'Job dispatched (hardware completion unconfirmed)'
              : 'Print preview — sale safely saved'
        }
        onClose={() => setPrintModalVisible(false)}
      >
        {printResult ? (
          <View
            style={[
              styles.printStatusBox,
              printResult.status === 'failed'
                ? styles.printStatusWarn
                : styles.printStatusInfo,
            ]}
          >
            <Text style={styles.printStatusText}>{printResult.message}</Text>
            <Text style={styles.printBytesText}>
              ESC/POS payload ready: {printResult.byteLength} bytes ({receiptDoc.columns} cols)
            </Text>
          </View>
        ) : null}

        <View style={styles.paperPreview}>
          <Text style={styles.paperMonoText}>{receiptDoc.plainText}</Text>

          {receiptDoc.upiUri ? (
            <View style={styles.qrPreviewBlock}>
              <QrCodeSvg value={receiptDoc.upiUri} size={126} />
              <Text style={styles.qrCaption}>Scan to pay by UPI</Text>
            </View>
          ) : (
            <View style={styles.qrUnconfiguredBox}>
              <Text style={styles.qrUnconfiguredText}>
                Merchant UPI ID not configured — payment QR omitted. Set UPI ID in Shop Profile to enable scannable UPI QR on receipts.
              </Text>
            </View>
          )}
        </View>

        <View style={styles.printModalActions}>
          <TouchableOpacity
            style={styles.shareSecondaryBtn}
            onPress={() => {
              setPrintModalVisible(false);
              onOpenPrinterSettings();
            }}
          >
            <Text style={styles.shareSecondaryBtnText}>Printer settings</Text>
          </TouchableOpacity>
          {Platform.OS === 'web' ? (
            <TouchableOpacity
              style={styles.printPrimaryBtn}
              onPress={() => {
                if (typeof window !== 'undefined' && typeof window.print === 'function') {
                  window.print();
                }
              }}
            >
              <Text style={styles.printPrimaryBtnText}>System print</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.printPrimaryBtn}
              onPress={() => {
                setPrintModalVisible(false);
                void handleSharePress();
              }}
            >
              <Text style={styles.printPrimaryBtnText}>Share / PDF</Text>
            </TouchableOpacity>
          )}
        </View>
      </CompactModalSheet>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.surfaceSubtle,
  },
  header: {
    height: 50,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  backHit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
  },
  invoiceNumberTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: SPACING.lg,
    gap: 10,
  },
  heroCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.lg,
    paddingVertical: 20,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  heroTotal: {
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  timestampRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 5,
  },
  timestampText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  heroChipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  paymentPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.lavenderAccent,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  paymentPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.lavenderChipText,
  },
  itemsCountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.lavenderSoft,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  itemsCountPillText: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.textPrimary,
  },
  feedbackBanner: {
    backgroundColor: COLORS.lavenderAccent,
    borderRadius: RADII.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  feedbackText: {
    fontSize: 12,
    color: COLORS.primaryBlue,
    fontWeight: '500',
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 10,
    gap: 10,
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
  },
  itemBody: {
    flex: 1,
  },
  itemName: {
    fontSize: 13.5,
    fontWeight: '500',
    color: COLORS.textPrimary,
    lineHeight: 18,
  },
  itemMeta: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  itemSubMeta: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  itemLineTotal: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  taxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 5,
  },
  taxLabel: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  taxVal: {
    fontSize: 13.5,
    fontWeight: '500',
    color: COLORS.textPrimary,
  },
  moreActionsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  moreActionsLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  moreIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.lavenderAccent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreActionsTitle: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.textPrimary,
  },
  moreExpandedBody: {
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
    paddingTop: 10,
    marginTop: 6,
    gap: 10,
  },
  moreActionLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  moreActionLinkText: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.primaryBlue,
  },
  auditNote: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    lineHeight: 16,
  },
  sectionCaption: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
    letterSpacing: 0.7,
    marginTop: 4,
    marginLeft: 2,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  historyLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  historyPlusCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.lavenderAccent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyActor: {
    fontSize: 13.5,
    fontWeight: '500',
    color: COLORS.textPrimary,
  },
  historyTime: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  historyAmt: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: SPACING.lg,
    paddingTop: 10,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
  },
  shareBtn: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    backgroundColor: COLORS.surfaceSubtle,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  shareBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  printBtn: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    backgroundColor: COLORS.primaryBlue,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  printBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.white,
  },
  printStatusBox: {
    borderRadius: RADII.sm,
    padding: 10,
    marginBottom: 12,
  },
  printStatusInfo: {
    backgroundColor: COLORS.lavenderSoft,
  },
  printStatusWarn: {
    backgroundColor: COLORS.warningSoft,
  },
  printStatusText: {
    fontSize: 12,
    color: COLORS.textPrimary,
    lineHeight: 16,
  },
  printBytesText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 4,
    fontWeight: '500',
  },
  paperPreview: {
    backgroundColor: '#FAFAFA',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    padding: 14,
    alignItems: 'center',
  },
  paperMonoText: {
    fontFamily: Platform.select({ ios: 'Courier', android: 'monospace', default: 'monospace' }),
    fontSize: 11.5,
    lineHeight: 16,
    color: '#111111',
  },
  qrPreviewBlock: {
    alignItems: 'center',
    marginTop: 12,
    gap: 6,
  },
  qrCaption: {
    fontSize: 11,
    color: '#111111',
    fontWeight: '600',
  },
  qrUnconfiguredBox: {
    marginTop: 12,
    padding: 8,
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: 6,
    width: '100%',
  },
  qrUnconfiguredText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 15,
  },
  printModalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  shareSecondaryBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surfaceSubtle,
    alignItems: 'center',
  },
  shareSecondaryBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  printPrimaryBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.primaryBlue,
    alignItems: 'center',
  },
  printPrimaryBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.white,
  },
});
