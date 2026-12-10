import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  BarcodeScanningResult,
  CameraView,
  useCameraPermissions,
} from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CompactModalSheet } from '../components/CompactModalSheet';
import { ProductCategoryBadge } from '../components/ProductCategoryBadge';
import { formatInr, parseRupeesToPaise } from '../domain/money';
import { Product, ProductCategoryIcon } from '../domain/types';
import { usePos } from '../state/PosStore';
import { preloadScanBeep } from '../services/feedback/ScanFeedbackService';
import { COLORS, RADII, SPACING } from '../theme/tokens';

interface ScannerScreenProps {
  onBack: () => void;
  onOpenCart: () => void;
}

const ZOOM_STEPS = [
  { label: '1x', value: 0 },
  { label: '1.5x', value: 0.25 },
  { label: '2x', value: 0.5 },
] as const;

const GST_RATE_OPTIONS = [0, 500, 1200, 1800, 2800] as const;

export const ScannerScreen: React.FC<ScannerScreenProps> = ({
  onBack,
  onOpenCart,
}) => {
  const insets = useSafeAreaInsets();
  const {
    products,
    activeCart,
    cartTotals,
    scanOrLookupCode,
    updateItemQty,
    upsertProduct,
    mapBarcodeToProduct,
    addProductDirectly,
  } = usePos();

  const [permission, requestPermission] = useCameraPermissions();
  const [scannerPaused, setScannerPaused] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [zoomIdx, setZoomIdx] = useState(0);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // Manual code entry modal
  const [manualVisible, setManualVisible] = useState(false);
  const [manualCode, setManualCode] = useState('');

  // Product not found modal
  const [unknownCode, setUnknownCode] = useState<string | null>(null);
  const [creatingNew, setCreatingNew] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newGstBps, setNewGstBps] = useState<number>(500);
  const [newTaxInclusive, setNewTaxInclusive] = useState(true);
  const [newHsn, setNewHsn] = useState('');
  const [newFormError, setNewFormError] = useState<string | null>(null);

  // Anti-duplicate continuous-view guard:
  // Keeps the active barcode locked while continuously seen in frame;
  // clears ~950ms after the barcode leaves camera view so an intentional rescan increments qty.
  const activeBarcodeLockRef = useRef<string | null>(null);
  const lockReleaseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    void preloadScanBeep();
    return () => {
      if (lockReleaseTimerRef.current) clearTimeout(lockReleaseTimerRef.current);
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    };
  }, []);

  const showEphemeralBanner = useCallback((msg: string) => {
    setStatusBanner(msg);
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    bannerTimerRef.current = setTimeout(() => {
      setStatusBanner(null);
    }, 2400);
  }, []);

  const latestCartItem = useMemo(() => {
    if (activeCart.items.length === 0) return null;
    if (activeCart.lastAddedProductId) {
      const found = activeCart.items.find(
        (i) => i.productId === activeCart.lastAddedProductId,
      );
      if (found) return found;
    }
    return activeCart.items[activeCart.items.length - 1];
  }, [activeCart.items, activeCart.lastAddedProductId]);

  const handleCodeDetected = useCallback(
    async (rawCode: string, fromCamera: boolean) => {
      const code = rawCode.trim();
      if (!code) return;

      if (fromCamera) {
        if (lockReleaseTimerRef.current) {
          clearTimeout(lockReleaseTimerRef.current);
        }
        const alreadyLocked = activeBarcodeLockRef.current === code;
        activeBarcodeLockRef.current = code;
        lockReleaseTimerRef.current = setTimeout(() => {
          activeBarcodeLockRef.current = null;
        }, 950);
        if (alreadyLocked) {
          return;
        }
      }

      const result = await scanOrLookupCode(code);
      if (result.status === 'not_found') {
        setCreatingNew(false);
        setNewName('');
        setNewPrice('');
        setNewHsn('');
        setNewFormError(null);
        setUnknownCode(result.code);
      }
    },
    [scanOrLookupCode],
  );

  const onBarcodeScanned = useCallback(
    (event: BarcodeScanningResult) => {
      if (scannerPaused || manualVisible || unknownCode !== null) return;
      if (event?.data) {
        void handleCodeDetected(event.data, true);
      }
    },
    [handleCodeDetected, manualVisible, scannerPaused, unknownCode],
  );

  const handleToggleScanner = () => {
    setScannerPaused((prev) => {
      const next = !prev;
      showEphemeralBanner(next ? 'Barcode scan paused' : 'Barcode scan active');
      return next;
    });
  };

  const handleToggleTorch = () => {
    if (Platform.OS === 'web') {
      showEphemeralBanner('Flashlight is only supported on mobile camera hardware');
      return;
    }
    setTorchOn((prev) => !prev);
  };

  const handleCycleZoom = () => {
    setZoomIdx((prev) => (prev + 1) % ZOOM_STEPS.length);
  };

  const handleManualSubmit = async () => {
    const trimmed = manualCode.trim();
    if (!trimmed) return;
    setManualVisible(false);
    setManualCode('');
    await handleCodeDetected(trimmed, false);
  };

  const handleMapUnknownToProduct = async (product: Product) => {
    if (!unknownCode) return;
    mapBarcodeToProduct(product.id, unknownCode);
    await addProductDirectly(product);
    showEphemeralBanner(`Mapped "${unknownCode}" to ${product.name}`);
    setUnknownCode(null);
  };

  const handleCreateProductForBarcode = async () => {
    if (!unknownCode) return;
    const trimmedName = newName.trim();
    const paise = parseRupeesToPaise(newPrice);
    if (!trimmedName) {
      setNewFormError('Enter a product name.');
      return;
    }
    if (paise === null || paise <= 0) {
      setNewFormError('Enter a valid price greater than 0.');
      return;
    }

    const now = new Date().toISOString();
    const created: Product = {
      id: `prod-${Date.now().toString(36)}`,
      name: trimmedName,
      pricePaise: paise,
      taxInclusive: newTaxInclusive,
      gstRateBps: newGstBps,
      hsnSac: newHsn.trim() || undefined,
      categoryIcon: 'box' as ProductCategoryIcon,
      barcodes: [unknownCode],
      stockQty: 100,
      lowStockThreshold: 5,
      isDemo: false,
      createdAt: now,
      updatedAt: now,
    };
    upsertProduct(created);
    await addProductDirectly(created);
    setUnknownCode(null);
    showEphemeralBanner(`Saved & added ${created.name}`);
  };

  const zoomStep = ZOOM_STEPS[zoomIdx];
  const hasCameraPermission = permission?.granted === true;

  return (
    <View style={styles.root}>
      {/* Upper ~62% live rear camera preview */}
      <View style={styles.cameraArea}>
        {hasCameraPermission ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            enableTorch={torchOn}
            zoom={zoomStep.value}
            barcodeScannerSettings={{
              barcodeTypes: [
                'ean13',
                'ean8',
                'upc_a',
                'upc_e',
                'code128',
                'code39',
                'itf14',
                'qr',
              ],
            }}
            onBarcodeScanned={scannerPaused ? undefined : onBarcodeScanned}
          />
        ) : (
          <View style={styles.cameraFallback}>
            <Ionicons name="camera-outline" size={34} color="rgba(255,255,255,0.75)" />
            <Text style={styles.cameraFallbackTitle}>
              {permission?.canAskAgain === false
                ? 'Camera access blocked'
                : 'Enable rear camera to scan barcodes'}
            </Text>
            <Text style={styles.cameraFallbackSub}>
              Use Type code below for manual barcode lookup or grant camera access.
            </Text>
            {permission?.canAskAgain !== false ? (
              <TouchableOpacity
                style={styles.permissionBtn}
                onPress={() => void requestPermission()}
              >
                <Text style={styles.permissionBtnText}>Allow Camera</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        )}

        {/* Top-left back chevron and "Scan" title */}
        <View style={[styles.topOverlay, { paddingTop: Math.max(insets.top, 10) + 6 }]}>
          <TouchableOpacity
            onPress={onBack}
            style={styles.backHit}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel="Go back"
          >
            <Ionicons name="chevron-back" size={22} color={COLORS.white} />
            <Text style={styles.topTitle}>Scan</Text>
          </TouchableOpacity>

          {scannerPaused ? (
            <View style={styles.pausedPill}>
              <Text style={styles.pausedPillText}>Paused</Text>
            </View>
          ) : null}
        </View>

        {statusBanner ? (
          <View style={styles.toastWrap}>
            <View style={styles.toastPill}>
              <Text style={styles.toastText}>{statusBanner}</Text>
            </View>
          </View>
        ) : null}

        {/* Four evenly spaced circular translucent controls near lower camera edge */}
        <View style={styles.controlsRow}>
          <TouchableOpacity
            style={styles.controlItem}
            onPress={handleToggleScanner}
            activeOpacity={0.75}
            accessibilityLabel="Scanner toggle"
          >
            <View
              style={[
                styles.controlCircle,
                !scannerPaused && styles.controlCircleActive,
              ]}
            >
              <Ionicons
                name={scannerPaused ? 'pause-outline' : 'scan-outline'}
                size={20}
                color={COLORS.white}
              />
            </View>
            <Text style={styles.controlLabel}>Scanner</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.controlItem}
            onPress={() => setManualVisible(true)}
            activeOpacity={0.75}
            accessibilityLabel="Type code"
          >
            <View style={styles.controlCircle}>
              <Ionicons name="keypad-outline" size={20} color={COLORS.white} />
            </View>
            <Text style={styles.controlLabel}>Type code</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.controlItem}
            onPress={handleToggleTorch}
            activeOpacity={0.75}
            accessibilityLabel="Torch"
          >
            <View
              style={[
                styles.controlCircle,
                torchOn && styles.controlCircleHighlight,
              ]}
            >
              <Ionicons
                name={torchOn ? 'flashlight' : 'flashlight-outline'}
                size={20}
                color={COLORS.white}
              />
            </View>
            <Text style={styles.controlLabel}>Torch</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.controlItem}
            onPress={handleCycleZoom}
            activeOpacity={0.75}
            accessibilityLabel="Zoom"
          >
            <View style={styles.controlCircle}>
              <Text style={styles.zoomText}>{zoomStep.label}</Text>
            </View>
            <Text style={styles.controlLabel}>Zoom</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Bottom ~38% clean white panel */}
      <View
        style={[
          styles.bottomPanel,
          { paddingBottom: Math.max(insets.bottom, 12) + 8 },
        ]}
      >
        {latestCartItem ? (
          <View style={styles.panelFilled}>
            <View>
              <View style={styles.addedHeaderRow}>
                <Ionicons
                  name="checkmark-circle-outline"
                  size={15}
                  color={COLORS.textSecondary}
                />
                <Text style={styles.addedHeaderText}>Added to cart</Text>
              </View>

              <View style={styles.latestItemCard}>
                <ProductCategoryBadge
                  icon={latestCartItem.categoryIcon}
                  size={34}
                />
                <View style={styles.latestItemInfo}>
                  <Text style={styles.latestItemName} numberOfLines={1}>
                    {latestCartItem.name}
                  </Text>
                  <Text style={styles.latestItemPrice}>
                    {formatInr(latestCartItem.unitPricePaise)}
                  </Text>
                </View>

                <View style={styles.qtyStepper}>
                  <TouchableOpacity
                    style={styles.qtyStepBtn}
                    onPress={() =>
                      updateItemQty(
                        latestCartItem.productId,
                        latestCartItem.quantity - 1,
                      )
                    }
                    hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                  >
                    <Ionicons name="remove" size={15} color={COLORS.textPrimary} />
                  </TouchableOpacity>
                  <Text style={styles.qtyStepValue}>{latestCartItem.quantity}</Text>
                  <TouchableOpacity
                    style={styles.qtyStepBtn}
                    onPress={() =>
                      updateItemQty(
                        latestCartItem.productId,
                        latestCartItem.quantity + 1,
                      )
                    }
                    hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                  >
                    <Ionicons name="add" size={15} color={COLORS.textPrimary} />
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* Anchored royal-blue View cart bar */}
            <TouchableOpacity
              style={styles.viewCartBar}
              onPress={onOpenCart}
              activeOpacity={0.88}
            >
              <View style={styles.viewCartLeft}>
                <View style={styles.miniStack}>
                  {activeCart.items.slice(-3).map((item, idx) => (
                    <View
                      key={item.productId}
                      style={[
                        styles.miniStackDot,
                        { marginLeft: idx === 0 ? 0 : -8, zIndex: idx + 1 },
                      ]}
                    >
                      <ProductCategoryBadge icon={item.categoryIcon} size={22} />
                    </View>
                  ))}
                </View>
                <Text style={styles.viewCartLabel}>View cart</Text>
              </View>

              <View style={styles.amountCapsule}>
                <Text style={styles.amountCapsuleText}>
                  {formatInr(cartTotals.totalPaise)}
                </Text>
                <Ionicons
                  name="arrow-forward"
                  size={14}
                  color={COLORS.primaryBlue}
                />
              </View>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.panelEmpty} />
        )}
      </View>

      {/* Manual barcode entry ("Type code") */}
      <CompactModalSheet
        visible={manualVisible}
        title="Enter barcode"
        subtitle="Looks up persistent catalogue by mapped product code"
        onClose={() => setManualVisible(false)}
      >
        <TextInput
          value={manualCode}
          onChangeText={setManualCode}
          placeholder="Type barcode (e.g. TEST-1001)"
          placeholderTextColor={COLORS.textMuted}
          autoFocus
          autoCapitalize="characters"
          returnKeyType="search"
          onSubmitEditing={() => void handleManualSubmit()}
          style={styles.input}
        />
        <TouchableOpacity
          style={styles.primaryModalBtn}
          onPress={() => void handleManualSubmit()}
        >
          <Text style={styles.primaryModalBtnText}>Look up & Add</Text>
        </TouchableOpacity>

        <Text style={styles.demoSectionLabel}>
          DEMO TEST CODES (SYNTHETIC FIXTURES)
        </Text>
        <View style={styles.demoQuickList}>
          {products.slice(0, 6).map((p) => {
            const firstCode = p.barcodes[0];
            if (!firstCode) return null;
            return (
              <TouchableOpacity
                key={p.id}
                style={styles.demoQuickRow}
                onPress={() => {
                  setManualVisible(false);
                  setManualCode('');
                  void handleCodeDetected(firstCode, false);
                }}
              >
                <ProductCategoryBadge icon={p.categoryIcon} size={30} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.demoQuickName} numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Text style={styles.demoQuickCode}>
                    Code: {firstCode} · {formatInr(p.pricePaise)}
                  </Text>
                </View>
                <Ionicons name="add-circle" size={20} color={COLORS.primaryBlue} />
              </TouchableOpacity>
            );
          })}
        </View>
      </CompactModalSheet>

      {/* Unknown barcode flow: map to existing product or create new product */}
      <CompactModalSheet
        visible={unknownCode !== null}
        title="Product not found"
        subtitle={unknownCode ? `Barcode: ${unknownCode}` : undefined}
        onClose={() => setUnknownCode(null)}
      >
        {!creatingNew ? (
          <View>
            <TouchableOpacity
              style={styles.createTriggerBtn}
              onPress={() => setCreatingNew(true)}
            >
              <Ionicons
                name="add-circle-outline"
                size={18}
                color={COLORS.primaryBlue}
              />
              <Text style={styles.createTriggerText}>
                Create new product for this barcode
              </Text>
            </TouchableOpacity>

            <Text style={styles.demoSectionLabel}>
              OR MAP TO EXISTING PRODUCT
            </Text>
            {products.map((p) => (
              <TouchableOpacity
                key={p.id}
                style={styles.demoQuickRow}
                onPress={() => void handleMapUnknownToProduct(p)}
              >
                <ProductCategoryBadge icon={p.categoryIcon} size={30} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.demoQuickName} numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Text style={styles.demoQuickCode}>
                    {formatInr(p.pricePaise)} ·{' '}
                    {p.gstRateBps / 100}% GST ({p.taxInclusive ? 'Incl.' : 'Excl.'})
                  </Text>
                </View>
                <Text style={styles.mapActionText}>Map & Add</Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          <View>
            <Text style={styles.fieldLabel}>Product name *</Text>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder="e.g. Parle-G Gold 100g"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />

            <Text style={styles.fieldLabel}>Price (₹) *</Text>
            <TextInput
              value={newPrice}
              onChangeText={setNewPrice}
              placeholder="e.g. 20.00"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="decimal-pad"
              style={styles.input}
            />

            <Text style={styles.fieldLabel}>GST Rate</Text>
            <View style={styles.rateRow}>
              {GST_RATE_OPTIONS.map((bps) => {
                const active = newGstBps === bps;
                return (
                  <TouchableOpacity
                    key={bps}
                    style={[styles.rateChip, active && styles.rateChipActive]}
                    onPress={() => setNewGstBps(bps)}
                  >
                    <Text
                      style={[
                        styles.rateChipText,
                        active && styles.rateChipTextActive,
                      ]}
                    >
                      {bps / 100}%
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.toggleRow}>
              <Text style={styles.fieldLabel}>Tax included in price</Text>
              <TouchableOpacity
                style={[
                  styles.smallToggle,
                  newTaxInclusive && styles.smallToggleActive,
                ]}
                onPress={() => setNewTaxInclusive((v) => !v)}
              >
                <Text
                  style={[
                    styles.smallToggleText,
                    newTaxInclusive && styles.smallToggleTextActive,
                  ]}
                >
                  {newTaxInclusive ? 'Included' : 'Excluded'}
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.fieldLabel}>HSN / SAC (optional)</Text>
            <TextInput
              value={newHsn}
              onChangeText={setNewHsn}
              placeholder="e.g. 1905"
              placeholderTextColor={COLORS.textMuted}
              style={styles.input}
            />

            {newFormError ? (
              <Text style={styles.errorText}>{newFormError}</Text>
            ) : null}

            <View style={styles.formActionsRow}>
              <TouchableOpacity
                style={styles.secondaryModalBtn}
                onPress={() => setCreatingNew(false)}
              >
                <Text style={styles.secondaryModalBtnText}>Back</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryModalBtn, { flex: 1, marginBottom: 0 }]}
                onPress={() => void handleCreateProductForBarcode()}
              >
                <Text style={styles.primaryModalBtnText}>Save & Add to Cart</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </CompactModalSheet>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  cameraArea: {
    flex: 62,
    backgroundColor: '#1E202B',
    position: 'relative',
    overflow: 'hidden',
  },
  cameraFallback: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#252836',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  cameraFallbackTitle: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '600',
    marginTop: 10,
    textAlign: 'center',
  },
  cameraFallbackSub: {
    color: 'rgba(255,255,255,0.72)',
    fontSize: 12,
    marginTop: 4,
    textAlign: 'center',
    lineHeight: 17,
  },
  permissionBtn: {
    marginTop: 14,
    backgroundColor: COLORS.primaryBlue,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: RADII.pill,
  },
  permissionBtnText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '600',
  },
  topOverlay: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
  },
  backHit: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingRight: 10,
  },
  topTitle: {
    color: COLORS.white,
    fontSize: 17,
    fontWeight: '600',
    marginLeft: 4,
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  pausedPill: {
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  pausedPillText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '500',
  },
  toastWrap: {
    position: 'absolute',
    top: '44%',
    left: 16,
    right: 16,
    alignItems: 'center',
  },
  toastPill: {
    backgroundColor: 'rgba(20, 22, 34, 0.78)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADII.pill,
  },
  toastText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '500',
  },
  controlsRow: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 14,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-start',
  },
  controlItem: {
    alignItems: 'center',
    minWidth: 62,
  },
  controlCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.scannerOverlayControl,
    borderWidth: 1,
    borderColor: COLORS.scannerOverlayBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlCircleActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  controlCircleHighlight: {
    backgroundColor: 'rgba(41, 64, 245, 0.75)',
    borderColor: COLORS.white,
  },
  zoomText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '600',
  },
  controlLabel: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '500',
    marginTop: 5,
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  bottomPanel: {
    flex: 38,
    backgroundColor: COLORS.white,
    paddingHorizontal: SPACING.lg,
    paddingTop: 14,
  },
  panelEmpty: {
    flex: 1,
  },
  panelFilled: {
    flex: 1,
    justifyContent: 'space-between',
  },
  addedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 8,
  },
  addedHeaderText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  latestItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  latestItemInfo: {
    flex: 1,
  },
  latestItemName: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.textPrimary,
  },
  latestItemPrice: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  qtyStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    paddingHorizontal: 6,
    height: 30,
    gap: 6,
  },
  qtyStepBtn: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyStepValue: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
    minWidth: 14,
    textAlign: 'center',
  },
  viewCartBar: {
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.primaryBlue,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 10,
    paddingRight: 8,
  },
  viewCartLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  miniStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  miniStackDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.primaryBlue,
    overflow: 'hidden',
  },
  viewCartLabel: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '600',
  },
  amountCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: RADII.pill,
    paddingHorizontal: 13,
    height: 36,
    gap: 5,
  },
  amountCapsuleText: {
    color: COLORS.primaryBlue,
    fontSize: 14,
    fontWeight: '700',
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
  primaryModalBtn: {
    backgroundColor: COLORS.primaryBlue,
    borderRadius: RADII.pill,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 14,
  },
  primaryModalBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '600',
  },
  secondaryModalBtn: {
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: RADII.pill,
    paddingHorizontal: 18,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryModalBtnText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '500',
  },
  demoSectionLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
    letterSpacing: 0.4,
    marginBottom: 8,
    marginTop: 4,
  },
  demoQuickList: {
    gap: 8,
  },
  demoQuickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceSubtle,
    borderRadius: RADII.sm,
    padding: 10,
    gap: 10,
    marginBottom: 6,
  },
  demoQuickName: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.textPrimary,
  },
  demoQuickCode: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  createTriggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.lavenderAccent,
    borderRadius: RADII.sm,
    paddingVertical: 11,
    marginBottom: 14,
  },
  createTriggerText: {
    color: COLORS.primaryBlue,
    fontSize: 13,
    fontWeight: '600',
  },
  mapActionText: {
    color: COLORS.primaryBlue,
    fontSize: 12,
    fontWeight: '600',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.textSecondary,
    marginBottom: 5,
  },
  rateRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
    flexWrap: 'wrap',
  },
  rateChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  rateChipActive: {
    backgroundColor: COLORS.primaryBlue,
    borderColor: COLORS.primaryBlue,
  },
  rateChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  rateChipTextActive: {
    color: COLORS.white,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  smallToggle: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surfaceSubtle,
  },
  smallToggleActive: {
    backgroundColor: COLORS.lavenderAccent,
  },
  smallToggleText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  smallToggleTextActive: {
    color: COLORS.primaryBlue,
  },
  errorText: {
    color: COLORS.dangerText,
    fontSize: 12,
    marginBottom: 10,
  },
  formActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
});
