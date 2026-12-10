import React, { useEffect, useMemo, useState } from 'react';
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
import { ProductCategoryBadge } from '../components/ProductCategoryBadge';
import { formatInr, parseRupeesToPaise } from '../domain/money';
import { Product, ProductCategoryIcon } from '../domain/types';
import { usePos } from '../state/PosStore';
import { COLORS, RADII, SPACING } from '../theme/tokens';

interface CatalogueScreenProps {
  openAddInitially?: boolean;
  onConsumeOpenAdd?: () => void;
  onAddedToCart?: () => void;
}

const GST_OPTIONS = [0, 500, 1200, 1800, 2800] as const;
const ICON_OPTIONS: ProductCategoryIcon[] = [
  'tag',
  'wafer',
  'coffee',
  'bottle',
  'box',
];

export const CatalogueScreen: React.FC<CatalogueScreenProps> = ({
  openAddInitially,
  onConsumeOpenAdd,
  onAddedToCart,
}) => {
  const insets = useSafeAreaInsets();
  const { products, upsertProduct, deleteProduct, addProductDirectly } = usePos();

  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Product | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [name, setName] = useState('');
  const [priceStr, setPriceStr] = useState('');
  const [gstBps, setGstBps] = useState<number>(500);
  const [taxInclusive, setTaxInclusive] = useState(true);
  const [hsn, setHsn] = useState('');
  const [unitLabel, setUnitLabel] = useState('');
  const [barcodesText, setBarcodesText] = useState('');
  const [stockStr, setStockStr] = useState('25');
  const [icon, setIcon] = useState<ProductCategoryIcon>('box');
  const [formError, setFormError] = useState<string | null>(null);

  const openNewModal = () => {
    setEditing(null);
    setName('');
    setPriceStr('');
    setGstBps(500);
    setTaxInclusive(true);
    setHsn('');
    setUnitLabel('');
    setBarcodesText('');
    setStockStr('25');
    setIcon('box');
    setFormError(null);
    setModalOpen(true);
  };

  useEffect(() => {
    if (openAddInitially) {
      openNewModal();
      onConsumeOpenAdd?.();
    }
  }, [openAddInitially, onConsumeOpenAdd]);

  const openEditModal = (product: Product) => {
    setEditing(product);
    setName(product.name);
    setPriceStr((product.pricePaise / 100).toFixed(2));
    setGstBps(product.gstRateBps);
    setTaxInclusive(product.taxInclusive);
    setHsn(product.hsnSac ?? '');
    setUnitLabel(product.unitLabel ?? '');
    setBarcodesText(product.barcodes.join(', '));
    setStockStr(String(product.stockQty));
    setIcon(product.categoryIcon);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = () => {
    const cleanName = name.trim();
    const paise = parseRupeesToPaise(priceStr);
    if (!cleanName) {
      setFormError('Product name is required.');
      return;
    }
    if (paise === null || paise <= 0) {
      setFormError('Enter a valid price greater than 0.');
      return;
    }
    const barcodes = barcodesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const parsedStock = Math.max(0, parseInt(stockStr || '0', 10) || 0);
    const now = new Date().toISOString();

    const next: Product = {
      id: editing?.id ?? `prod-${Date.now().toString(36)}`,
      name: cleanName,
      pricePaise: paise,
      taxInclusive,
      gstRateBps: gstBps,
      hsnSac: hsn.trim() || undefined,
      unitLabel: unitLabel.trim() || undefined,
      categoryIcon: icon,
      barcodes,
      stockQty: parsedStock,
      isDemo: editing?.isDemo ?? false,
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    };
    upsertProduct(next);
    setModalOpen(false);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.barcodes.some((b) => b.toLowerCase().includes(q)) ||
        (p.hsnSac && p.hsnSac.toLowerCase().includes(q)),
    );
  }, [products, query]);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Products</Text>
        <TouchableOpacity style={styles.addBtn} onPress={openNewModal}>
          <Ionicons name="add" size={16} color={COLORS.white} />
          <Text style={styles.addBtnText}>Add product</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.searchWrap}>
        <Ionicons name="search-outline" size={16} color={COLORS.textSecondary} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search name, barcode, or HSN..."
          placeholderTextColor={COLORS.textMuted}
          style={styles.searchInput}
        />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.listCard}>
          {filtered.map((p, idx) => (
            <View
              key={p.id}
              style={[
                styles.row,
                idx < filtered.length - 1 && styles.rowBorder,
              ]}
            >
              <ProductCategoryBadge icon={p.categoryIcon} size={36} />
              <TouchableOpacity
                style={styles.rowBody}
                onPress={() => openEditModal(p)}
                activeOpacity={0.75}
              >
                <View style={styles.nameLine}>
                  <Text style={styles.prodName} numberOfLines={1}>
                    {p.name}
                  </Text>
                  {p.isDemo ? (
                    <View style={styles.demoTag}>
                      <Text style={styles.demoTagText}>Demo</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.prodMeta}>
                  {formatInr(p.pricePaise)} · {p.gstRateBps / 100}% GST (
                  {p.taxInclusive ? 'Incl.' : 'Excl.'}) · Stock {p.stockQty}
                </Text>
                <Text style={styles.prodBarcode} numberOfLines={1}>
                  Barcodes:{' '}
                  {p.barcodes.length > 0 ? p.barcodes.join(', ') : 'None mapped'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.quickAddBtn}
                onPress={async () => {
                  await addProductDirectly(p);
                  onAddedToCart?.();
                }}
                accessibilityLabel={`Add ${p.name} to cart`}
              >
                <Ionicons name="add" size={18} color={COLORS.primaryBlue} />
              </TouchableOpacity>
            </View>
          ))}
        </View>
      </ScrollView>

      <CompactModalSheet
        visible={modalOpen}
        title={editing ? 'Edit product' : 'New product'}
        subtitle="Map barcodes, unit price, and GST treatment"
        onClose={() => setModalOpen(false)}
      >
        <Text style={styles.fieldLabel}>Name *</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Product name"
          placeholderTextColor={COLORS.textMuted}
          style={styles.input}
        />

        <View style={styles.twoCol}>
          <View style={{ flex: 1 }}>
            <Text style={styles.fieldLabel}>Price (₹) *</Text>
            <TextInput
              value={priceStr}
              onChangeText={setPriceStr}
              placeholder="50.00"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="decimal-pad"
              style={styles.input}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.fieldLabel}>Stock qty</Text>
            <TextInput
              value={stockStr}
              onChangeText={setStockStr}
              keyboardType="number-pad"
              style={styles.input}
            />
          </View>
        </View>

        <Text style={styles.fieldLabel}>Barcodes (comma-separated)</Text>
        <TextInput
          value={barcodesText}
          onChangeText={setBarcodesText}
          placeholder="Scan or type package EAN/UPC/test code"
          placeholderTextColor={COLORS.textMuted}
          style={styles.input}
        />

        <Text style={styles.fieldLabel}>GST Rate</Text>
        <View style={styles.chipRow}>
          {GST_OPTIONS.map((rate) => {
            const active = gstBps === rate;
            return (
              <TouchableOpacity
                key={rate}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setGstBps(rate)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {rate / 100}%
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.toggleRow}>
          <Text style={styles.fieldLabel}>Pricing mode</Text>
          <TouchableOpacity
            style={styles.modePill}
            onPress={() => setTaxInclusive((v) => !v)}
          >
            <Text style={styles.modePillText}>
              {taxInclusive ? 'Tax-inclusive' : 'Tax-exclusive'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.twoCol}>
          <View style={{ flex: 1 }}>
            <Text style={styles.fieldLabel}>HSN / SAC</Text>
            <TextInput
              value={hsn}
              onChangeText={setHsn}
              placeholder="e.g. 0409"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.fieldLabel}>Unit / Pack</Text>
            <TextInput
              value={unitLabel}
              onChangeText={setUnitLabel}
              placeholder="e.g. 250 g"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />
          </View>
        </View>

        <Text style={styles.fieldLabel}>Icon marker</Text>
        <View style={styles.chipRow}>
          {ICON_OPTIONS.map((ic) => (
            <TouchableOpacity
              key={ic}
              style={[
                styles.iconPick,
                icon === ic && styles.iconPickActive,
              ]}
              onPress={() => setIcon(ic)}
            >
              <ProductCategoryBadge icon={ic} size={28} />
            </TouchableOpacity>
          ))}
        </View>

        {formError ? <Text style={styles.errText}>{formError}</Text> : null}

        <View style={styles.actionsRow}>
          {editing ? (
            <TouchableOpacity
              style={styles.deleteBtn}
              onPress={() => {
                deleteProduct(editing.id);
                setModalOpen(false);
              }}
            >
              <Ionicons name="trash-outline" size={18} color={COLORS.dangerText} />
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
            <Text style={styles.saveBtnText}>Save product</Text>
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
    gap: 5,
    backgroundColor: COLORS.primaryBlue,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: RADII.pill,
  },
  addBtnText: {
    color: COLORS.white,
    fontSize: 12.5,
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
  listCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    gap: 10,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
  },
  rowBody: {
    flex: 1,
  },
  nameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  prodName: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  demoTag: {
    backgroundColor: COLORS.lavenderAccent,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 5,
  },
  demoTagText: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.primaryBlue,
  },
  prodMeta: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  prodBarcode: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  quickAddBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.lavenderAccent,
    alignItems: 'center',
    justifyContent: 'center',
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
  twoCol: {
    flexDirection: 'row',
    gap: 10,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
    flexWrap: 'wrap',
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surfaceSubtle,
  },
  chipActive: {
    backgroundColor: COLORS.primaryBlue,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  chipTextActive: {
    color: COLORS.white,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modePill: {
    backgroundColor: COLORS.lavenderAccent,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.pill,
  },
  modePillText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.primaryBlue,
  },
  iconPick: {
    padding: 3,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  iconPickActive: {
    borderColor: COLORS.primaryBlue,
  },
  errText: {
    color: COLORS.dangerText,
    fontSize: 12,
    marginBottom: 8,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  deleteBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.primaryBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '600',
  },
});
