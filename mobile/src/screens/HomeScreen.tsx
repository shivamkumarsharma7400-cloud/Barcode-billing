import React, { useMemo } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';
import { APP_BRAND } from '../config/brand';
import { BrandMark } from '../components/BrandMark';
import { formatInr } from '../domain/money';
import { paymentMethodDisplayName } from '../domain/billing';
import { Invoice } from '../domain/types';
import { usePos } from '../state/PosStore';
import { COLORS, RADII, SPACING } from '../theme/tokens';

interface HomeScreenProps {
  onOpenScan: () => void;
  onOpenCart: () => void;
  onOpenCatalogue: (startAdding?: boolean) => void;
  onOpenBills: (tab?: 'invoices' | 'held') => void;
  onOpenSettings: () => void;
  onOpenInvoice: (invoice: Invoice) => void;
}

function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function isSameMonth(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onOpenScan,
  onOpenCart,
  onOpenCatalogue,
  onOpenBills,
  onOpenSettings,
  onOpenInvoice,
}) => {
  const insets = useSafeAreaInsets();
  const { invoices, heldCarts, cartTotals, shopProfile } = usePos();

  const stats = useMemo(() => {
    const now = new Date();
    let todaySalesPaise = 0;
    let todayOrders = 0;
    let todayItems = 0;
    let monthGstPaise = 0;

    for (const inv of invoices) {
      const dt = new Date(inv.createdAtIso);
      if (isSameCalendarDay(dt, now)) {
        todaySalesPaise += inv.totalPaise;
        todayOrders += 1;
        todayItems += inv.items.reduce((sum, i) => sum + i.quantity, 0);
      }
      if (isSameMonth(dt, now)) {
        monthGstPaise += inv.includedTaxPaise + inv.exclusiveTaxPaise;
      }
    }

    const avgSalePaise =
      todayOrders > 0 ? Math.round(todaySalesPaise / todayOrders) : 0;

    return {
      todaySalesPaise,
      todayOrders,
      todayItems,
      avgSalePaise,
      monthGstPaise,
    };
  }, [invoices]);

  const now = new Date();
  const todayLabel = now.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const monthShort = now
    .toLocaleDateString('en-US', { month: 'short' })
    .toUpperCase();

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Top header */}
      <View style={styles.topBar}>
        <View style={styles.brandRow}>
          <BrandMark size={28} />
          <View>
            <Text style={styles.brandName}>{APP_BRAND.appName}</Text>
            <Text style={styles.shopSub} numberOfLines={1}>
              {shopProfile.shopName}
              {shopProfile.isDemoProfile ? ' · Demo' : ''}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.settingsIconBtn}
          onPress={onOpenSettings}
          accessibilityLabel="Shop and printer settings"
        >
          <Ionicons name="settings-outline" size={20} color={COLORS.textPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Main Blue Today Card matching home screen & website hero phone */}
        <View style={styles.todayCard}>
          <View style={styles.todayIllustration} pointerEvents="none">
            <Svg width="112" height="84" viewBox="0 0 112 84" fill="none">
              <Path
                d="M72 16C72 10 77 6 83 6C88 6 92 9 94 13C99 13 103 17 103 22C103 27 99 31 93 31H73C68 31 64 27 64 22C64 18 68 15 72 16Z"
                fill="rgba(255,255,255,0.16)"
              />
              <Rect
                x="44"
                y="40"
                width="54"
                height="38"
                rx="4"
                fill="rgba(255,255,255,0.18)"
              />
              <Path
                d="M38 40L44 26H98L104 40H38Z"
                fill="rgba(255,255,255,0.28)"
              />
              <Rect
                x="63"
                y="52"
                width="16"
                height="26"
                rx="2"
                fill="rgba(255,255,255,0.34)"
              />
            </Svg>
          </View>

          <Text style={styles.todayTitle}>Today</Text>
          <Text style={styles.todayDate}>{todayLabel}</Text>

          <View style={styles.totalSalesPill}>
            <Text style={styles.totalSalesPillText}>Total sales</Text>
          </View>

          <Text style={styles.heroAmount}>{formatInr(stats.todaySalesPaise)}</Text>
          <Text style={styles.avgSaleText}>
            Avg sale {formatInr(stats.avgSalePaise)}
          </Text>

          <View style={styles.statTilesRow}>
            <View style={styles.statTile}>
              <Text style={styles.statTileLabel}>Orders</Text>
              <Text style={styles.statTileVal}>{stats.todayOrders}</Text>
            </View>
            <View style={styles.statTile}>
              <Text style={styles.statTileLabel}>Items</Text>
              <Text style={styles.statTileVal}>{stats.todayItems}</Text>
            </View>
            <TouchableOpacity
              style={styles.statTile}
              onPress={() => onOpenBills('held')}
              activeOpacity={0.8}
            >
              <Text style={styles.statTileLabel}>Held</Text>
              <Text style={styles.statTileVal}>{heldCarts.length}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Quick actions */}
        <Text style={styles.sectionHeading}>Quick actions</Text>
        <View style={styles.quickActionsRow}>
          <TouchableOpacity
            style={styles.quickActionItem}
            onPress={onOpenScan}
            activeOpacity={0.8}
          >
            <View style={[styles.quickIconBox, styles.quickIconPrimary]}>
              <Ionicons name="scan-outline" size={21} color={COLORS.white} />
            </View>
            <Text style={styles.quickLabel}>Scan</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickActionItem}
            onPress={() => onOpenCatalogue(true)}
            activeOpacity={0.8}
          >
            <View style={styles.quickIconBox}>
              <Ionicons
                name="cube-outline"
                size={21}
                color={COLORS.primaryBlue}
              />
            </View>
            <Text style={styles.quickLabel}>Add Prod...</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickActionItem}
            onPress={onOpenCart}
            activeOpacity={0.8}
          >
            <View style={styles.quickIconBox}>
              <Ionicons
                name="cart-outline"
                size={21}
                color={COLORS.primaryBlue}
              />
              {cartTotals.totalQty > 0 ? (
                <View style={styles.miniBadge}>
                  <Text style={styles.miniBadgeText}>{cartTotals.totalQty}</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.quickLabel}>Cart</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickActionItem}
            onPress={() => onOpenBills('held')}
            activeOpacity={0.8}
          >
            <View style={styles.quickIconBox}>
              <Ionicons
                name="pause-circle-outline"
                size={21}
                color={COLORS.primaryBlue}
              />
              {heldCarts.length > 0 ? (
                <View style={styles.miniBadge}>
                  <Text style={styles.miniBadgeText}>{heldCarts.length}</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.quickLabel}>Held bills</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.quickActionItem}
            onPress={onOpenSettings}
            activeOpacity={0.8}
          >
            <View style={styles.quickIconBox}>
              <Ionicons
                name="print-outline"
                size={21}
                color={COLORS.primaryBlue}
              />
            </View>
            <Text style={styles.quickLabel}>Printer</Text>
          </TouchableOpacity>
        </View>

        {/* GST summary card */}
        <View style={styles.gstCard}>
          <View style={styles.gstTopRow}>
            <View style={styles.monthPill}>
              <Text style={styles.monthPillText}>{monthShort}</Text>
            </View>
            <Text style={styles.gstTitle}>GST</Text>
            <View style={styles.gstIconBadge}>
              <Ionicons
                name="business-outline"
                size={14}
                color={COLORS.white}
              />
            </View>
          </View>
          <Text style={styles.gstAmount}>{formatInr(stats.monthGstPaise)}</Text>
          <Text style={styles.gstSub}>GST recorded this month</Text>
        </View>

        {/* Recent Invoices */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionHeading}>Recent invoices</Text>
          {invoices.length > 0 ? (
            <TouchableOpacity onPress={() => onOpenBills('invoices')}>
              <Text style={styles.viewAllLink}>View all</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {invoices.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyCardTitle}>No sales recorded yet</Text>
            <Text style={styles.emptyCardSub}>
              Tap Scan above to scan the 3 demo products (TEST-1001, TEST-1002, TEST-1003) and record an invoice.
            </Text>
            <TouchableOpacity style={styles.startScanBtn} onPress={onOpenScan}>
              <Ionicons name="scan-outline" size={16} color={COLORS.white} />
              <Text style={styles.startScanBtnText}>Start scanning</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.listCard}>
            {invoices.slice(0, 5).map((inv, idx) => (
              <TouchableOpacity
                key={inv.id}
                style={[
                  styles.invoiceRow,
                  idx < Math.min(invoices.length, 5) - 1 && styles.rowBorder,
                ]}
                onPress={() => onOpenInvoice(inv)}
                activeOpacity={0.75}
              >
                <View style={styles.invIcon}>
                  <Ionicons
                    name="receipt-outline"
                    size={16}
                    color={COLORS.lavenderChipText}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.invNum}>{inv.invoiceNumber}</Text>
                  <Text style={styles.invMeta}>
                    {paymentMethodDisplayName(inv.paymentMethod)} ·{' '}
                    {inv.items.reduce((s, i) => s + i.quantity, 0)} items
                  </Text>
                </View>
                <Text style={styles.invTotal}>{formatInr(inv.totalPaise)}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.surfaceSubtle,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: 10,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  brandName: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  shopSub: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
  },
  settingsIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: 24,
  },
  todayCard: {
    backgroundColor: COLORS.primaryBlue,
    borderRadius: RADII.lg,
    padding: 16,
    position: 'relative',
    overflow: 'hidden',
    marginBottom: 16,
  },
  todayIllustration: {
    position: 'absolute',
    right: 12,
    top: 24,
  },
  todayTitle: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: '700',
  },
  todayDate: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 11.5,
    marginTop: 2,
  },
  totalSalesPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: RADII.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
    marginTop: 10,
  },
  totalSalesPillText: {
    color: COLORS.white,
    fontSize: 10.5,
    fontWeight: '600',
  },
  heroAmount: {
    color: COLORS.white,
    fontSize: 28,
    fontWeight: '700',
    marginTop: 6,
  },
  avgSaleText: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 11.5,
    marginTop: 2,
  },
  statTilesRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  statTile: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: RADII.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  statTileLabel: {
    color: 'rgba(255,255,255,0.78)',
    fontSize: 10.5,
    fontWeight: '500',
  },
  statTileVal: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '700',
    marginTop: 2,
  },
  sectionHeading: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  viewAllLink: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.primaryBlue,
    marginBottom: 10,
  },
  quickActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
    gap: 6,
  },
  quickActionItem: {
    flex: 1,
    alignItems: 'center',
  },
  quickIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    position: 'relative',
  },
  quickIconPrimary: {
    backgroundColor: COLORS.primaryBlue,
    borderColor: COLORS.primaryBlue,
  },
  miniBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.primaryBlue,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  miniBadgeText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: '700',
  },
  quickLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: COLORS.textPrimary,
    marginTop: 5,
    textAlign: 'center',
  },
  gstCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.md,
    padding: 14,
    marginBottom: 14,
    alignItems: 'center',
  },
  gstTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 8,
  },
  monthPill: {
    backgroundColor: COLORS.lavenderSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  monthPillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: COLORS.primaryBlue,
  },
  gstTitle: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  gstIconBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.primaryBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gstAmount: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  gstSub: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.md,
    padding: 16,
    alignItems: 'center',
  },
  emptyCardTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  emptyCardSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 12,
    lineHeight: 17,
  },
  startScanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primaryBlue,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: RADII.pill,
  },
  startScanBtnText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '600',
  },
  listCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
  },
  invoiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    gap: 10,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
  },
  invIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.lavenderAccent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  invNum: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  invMeta: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  invTotal: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
});
