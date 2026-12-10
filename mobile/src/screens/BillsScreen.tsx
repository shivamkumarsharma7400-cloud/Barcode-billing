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
import { CompactModalSheet } from '../components/CompactModalSheet';
import { formatInr } from '../domain/money';
import { paymentMethodDisplayName } from '../domain/billing';
import { Customer, Invoice } from '../domain/types';
import { usePos } from '../state/PosStore';
import { COLORS, RADII, SPACING } from '../theme/tokens';

interface BillsScreenProps {
  initialTab?: 'invoices' | 'held' | 'customers';
  onOpenInvoice: (invoice: Invoice) => void;
  onResumedHeldCart: () => void;
}

export const BillsScreen: React.FC<BillsScreenProps> = ({
  initialTab = 'invoices',
  onOpenInvoice,
  onResumedHeldCart,
}) => {
  const insets = useSafeAreaInsets();
  const {
    invoices,
    heldCarts,
    customers,
    reopenHeldCart,
    deleteHeldCart,
    upsertCustomer,
    deleteCustomer,
  } = usePos();
  const [tab, setTab] = useState<'invoices' | 'held' | 'customers'>(initialTab);
  const [search, setSearch] = useState('');

  // Customer create/edit modal
  const [custModalOpen, setCustModalOpen] = useState(false);
  const [editingCust, setEditingCust] = useState<Customer | null>(null);
  const [cName, setCName] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cGstin, setCGstin] = useState('');
  const [cAddress, setCAddress] = useState('');
  const [cNotes, setCNotes] = useState('');
  const [cErr, setCErr] = useState<string | null>(null);

  const openNewCustomer = () => {
    setEditingCust(null);
    setCName('');
    setCPhone('');
    setCGstin('');
    setCAddress('');
    setCNotes('');
    setCErr(null);
    setCustModalOpen(true);
  };

  const openEditCustomer = (c: Customer) => {
    setEditingCust(c);
    setCName(c.name);
    setCPhone(c.phone);
    setCGstin(c.gstin ?? '');
    setCAddress(c.address ?? '');
    setCNotes(c.notes ?? '');
    setCErr(null);
    setCustModalOpen(true);
  };

  const handleSaveCustomer = () => {
    const cleanName = cName.trim();
    if (!cleanName) {
      setCErr('Customer name is required.');
      return;
    }
    const now = new Date().toISOString();
    const next: Customer = {
      id: editingCust?.id ?? `cust-${Date.now().toString(36)}`,
      name: cleanName,
      phone: cPhone.trim(),
      gstin: cGstin.trim().toUpperCase() || undefined,
      address: cAddress.trim() || undefined,
      notes: cNotes.trim() || undefined,
      totalBillsCount: editingCust?.totalBillsCount ?? 0,
      totalSpentPaise: editingCust?.totalSpentPaise ?? 0,
      updatedAt: now,
    };
    upsertCustomer(next);
    setCustModalOpen(false);
  };

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return invoices;
    return invoices.filter(
      (i) =>
        i.invoiceNumber.toLowerCase().includes(q) ||
        (i.customer?.name && i.customer.name.toLowerCase().includes(q)),
    );
  }, [invoices, search]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.gstin && c.gstin.toLowerCase().includes(q)),
    );
  }, [customers, search]);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Bills & Customers</Text>
        {tab === 'customers' ? (
          <TouchableOpacity style={styles.addBtn} onPress={openNewCustomer}>
            <Ionicons name="add" size={16} color={COLORS.white} />
            <Text style={styles.addBtnText}>Add</Text>
          </TouchableOpacity>
        ) : null}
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
        <TouchableOpacity
          style={[styles.segmentBtn, tab === 'customers' && styles.segmentActive]}
          onPress={() => setTab('customers')}
        >
          <Text
            style={[
              styles.segmentText,
              tab === 'customers' && styles.segmentTextActive,
            ]}
          >
            Customers ({customers.length})
          </Text>
        </TouchableOpacity>
      </View>

      {tab !== 'held' ? (
        <View style={styles.searchWrap}>
          <Ionicons name="search-outline" size={16} color={COLORS.textSecondary} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={
              tab === 'customers'
                ? 'Search customer name, phone, or GSTIN'
                : 'Search invoice # or customer'
            }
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
                      {inv.customer?.name ? ` · ${inv.customer.name}` : ''}
                    </Text>
                  </View>
                  <Text style={styles.rowAmount}>{formatInr(inv.totalPaise)}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )
        ) : tab === 'held' ? (
          heldCarts.length === 0 ? (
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
          )
        ) : filteredCustomers.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No saved customers</Text>
            <Text style={styles.emptySub}>
              Save customer details once or pull existing customers from your connected Google Sheet in Settings → Sheet.
            </Text>
            <TouchableOpacity style={styles.emptyAddBtn} onPress={openNewCustomer}>
              <Ionicons name="person-add-outline" size={16} color={COLORS.white} />
              <Text style={styles.emptyAddBtnText}>Add customer</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.card}>
            {filteredCustomers.map((c, idx) => (
              <TouchableOpacity
                key={c.id}
                style={[
                  styles.row,
                  idx < filteredCustomers.length - 1 && styles.rowBorder,
                ]}
                onPress={() => openEditCustomer(c)}
              >
                <View style={styles.iconBox}>
                  <Text style={styles.custInitial}>
                    {(c.name[0] || 'C').toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{c.name}</Text>
                  <Text style={styles.rowMeta}>
                    {c.phone || 'No phone'}
                    {c.gstin ? ` · ${c.gstin}` : ''}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.rowAmount}>
                    {formatInr(c.totalSpentPaise)}
                  </Text>
                  <Text style={styles.rowMeta}>{c.totalBillsCount} bills</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>

      <CompactModalSheet
        visible={custModalOpen}
        title={editingCust ? 'Edit customer' : 'New customer'}
        subtitle="Saved locally and synced with Google Sheet Customers tab"
        onClose={() => setCustModalOpen(false)}
      >
        <Text style={styles.fieldLabel}>Customer name *</Text>
        <TextInput
          value={cName}
          onChangeText={setCName}
          placeholder="Full name"
          placeholderTextColor={COLORS.textMuted}
          style={styles.input}
        />
        <Text style={styles.fieldLabel}>Phone</Text>
        <TextInput
          value={cPhone}
          onChangeText={setCPhone}
          placeholder="10-digit mobile"
          placeholderTextColor={COLORS.textMuted}
          keyboardType="phone-pad"
          style={styles.input}
        />
        <Text style={styles.fieldLabel}>GSTIN (optional)</Text>
        <TextInput
          value={cGstin}
          onChangeText={setCGstin}
          placeholder="e.g. 33AAPFU0939F1Z2"
          placeholderTextColor={COLORS.textMuted}
          autoCapitalize="characters"
          style={styles.input}
        />
        <Text style={styles.fieldLabel}>Address (optional)</Text>
        <TextInput
          value={cAddress}
          onChangeText={setCAddress}
          placeholder="Shop / home address"
          placeholderTextColor={COLORS.textMuted}
          style={styles.input}
        />
        <Text style={styles.fieldLabel}>Notes (optional)</Text>
        <TextInput
          value={cNotes}
          onChangeText={setCNotes}
          placeholder="Delivery or credit note"
          placeholderTextColor={COLORS.textMuted}
          style={styles.input}
        />
        {cErr ? <Text style={styles.errText}>{cErr}</Text> : null}
        <View style={styles.modalActions}>
          {editingCust ? (
            <TouchableOpacity
              style={styles.modalDelBtn}
              onPress={() => {
                deleteCustomer(editingCust.id);
                setCustModalOpen(false);
              }}
            >
              <Ionicons name="trash-outline" size={18} color={COLORS.dangerText} />
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity style={styles.modalSaveBtn} onPress={handleSaveCustomer}>
            <Text style={styles.modalSaveBtnText}>Save customer</Text>
          </TouchableOpacity>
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primaryBlue,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
  },
  addBtnText: {
    color: COLORS.white,
    fontSize: 12.5,
    fontWeight: '600',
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
    fontSize: 12.5,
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
  custInitial: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primaryBlue,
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
  emptyAddBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primaryBlue,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADII.pill,
  },
  emptyAddBtnText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '600',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: RADII.sm,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13.5,
    color: COLORS.textPrimary,
    marginBottom: 11,
  },
  errText: {
    fontSize: 12,
    color: COLORS.dangerText,
    marginBottom: 8,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  modalDelBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSaveBtn: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.primaryBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSaveBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '600',
  },
});
