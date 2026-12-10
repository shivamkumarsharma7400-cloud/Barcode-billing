import React, { useState } from 'react';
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
import { APP_BRAND } from '../config/brand';
import { CompactModalSheet } from '../components/CompactModalSheet';
import { ProductCategoryBadge } from '../components/ProductCategoryBadge';
import { formatInr, parseRupeesToPaise } from '../domain/money';
import { CartMode, Customer, Invoice, PaymentMethod } from '../domain/types';
import { usePos } from '../state/PosStore';
import { COLORS, RADII, SPACING } from '../theme/tokens';

interface CartScreenProps {
  onBack: () => void;
  onScanMore: () => void;
  onSaleCharged: (invoice: Invoice) => void;
  onHeldSuccess: () => void;
}

export const CartScreen: React.FC<CartScreenProps> = ({
  onBack,
  onScanMore,
  onSaleCharged,
  onHeldSuccess,
}) => {
  const insets = useSafeAreaInsets();
  const {
    activeCart,
    customers,
    cartTotals,
    isCharging,
    updateItemQty,
    setCartMode,
    setCustomer,
    upsertCustomer,
    setExtraCharge,
    setDiscount,
    setPaymentMethod,
    clearActiveCart,
    holdActiveCart,
    finalizeSale,
  } = usePos();

  const [customerModal, setCustomerModal] = useState(false);
  const [custQuery, setCustQuery] = useState('');
  const [creatingCustomer, setCreatingCustomer] = useState(false);
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custGstin, setCustGstin] = useState('');
  const [custAddress, setCustAddress] = useState('');
  const [custError, setCustError] = useState<string | null>(null);

  const [chargeModal, setChargeModal] = useState(false);
  const [chargeLabel, setChargeLabel] = useState(
    activeCart.extraCharge?.label ?? 'Packing / Delivery',
  );
  const [chargeAmount, setChargeAmount] = useState(
    activeCart.extraCharge
      ? (activeCart.extraCharge.amountPaise / 100).toFixed(2)
      : '',
  );

  const [discountModal, setDiscountModal] = useState(false);
  const [discountLabel, setDiscountLabel] = useState(
    activeCart.discount?.label ?? 'Discount',
  );
  const [discountAmount, setDiscountAmount] = useState(
    activeCart.discount ? (activeCart.discount.amountPaise / 100).toFixed(2) : '',
  );

  const [estimateModal, setEstimateModal] = useState(false);
  const [holdModal, setHoldModal] = useState(false);
  const [holdLabel, setHoldLabel] = useState('');

  const handleSelectExistingCustomer = (c: Customer) => {
    setCustomer({
      id: c.id,
      name: c.name,
      phone: c.phone || undefined,
      gstin: c.gstin || undefined,
      address: c.address || undefined,
    });
    setCustomerModal(false);
  };

  const handleSaveNewCustomer = () => {
    const cleanName = custName.trim();
    if (!cleanName) {
      setCustError('Enter customer name.');
      return;
    }
    const created: Customer = {
      id: `cust-${Date.now().toString(36)}`,
      name: cleanName,
      phone: custPhone.trim(),
      gstin: custGstin.trim().toUpperCase() || undefined,
      address: custAddress.trim() || undefined,
      totalBillsCount: 0,
      totalSpentPaise: 0,
      updatedAt: new Date().toISOString(),
    };
    upsertCustomer(created);
    setCustomer({
      id: created.id,
      name: created.name,
      phone: created.phone || undefined,
      gstin: created.gstin,
      address: created.address,
    });
    setCreatingCustomer(false);
    setCustError(null);
    setCustomerModal(false);
  };

  const filteredCustomers = customers.filter((c) => {
    const q = custQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      (c.gstin && c.gstin.toLowerCase().includes(q))
    );
  });

  const handleSaveCharge = () => {
    const paise = parseRupeesToPaise(chargeAmount);
    if (!paise || paise <= 0) {
      setExtraCharge(null);
    } else {
      setExtraCharge({
        label: chargeLabel.trim() || 'Additional charge',
        amountPaise: paise,
      });
    }
    setChargeModal(false);
  };

  const handleSaveDiscount = () => {
    const paise = parseRupeesToPaise(discountAmount);
    if (!paise || paise <= 0) {
      setDiscount(null);
    } else {
      setDiscount({
        label: discountLabel.trim() || 'Discount',
        amountPaise: paise,
      });
    }
    setDiscountModal(false);
  };

  const handleHoldConfirm = () => {
    const held = holdActiveCart(holdLabel);
    setHoldModal(false);
    setHoldLabel('');
    if (held) {
      onHeldSuccess();
    }
  };

  const handleChargePress = async () => {
    if (isCharging || cartTotals.distinctItems === 0) return;
    const invoice = await finalizeSale();
    if (invoice) {
      onSaleCharged(invoice);
    }
  };

  const isEmpty = activeCart.items.length === 0;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Compact top bar */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            onPress={onBack}
            style={styles.backBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel="Back"
          >
            <Ionicons name="chevron-back" size={22} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Cart</Text>
          <View style={styles.countBadge}>
            <Text style={styles.countBadgeText}>{cartTotals.totalQty}</Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.estimateChip}
            onPress={() => setEstimateModal(true)}
            disabled={isEmpty}
          >
            <Ionicons
              name="document-text-outline"
              size={14}
              color={COLORS.lavenderChipText}
            />
            <Text style={styles.estimateChipText}>Estimate</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.clearCartBtn}
            onPress={clearActiveCart}
            disabled={isEmpty}
            accessibilityLabel="Clear cart"
          >
            <Ionicons name="trash-outline" size={16} color={COLORS.dangerText} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Retail / Invoice selector matching reference position */}
      <View style={styles.modeTrack}>
        {(['retail', 'invoice'] as CartMode[]).map((m) => {
          const active = activeCart.mode === m;
          return (
            <TouchableOpacity
              key={m}
              style={[styles.modeOption, active && styles.modeOptionActive]}
              onPress={() => setCartMode(m)}
              activeOpacity={0.85}
            >
              <Text
                style={[styles.modeText, active && styles.modeTextActive]}
              >
                {m === 'retail' ? 'Retail' : 'Invoice'}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {isEmpty ? (
        <View style={styles.emptyState}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="cart-outline" size={28} color={COLORS.primaryBlue} />
          </View>
          <Text style={styles.emptyTitle}>Your cart is empty</Text>
          <Text style={styles.emptySub}>
            Scan packaged products or type a barcode to start billing.
          </Text>
          <TouchableOpacity style={styles.emptyScanBtn} onPress={onScanMore}>
            <Ionicons name="scan-outline" size={18} color={COLORS.white} />
            <Text style={styles.emptyScanBtnText}>Scan products</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Product list */}
          <View style={styles.itemsCard}>
            {activeCart.items.map((item, idx) => (
              <View
                key={item.productId}
                style={[
                  styles.itemRow,
                  idx < activeCart.items.length - 1 && styles.itemRowBorder,
                ]}
              >
                <ProductCategoryBadge icon={item.categoryIcon} size={34} />

                <View style={styles.itemInfo}>
                  <Text style={styles.itemName} numberOfLines={2}>
                    {item.name}
                  </Text>
                  <Text style={styles.itemPrice}>
                    {formatInr(item.unitPricePaise)}
                  </Text>
                </View>

                <View style={styles.itemControls}>
                  <View style={styles.qtyPill}>
                    <TouchableOpacity
                      style={styles.qtyBtn}
                      onPress={() =>
                        updateItemQty(item.productId, item.quantity - 1)
                      }
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 4 }}
                      accessibilityLabel={`Decrease ${item.name}`}
                    >
                      <Ionicons
                        name="remove"
                        size={14}
                        color={COLORS.textPrimary}
                      />
                    </TouchableOpacity>
                    <Text style={styles.qtyVal}>{item.quantity}</Text>
                    <TouchableOpacity
                      style={styles.qtyBtn}
                      onPress={() =>
                        updateItemQty(item.productId, item.quantity + 1)
                      }
                      hitSlop={{ top: 6, bottom: 6, left: 4, right: 6 }}
                      accessibilityLabel={`Increase ${item.name}`}
                    >
                      <Ionicons name="add" size={14} color={COLORS.textPrimary} />
                    </TouchableOpacity>
                  </View>

                  <TouchableOpacity
                    style={styles.deleteItemBtn}
                    onPress={() => updateItemQty(item.productId, 0)}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                    accessibilityLabel={`Remove ${item.name}`}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={16}
                      color={COLORS.textSecondary}
                    />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>

          {/* Add customer row */}
          <TouchableOpacity
            style={styles.customerRow}
            onPress={() => {
              setCustQuery('');
              setCreatingCustomer(false);
              setCustName('');
              setCustPhone('');
              setCustGstin('');
              setCustAddress('');
              setCustError(null);
              setCustomerModal(true);
            }}
            activeOpacity={0.75}
          >
            <View style={styles.customerLeft}>
              <Ionicons
                name="person-add-outline"
                size={16}
                color={COLORS.textSecondary}
              />
              <Text style={styles.customerText} numberOfLines={1}>
                {activeCart.customer?.name
                  ? `${activeCart.customer.name}${
                      activeCart.customer.phone ? ` · ${activeCart.customer.phone}` : ''
                    }`
                  : 'Add customer'}
              </Text>
            </View>
            <Text style={styles.optionalText}>
              {activeCart.customer ? 'Edit' : 'Optional'}
            </Text>
          </TouchableOpacity>

          {/* Subtotal, tax breakdown, charge/discount pills, emphasized Total */}
          <View style={styles.summaryBlock}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Subtotal</Text>
              <Text style={styles.summaryValue}>
                {formatInr(cartTotals.subtotalPaise)}
              </Text>
            </View>

            {cartTotals.taxGroups.map((grp) => (
              <View
                key={`${grp.gstRateBps}_${grp.taxInclusive}`}
                style={styles.summaryRow}
              >
                <View style={styles.taxLabelGroup}>
                  <Text style={styles.summaryLabel}>GST</Text>
                  <View style={styles.rateTag}>
                    <Text style={styles.rateTagText}>{grp.gstRateLabel}</Text>
                  </View>
                  <Text style={styles.includedHint}>
                    {grp.taxInclusive ? 'included' : 'added'}
                  </Text>
                </View>
                <Text style={styles.summaryValue}>
                  {formatInr(grp.totalTaxPaise)}
                </Text>
              </View>
            ))}

            {activeCart.extraCharge && activeCart.extraCharge.amountPaise > 0 ? (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>
                  {activeCart.extraCharge.label}
                </Text>
                <View style={styles.adjValueRow}>
                  <Text style={styles.summaryValue}>
                    +{formatInr(activeCart.extraCharge.amountPaise)}
                  </Text>
                  <TouchableOpacity onPress={() => setExtraCharge(null)}>
                    <Ionicons
                      name="close-circle"
                      size={15}
                      color={COLORS.textSecondary}
                    />
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}

            {activeCart.discount && activeCart.discount.amountPaise > 0 ? (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>
                  {activeCart.discount.label}
                </Text>
                <View style={styles.adjValueRow}>
                  <Text style={[styles.summaryValue, { color: COLORS.successText }]}>
                    -{formatInr(activeCart.discount.amountPaise)}
                  </Text>
                  <TouchableOpacity onPress={() => setDiscount(null)}>
                    <Ionicons
                      name="close-circle"
                      size={15}
                      color={COLORS.textSecondary}
                    />
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}

            <View style={styles.adjustmentButtonsRow}>
              <TouchableOpacity
                style={styles.addChargePill}
                onPress={() => setChargeModal(true)}
              >
                <Ionicons
                  name="add-circle-outline"
                  size={15}
                  color={COLORS.lavenderChipText}
                />
                <Text style={styles.addChargeText}>Add charge</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.addDiscountPill}
                onPress={() => setDiscountModal(true)}
              >
                <Ionicons
                  name="pricetag-outline"
                  size={14}
                  color={COLORS.primaryBlue}
                />
                <Text style={styles.addDiscountText}>Add discount</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.totalBar}>
              <Text style={styles.totalLabel}>Total</Text>
              <Text style={styles.totalAmount}>
                {formatInr(cartTotals.totalPaise)}
              </Text>
            </View>
          </View>

          {/* Payment method section */}
          <View style={styles.paymentSection}>
            <Text style={styles.paymentHeader}>Payment method</Text>
            <View style={styles.paymentChipsRow}>
              {(
                [
                  { key: 'cash', label: 'Cash', icon: 'cash-outline' },
                  { key: 'card', label: 'Card', icon: 'card-outline' },
                  {
                    key: 'qr_upi',
                    label: APP_BRAND.qrPaymentLabel,
                    icon: 'qr-code-outline',
                  },
                ] as {
                  key: PaymentMethod;
                  label: string;
                  icon: keyof typeof Ionicons.glyphMap;
                }[]
              ).map((opt) => {
                const selected = activeCart.paymentMethod === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    style={[
                      styles.paymentChip,
                      selected && styles.paymentChipSelected,
                    ]}
                    onPress={() => setPaymentMethod(opt.key)}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name={opt.icon}
                      size={15}
                      color={selected ? COLORS.white : COLORS.textSecondary}
                    />
                    <Text
                      style={[
                        styles.paymentChipText,
                        selected && styles.paymentChipTextSelected,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {activeCart.paymentMethod === 'qr_upi' ? (
              <Text style={styles.paymentDisclaimer}>
                Records payment method as {APP_BRAND.qrPaymentLabel}. Verify incoming UPI transfer on your phone before handing goods.
              </Text>
            ) : null}
          </View>
        </ScrollView>
      )}

      {/* Fixed bottom bar: Hold + Charge */}
      <View
        style={[
          styles.bottomBar,
          { paddingBottom: Math.max(insets.bottom, 10) + 6 },
        ]}
      >
        <TouchableOpacity
          style={[styles.holdBtn, isEmpty && styles.btnDisabled]}
          onPress={() => setHoldModal(true)}
          disabled={isEmpty}
        >
          <Ionicons
            name="pause-circle-outline"
            size={17}
            color={COLORS.textPrimary}
          />
          <Text style={styles.holdBtnText}>Hold</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.chargeBtn,
            (isEmpty || isCharging) && styles.btnDisabledBlue,
          ]}
          onPress={() => void handleChargePress()}
          disabled={isEmpty || isCharging}
          activeOpacity={0.85}
        >
          <Text style={styles.chargeBtnText}>
            {isCharging
              ? 'Recording...'
              : `Charge ${formatInr(cartTotals.totalPaise)}`}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Customer picker & creator modal */}
      <CompactModalSheet
        visible={customerModal}
        title={creatingCustomer ? 'New customer' : 'Select customer'}
        subtitle={
          creatingCustomer
            ? 'Saves to persistent directory & syncs with Google Sheet'
            : 'Pick an existing customer or add a new one'
        }
        onClose={() => setCustomerModal(false)}
      >
        {!creatingCustomer ? (
          <View>
            <View style={styles.custActionTopRow}>
              <TouchableOpacity
                style={styles.newCustTrigger}
                onPress={() => setCreatingCustomer(true)}
              >
                <Ionicons
                  name="person-add-outline"
                  size={16}
                  color={COLORS.primaryBlue}
                />
                <Text style={styles.newCustTriggerText}>Add new customer</Text>
              </TouchableOpacity>
              {activeCart.customer ? (
                <TouchableOpacity
                  style={styles.modalClearBtn}
                  onPress={() => {
                    setCustomer(null);
                    setCustomerModal(false);
                  }}
                >
                  <Text style={styles.modalClearBtnText}>Clear</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            <TextInput
              value={custQuery}
              onChangeText={setCustQuery}
              placeholder="Search existing customers by name or phone..."
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />

            {filteredCustomers.length === 0 ? (
              <Text style={styles.noCustHint}>
                {customers.length === 0
                  ? 'No saved customers yet. Tap "Add new customer" or pull from Google Sheet in Settings.'
                  : 'No customers match your search.'}
              </Text>
            ) : (
              filteredCustomers.map((c) => {
                const isSelected = activeCart.customer?.id === c.id;
                return (
                  <TouchableOpacity
                    key={c.id}
                    style={[
                      styles.custPickRow,
                      isSelected && styles.custPickRowActive,
                    ]}
                    onPress={() => handleSelectExistingCustomer(c)}
                  >
                    <View style={styles.custAvatar}>
                      <Text style={styles.custAvatarText}>
                        {(c.name[0] || 'C').toUpperCase()}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.custPickName}>{c.name}</Text>
                      <Text style={styles.custPickMeta}>
                        {c.phone || 'No phone'} · {c.totalBillsCount} bills ·{' '}
                        {formatInr(c.totalSpentPaise)}
                      </Text>
                    </View>
                    {isSelected ? (
                      <Ionicons
                        name="checkmark-circle"
                        size={18}
                        color={COLORS.primaryBlue}
                      />
                    ) : (
                      <Ionicons
                        name="chevron-forward"
                        size={16}
                        color={COLORS.textSecondary}
                      />
                    )}
                  </TouchableOpacity>
                );
              })
            )}
          </View>
        ) : (
          <View>
            <Text style={styles.inputLabel}>Customer name *</Text>
            <TextInput
              value={custName}
              onChangeText={setCustName}
              placeholder="Customer full name"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />
            <Text style={styles.inputLabel}>Phone number</Text>
            <TextInput
              value={custPhone}
              onChangeText={setCustPhone}
              placeholder="10-digit mobile"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="phone-pad"
              style={styles.input}
            />
            <Text style={styles.inputLabel}>GSTIN (optional)</Text>
            <TextInput
              value={custGstin}
              onChangeText={setCustGstin}
              placeholder="e.g. 33AAPFU0939F1Z2"
              placeholderTextColor={COLORS.textMuted}
              autoCapitalize="characters"
              style={styles.input}
            />
            <Text style={styles.inputLabel}>Address (optional)</Text>
            <TextInput
              value={custAddress}
              onChangeText={setCustAddress}
              placeholder="Street / area"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />
            {custError ? <Text style={styles.custErr}>{custError}</Text> : null}
            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                style={styles.custBackBtn}
                onPress={() => setCreatingCustomer(false)}
              >
                <Text style={styles.custBackBtnText}>Back</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalPrimaryBtn, { flex: 1 }]}
                onPress={handleSaveNewCustomer}
              >
                <Text style={styles.modalPrimaryBtnText}>Save & Select</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </CompactModalSheet>

      {/* Add charge modal */}
      <CompactModalSheet
        visible={chargeModal}
        title="Add charge"
        subtitle="Packing, carry bag, or delivery fee"
        onClose={() => setChargeModal(false)}
      >
        <Text style={styles.inputLabel}>Charge description</Text>
        <TextInput
          value={chargeLabel}
          onChangeText={setChargeLabel}
          placeholder="e.g. Carry bag"
          placeholderTextColor={COLORS.textMuted}
          style={styles.input}
        />
        <Text style={styles.inputLabel}>Amount (₹)</Text>
        <TextInput
          value={chargeAmount}
          onChangeText={setChargeAmount}
          placeholder="0.00"
          placeholderTextColor={COLORS.textMuted}
          keyboardType="decimal-pad"
          style={styles.input}
        />
        <TouchableOpacity
          style={styles.modalPrimaryBtn}
          onPress={handleSaveCharge}
        >
          <Text style={styles.modalPrimaryBtnText}>Apply charge</Text>
        </TouchableOpacity>
      </CompactModalSheet>

      {/* Add discount modal */}
      <CompactModalSheet
        visible={discountModal}
        title="Add discount"
        subtitle="Flat cart discount in ₹"
        onClose={() => setDiscountModal(false)}
      >
        <Text style={styles.inputLabel}>Discount label</Text>
        <TextInput
          value={discountLabel}
          onChangeText={setDiscountLabel}
          placeholder="Discount"
          placeholderTextColor={COLORS.textMuted}
          style={styles.input}
        />
        <Text style={styles.inputLabel}>Amount (₹)</Text>
        <TextInput
          value={discountAmount}
          onChangeText={setDiscountAmount}
          placeholder="0.00"
          placeholderTextColor={COLORS.textMuted}
          keyboardType="decimal-pad"
          style={styles.input}
        />
        <TouchableOpacity
          style={styles.modalPrimaryBtn}
          onPress={handleSaveDiscount}
        >
          <Text style={styles.modalPrimaryBtnText}>Apply discount</Text>
        </TouchableOpacity>
      </CompactModalSheet>

      {/* Hold bill modal */}
      <CompactModalSheet
        visible={holdModal}
        title="Hold current cart"
        subtitle="Saves this bill locally so you can resume it later"
        onClose={() => setHoldModal(false)}
      >
        <Text style={styles.inputLabel}>Label (optional)</Text>
        <TextInput
          value={holdLabel}
          onChangeText={setHoldLabel}
          placeholder="e.g. Counter 2 / Customer name"
          placeholderTextColor={COLORS.textMuted}
          style={styles.input}
        />
        <TouchableOpacity
          style={styles.modalPrimaryBtn}
          onPress={handleHoldConfirm}
        >
          <Text style={styles.modalPrimaryBtnText}>
            Hold bill ({formatInr(cartTotals.totalPaise)})
          </Text>
        </TouchableOpacity>
      </CompactModalSheet>

      {/* Estimate summary modal */}
      <CompactModalSheet
        visible={estimateModal}
        title="Cart Estimate"
        subtitle="Non-binding quotation preview (not recorded as a sale)"
        onClose={() => setEstimateModal(false)}
      >
        <View style={styles.estimateCard}>
          {activeCart.items.map((item) => (
            <View key={item.productId} style={styles.estimateRow}>
              <Text style={styles.estimateItemText} numberOfLines={1}>
                {item.quantity} × {item.name}
              </Text>
              <Text style={styles.estimateAmtText}>
                {formatInr(item.unitPricePaise * item.quantity)}
              </Text>
            </View>
          ))}
          <View style={styles.estimateDivider} />
          <View style={styles.estimateRow}>
            <Text style={styles.totalLabel}>Estimated Total</Text>
            <Text style={styles.totalAmount}>
              {formatInr(cartTotals.totalPaise)}
            </Text>
          </View>
        </View>
      </CompactModalSheet>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  header: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  backBtn: {
    padding: 4,
    marginLeft: -4,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  countBadge: {
    backgroundColor: COLORS.lavenderAccent,
    borderRadius: RADII.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginLeft: 2,
  },
  countBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryBlue,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  estimateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.lavenderAccent,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADII.pill,
  },
  estimateChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.lavenderChipText,
  },
  clearCartBtn: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: COLORS.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeTrack: {
    flexDirection: 'row',
    backgroundColor: COLORS.lavenderSoft,
    borderRadius: 12,
    padding: 3,
    marginHorizontal: SPACING.lg,
    marginBottom: 10,
  },
  modeOption: {
    flex: 1,
    paddingVertical: 7,
    alignItems: 'center',
    borderRadius: 9,
  },
  modeOptionActive: {
    backgroundColor: COLORS.white,
    shadowColor: '#20212B',
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 3,
    elevation: 1,
  },
  modeText: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  modeTextActive: {
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: 24,
  },
  itemsCard: {
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 10,
  },
  itemRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
  },
  itemInfo: {
    flex: 1,
    paddingRight: 4,
  },
  itemName: {
    fontSize: 13.5,
    fontWeight: '500',
    color: COLORS.textPrimary,
    lineHeight: 18,
  },
  itemPrice: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  itemControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  qtyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    height: 28,
    paddingHorizontal: 4,
    gap: 4,
  },
  qtyBtn: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyVal: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
    minWidth: 16,
    textAlign: 'center',
  },
  deleteItemBtn: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
  },
  customerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  customerText: {
    fontSize: 13.5,
    fontWeight: '500',
    color: COLORS.textPrimary,
    flex: 1,
  },
  optionalText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  summaryBlock: {
    paddingHorizontal: 2,
    marginBottom: 14,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  summaryLabel: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  summaryValue: {
    fontSize: 13.5,
    fontWeight: '500',
    color: COLORS.textPrimary,
  },
  taxLabelGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rateTag: {
    backgroundColor: COLORS.lavenderSoft,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  rateTagText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  includedHint: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  adjValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  adjustmentButtonsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
    marginBottom: 10,
  },
  addChargePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: COLORS.lavenderAccent,
    borderRadius: RADII.pill,
    paddingVertical: 8,
  },
  addChargeText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.lavenderChipText,
  },
  addDiscountPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#E8F0FE',
    borderRadius: RADII.pill,
    paddingVertical: 8,
  },
  addDiscountText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.primaryBlue,
  },
  totalBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.lavenderSoft,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  totalLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  totalAmount: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.primaryBlue,
  },
  paymentSection: {
    marginTop: 2,
  },
  paymentHeader: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  paymentChipsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  paymentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  paymentChipSelected: {
    backgroundColor: COLORS.primaryBlue,
    borderColor: COLORS.primaryBlue,
  },
  paymentChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  paymentChipTextSelected: {
    color: COLORS.white,
  },
  paymentDisclaimer: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 7,
    lineHeight: 15,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: SPACING.lg,
    paddingTop: 10,
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
  },
  holdBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 46,
    paddingHorizontal: 16,
    borderRadius: 23,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  holdBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  chargeBtn: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    backgroundColor: COLORS.primaryBlue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chargeBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.white,
  },
  btnDisabled: {
    opacity: 0.45,
  },
  btnDisabledBlue: {
    opacity: 0.5,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.lavenderAccent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  emptySub: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 18,
    lineHeight: 18,
  },
  emptyScanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.primaryBlue,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: RADII.pill,
  },
  emptyScanBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '600',
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.textSecondary,
    marginBottom: 5,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: RADII.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.textPrimary,
    marginBottom: 12,
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  modalClearBtn: {
    backgroundColor: COLORS.dangerSoft,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: RADII.pill,
    alignItems: 'center',
  },
  modalClearBtnText: {
    color: COLORS.dangerText,
    fontSize: 14,
    fontWeight: '600',
  },
  modalPrimaryBtn: {
    backgroundColor: COLORS.primaryBlue,
    borderRadius: RADII.pill,
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalPrimaryBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '600',
  },
  estimateCard: {
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: RADII.md,
    padding: 12,
  },
  estimateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
    gap: 8,
  },
  estimateItemText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  estimateAmtText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  estimateDivider: {
    height: 1,
    backgroundColor: COLORS.borderLight,
    marginVertical: 8,
  },
  custActionTopRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  newCustTrigger: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.lavenderAccent,
    paddingVertical: 10,
    borderRadius: RADII.pill,
  },
  newCustTriggerText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.primaryBlue,
  },
  noCustHint: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
    paddingVertical: 16,
    lineHeight: 18,
  },
  custPickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: RADII.sm,
    padding: 10,
    marginBottom: 8,
  },
  custPickRowActive: {
    borderWidth: 1,
    borderColor: COLORS.primaryBlue,
    backgroundColor: COLORS.lavenderSoft,
  },
  custAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.lavenderAccent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  custAvatarText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.primaryBlue,
  },
  custPickName: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  custPickMeta: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  custErr: {
    fontSize: 12,
    color: COLORS.dangerText,
    marginBottom: 10,
  },
  custBackBtn: {
    backgroundColor: COLORS.surfaceSubtle,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: RADII.pill,
    alignItems: 'center',
  },
  custBackBtnText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '500',
  },
});
