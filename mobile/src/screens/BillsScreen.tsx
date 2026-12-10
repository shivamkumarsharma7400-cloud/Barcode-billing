import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatInr } from '../domain/money';
import { paymentMethodDisplayName } from '../domain/billing';
import { Invoice } from '../domain/types';
import { usePos } from '../state/PosStore';
import { COLORS, RADII, SPACING } from '../theme/tokens';

interface BillsScreenProps {
  initialTab?: 'invoices' | 'held';
  onOpenInvoice: (invoice: Invoice) => void;
  onResumedHeldCart: () => void;
}

export const BillsScreen: React.FC<BillsScreenProps> = ({
  initialTab = 'invoices',
  onOpenInvoice,
  onResumedHeldCart,
}) => {
  const insets = useSafeAreaInsets();
  const { invoices, heldCarts, reopenHeldCart, deleteHeldCart } = usePos();
  const [tab, setTab] = useState<'invoices' | 'held'>(initialTab);
  const [search, setSearch] = useState('');

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return invoices;
    return invoices.filter(
      (i) =>
        i.invoiceNumber.toLowerCase().includes(q) ||
        (i.customer?.name && i.customer.name.toLowerCase().includes(q)),
    );
  }, [invoices, search]);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Bills & History</Text>
      </View>

      <View style={styles.segmentTrack}>
        <TouchableOpacity
          style={[styles.segmentBtn, tab === 'invoices' && styles.segmentActive]}
          onPress={() => setTab('invoices')}
        >
          <Text
            style={[
              styles.segmentText,
              tab === 'invoices' && styles.segmentTextActive,
            ]}
          >
            Invoices ({invoices.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.segmentBtn, tab === 'held' && styles.segmentActive]}
          onPress={() => setTab('held')}
        >
          <Text
            style={[
              styles.segmentText,
              tab === 'held' && styles.segmentTextActive,
            ]}
          >
            Held ({heldCarts.length})
          </Text>
        </TouchableOpacity>
      </View>

      {tab === 'invoices' ? (
        <View style={styles.searchWrap}>
          <Ionicons name="search-outline" size={16} color={COLORS.textSecondary} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search invoice # or customer"
            placeholderTextColor={COLORS.textMuted}
            style={styles.searchInput}
          />
        </View>
      ) : null}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {tab === 'invoices' ? (
          filteredInvoices.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No saved invoices</Text>
              <Text style={styles.emptySub}>
                Completed sales appear here and remain available across app restarts.
              </Text>
            </View>
          ) : (
            <View style={styles.card}>
              {filteredInvoices.map((inv, idx) => (
                <TouchableOpacity
                  key={inv.id}
                  style={[
                    styles.row,
                    idx < filteredInvoices.length - 1 && styles.rowBorder,
                  ]}
                  onPress={() => onOpenInvoice(inv)}
                >
                  <View style={styles.iconBox}>
                    <Ionicons
                      name="receipt-outline"
                      size={17}
                      color={COLORS.lavenderChipText}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{inv.invoiceNumber}</Text>
                    <Text style={styles.rowMeta}>
                      {new Date(inv.createdAtIso).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}{' '}
                      · {paymentMethodDisplayName(inv.paymentMethod)}
                    </Text>
                  </View>
                  <Text style={styles.rowAmount}>{formatInr(inv.totalPaise)}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )
        ) : heldCarts.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No held bills</Text>
            <Text style={styles.emptySub}>
              Use Hold on the Cart screen to save a draft bill for later checkout.
            </Text>
          </View>
        ) : (
          <View style={styles.card}>
            {heldCarts.map((held, idx) => (
              <View
                key={held.id}
                style={[
                  styles.row,
                  idx < heldCarts.length - 1 && styles.rowBorder,
                ]}
              >
                <View style={styles.iconBox}>
                  <Ionicons
                    name="pause-circle-outline"
                    size={18}
                    color={COLORS.lavenderChipText}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{held.label}</Text>
                  <Text style={styles.rowMeta}>
                    {held.itemCount} items · {formatInr(held.totalPaise)}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.resumeBtn}
                  onPress={() => {
                    reopenHeldCart(held.id);
                    onResumedHeldCart();
                  }}
                >
                  <Text style={styles.resumeBtnText}>Resume</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.delBtn}
                  onPress={() => deleteHeldCart(held.id)}
                >
                  <Ionicons
                    name="trash-outline"
                    size={16}
                    color={COLORS.dangerText}
                  />
                </TouchableOpacity>
              </View>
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
  header: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  segmentTrack: {
    flexDirection: 'row',
    backgroundColor: COLORS.lavenderSoft,
    marginHorizontal: SPACING.lg,
    marginBottom: 12,
    borderRadius: 12,
    padding: 3,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 9,
  },
  segmentActive: {
    backgroundColor: COLORS.white,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  segmentTextActive: {
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.white,
    marginHorizontal: SPACING.lg,
    marginBottom: 12,
    borderRadius: RADII.pill,
    paddingHorizontal: 14,
    height: 40,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: COLORS.textPrimary,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: 24,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 10,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: COLORS.lavenderAccent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  rowMeta: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  rowAmount: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  resumeBtn: {
    backgroundColor: COLORS.lavenderAccent,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.pill,
  },
  resumeBtnText: {
    color: COLORS.primaryBlue,
    fontSize: 12,
    fontWeight: '600',
  },
  delBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.md,
    padding: 20,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  emptySub: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 18,
  },
});
