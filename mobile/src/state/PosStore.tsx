import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  DEFAULT_APP_SETTINGS,
  DEFAULT_DEMO_SHOP_PROFILE,
  DEMO_PRODUCTS,
} from '../data/demoCatalogue';
import {
  addProductToCart,
  buildInvoiceFromCart,
  calculateCartTotals,
  createEmptyCart,
  formatInvoiceNumber,
  updateCartItemQuantity,
} from '../domain/billing';
import {
  ActiveCartState,
  AppSettings,
  CartAdjustment,
  CartMode,
  CartTotals,
  CustomerInfo,
  HeldCart,
  Invoice,
  PaymentMethod,
  Product,
  ShopProfile,
} from '../domain/types';
import { storageRepository } from '../services/storage';
import { triggerScanFeedback } from '../services/feedback/ScanFeedbackService';

export type ScanLookupOutcome =
  | { status: 'added'; product: Product }
  | { status: 'not_found'; code: string };

interface PosContextValue {
  isHydrated: boolean;
  products: Product[];
  activeCart: ActiveCartState;
  cartTotals: CartTotals;
  heldCarts: HeldCart[];
  invoices: Invoice[];
  shopProfile: ShopProfile;
  settings: AppSettings;
  isCharging: boolean;
  lookupProductByBarcode: (barcode: string) => Product | undefined;
  scanOrLookupCode: (barcode: string) => Promise<ScanLookupOutcome>;
  addProductDirectly: (product: Product) => Promise<void>;
  updateItemQty: (productId: string, nextQty: number) => void;
  setCartMode: (mode: CartMode) => void;
  setCustomer: (customer: CustomerInfo | null) => void;
  setExtraCharge: (charge: CartAdjustment | null) => void;
  setDiscount: (discount: CartAdjustment | null) => void;
  setPaymentMethod: (method: PaymentMethod) => void;
  clearActiveCart: () => void;
  holdActiveCart: (customLabel?: string) => HeldCart | null;
  reopenHeldCart: (heldId: string) => void;
  deleteHeldCart: (heldId: string) => void;
  finalizeSale: () => Promise<Invoice | null>;
  upsertProduct: (product: Product) => void;
  mapBarcodeToProduct: (productId: string, barcode: string) => void;
  deleteProduct: (productId: string) => void;
  updateShopProfile: (profile: ShopProfile) => void;
  updateSettings: (nextSettings: AppSettings) => void;
  resetDemoFixtures: () => Promise<void>;
}

const PosContext = createContext<PosContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export const PosProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isHydrated, setIsHydrated] = useState(false);
  const [products, setProducts] = useState<Product[]>(DEMO_PRODUCTS);
  const [activeCart, setActiveCart] = useState<ActiveCartState>(createEmptyCart);
  const [heldCarts, setHeldCarts] = useState<HeldCart[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [shopProfile, setShopProfile] = useState<ShopProfile>(DEFAULT_DEMO_SHOP_PROFILE);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [isCharging, setIsCharging] = useState(false);

  const chargeLockRef = useRef(false);

  useEffect(() => {
    let mounted = true;
    storageRepository
      .initialize()
      .then((snap) => {
        if (!mounted) return;
        setProducts(snap.products);
        setActiveCart(snap.activeCart);
        setHeldCarts(snap.heldCarts);
        setInvoices(snap.invoices);
        setShopProfile(snap.shopProfile);
        setSettings(snap.settings);
        setIsHydrated(true);
      })
      .catch(() => {
        if (mounted) setIsHydrated(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const persistActiveCart = useCallback((updater: (prev: ActiveCartState) => ActiveCartState) => {
    setActiveCart((prev) => {
      const next = updater(prev);
      void storageRepository.saveActiveCart(next);
      return next;
    });
  }, []);

  const lookupProductByBarcode = useCallback(
    (barcode: string): Product | undefined => {
      const normalized = barcode.trim().toLowerCase();
      if (!normalized) return undefined;
      return products.find((p) =>
        p.barcodes.some((code) => code.trim().toLowerCase() === normalized),
      );
    },
    [products],
  );

  const addProductDirectly = useCallback(
    async (product: Product) => {
      persistActiveCart((prev) => addProductToCart(prev, product, 1));
      await triggerScanFeedback(settings);
    },
    [persistActiveCart, settings],
  );

  const scanOrLookupCode = useCallback(
    async (barcode: string): Promise<ScanLookupOutcome> => {
      const trimmed = barcode.trim();
      const matched = lookupProductByBarcode(trimmed);
      if (!matched) {
        return { status: 'not_found', code: trimmed };
      }
      persistActiveCart((prev) => addProductToCart(prev, matched, 1));
      await triggerScanFeedback(settings);
      return { status: 'added', product: matched };
    },
    [lookupProductByBarcode, persistActiveCart, settings],
  );

  const updateItemQty = useCallback(
    (productId: string, nextQty: number) => {
      persistActiveCart((prev) => updateCartItemQuantity(prev, productId, nextQty));
    },
    [persistActiveCart],
  );

  const setCartMode = useCallback(
    (mode: CartMode) => {
      persistActiveCart((prev) => ({ ...prev, mode, updatedAt: new Date().toISOString() }));
    },
    [persistActiveCart],
  );

  const setCustomer = useCallback(
    (customer: CustomerInfo | null) => {
      persistActiveCart((prev) => ({
        ...prev,
        customer,
        updatedAt: new Date().toISOString(),
      }));
    },
    [persistActiveCart],
  );

  const setExtraCharge = useCallback(
    (extraCharge: CartAdjustment | null) => {
      persistActiveCart((prev) => ({
        ...prev,
        extraCharge,
        updatedAt: new Date().toISOString(),
      }));
    },
    [persistActiveCart],
  );

  const setDiscount = useCallback(
    (discount: CartAdjustment | null) => {
      persistActiveCart((prev) => ({
        ...prev,
        discount,
        updatedAt: new Date().toISOString(),
      }));
    },
    [persistActiveCart],
  );

  const setPaymentMethod = useCallback(
    (paymentMethod: PaymentMethod) => {
      persistActiveCart((prev) => ({
        ...prev,
        paymentMethod,
        updatedAt: new Date().toISOString(),
      }));
    },
    [persistActiveCart],
  );

  const clearActiveCart = useCallback(() => {
    const empty = createEmptyCart();
    setActiveCart(empty);
    void storageRepository.saveActiveCart(empty);
  }, []);

  const holdActiveCart = useCallback(
    (customLabel?: string): HeldCart | null => {
      const totals = calculateCartTotals(activeCart);
      if (totals.distinctItems === 0) return null;
      const held: HeldCart = {
        id: makeId('held'),
        label:
          customLabel?.trim() ||
          activeCart.customer?.name ||
          `Bill #${heldCarts.length + 1}`,
        cart: activeCart,
        totalPaise: totals.totalPaise,
        itemCount: totals.totalQty,
        heldAt: new Date().toISOString(),
      };
      const nextHeld = [held, ...heldCarts];
      setHeldCarts(nextHeld);
      void storageRepository.saveHeldCarts(nextHeld);

      const empty = createEmptyCart();
      setActiveCart(empty);
      void storageRepository.saveActiveCart(empty);
      return held;
    },
    [activeCart, heldCarts],
  );

  const reopenHeldCart = useCallback(
    (heldId: string) => {
      const target = heldCarts.find((h) => h.id === heldId);
      if (!target) return;
      const remaining = heldCarts.filter((h) => h.id !== heldId);
      setHeldCarts(remaining);
      void storageRepository.saveHeldCarts(remaining);

      const restored: ActiveCartState = {
        ...target.cart,
        updatedAt: new Date().toISOString(),
      };
      setActiveCart(restored);
      void storageRepository.saveActiveCart(restored);
    },
    [heldCarts],
  );

  const deleteHeldCart = useCallback(
    (heldId: string) => {
      const remaining = heldCarts.filter((h) => h.id !== heldId);
      setHeldCarts(remaining);
      void storageRepository.saveHeldCarts(remaining);
    },
    [heldCarts],
  );

  const finalizeSale = useCallback(async (): Promise<Invoice | null> => {
    if (chargeLockRef.current) return null;
    const totals = calculateCartTotals(activeCart);
    if (totals.distinctItems === 0) return null;

    chargeLockRef.current = true;
    setIsCharging(true);
    try {
      const invoiceNumber = formatInvoiceNumber(
        shopProfile.invoicePrefix,
        shopProfile.nextInvoiceSequence,
      );
      const createdAtIso = new Date().toISOString();
      const invoice = buildInvoiceFromCart(
        activeCart,
        shopProfile,
        makeId('inv'),
        invoiceNumber,
        createdAtIso,
      );

      const nextInvoices = [invoice, ...invoices];
      const nextProfile: ShopProfile = {
        ...shopProfile,
        nextInvoiceSequence: shopProfile.nextInvoiceSequence + 1,
      };
      const nextProducts = products.map((prod) => {
        const sold = activeCart.items.find((i) => i.productId === prod.id);
        if (!sold) return prod;
        return {
          ...prod,
          stockQty: Math.max(0, prod.stockQty - sold.quantity),
          updatedAt: createdAtIso,
        };
      });
      const nextCart = createEmptyCart();

      setInvoices(nextInvoices);
      setShopProfile(nextProfile);
      setProducts(nextProducts);
      setActiveCart(nextCart);

      await Promise.all([
        storageRepository.saveInvoices(nextInvoices),
        storageRepository.saveShopProfile(nextProfile),
        storageRepository.saveProducts(nextProducts),
        storageRepository.saveActiveCart(nextCart),
      ]);

      return invoice;
    } finally {
      chargeLockRef.current = false;
      setIsCharging(false);
    }
  }, [activeCart, invoices, products, shopProfile]);

  const upsertProduct = useCallback(
    (product: Product) => {
      setProducts((prev) => {
        const exists = prev.some((p) => p.id === product.id);
        const next = exists
          ? prev.map((p) => (p.id === product.id ? product : p))
          : [product, ...prev];
        void storageRepository.saveProducts(next);
        return next;
      });
    },
    [],
  );

  const mapBarcodeToProduct = useCallback((productId: string, barcode: string) => {
    const clean = barcode.trim();
    if (!clean) return;
    setProducts((prev) => {
      const next = prev.map((p) => {
        // Remove barcode from any other product first to preserve 1:1 barcode mapping
        const filtered = p.barcodes.filter(
          (b) => b.trim().toLowerCase() !== clean.toLowerCase(),
        );
        if (p.id !== productId) {
          return filtered.length === p.barcodes.length
            ? p
            : { ...p, barcodes: filtered, updatedAt: new Date().toISOString() };
        }
        return {
          ...p,
          barcodes: [...filtered, clean],
          updatedAt: new Date().toISOString(),
        };
      });
      void storageRepository.saveProducts(next);
      return next;
    });
  }, []);

  const deleteProduct = useCallback((productId: string) => {
    setProducts((prev) => {
      const next = prev.filter((p) => p.id !== productId);
      void storageRepository.saveProducts(next);
      return next;
    });
  }, []);

  const updateShopProfile = useCallback((profile: ShopProfile) => {
    setShopProfile(profile);
    void storageRepository.saveShopProfile(profile);
  }, []);

  const updateSettings = useCallback((nextSettings: AppSettings) => {
    setSettings(nextSettings);
    void storageRepository.saveSettings(nextSettings);
  }, []);

  const resetDemoFixtures = useCallback(async () => {
    const snap = await storageRepository.resetDemoData();
    setProducts(snap.products);
    setActiveCart(snap.activeCart);
    setHeldCarts(snap.heldCarts);
    setInvoices(snap.invoices);
    setShopProfile(snap.shopProfile);
    setSettings(snap.settings);
  }, []);

  const cartTotals = useMemo(() => calculateCartTotals(activeCart), [activeCart]);

  const value = useMemo<PosContextValue>(
    () => ({
      isHydrated,
      products,
      activeCart,
      cartTotals,
      heldCarts,
      invoices,
      shopProfile,
      settings,
      isCharging,
      lookupProductByBarcode,
      scanOrLookupCode,
      addProductDirectly,
      updateItemQty,
      setCartMode,
      setCustomer,
      setExtraCharge,
      setDiscount,
      setPaymentMethod,
      clearActiveCart,
      holdActiveCart,
      reopenHeldCart,
      deleteHeldCart,
      finalizeSale,
      upsertProduct,
      mapBarcodeToProduct,
      deleteProduct,
      updateShopProfile,
      updateSettings,
      resetDemoFixtures,
    }),
    [
      isHydrated,
      products,
      activeCart,
      cartTotals,
      heldCarts,
      invoices,
      shopProfile,
      settings,
      isCharging,
      lookupProductByBarcode,
      scanOrLookupCode,
      addProductDirectly,
      updateItemQty,
      setCartMode,
      setCustomer,
      setExtraCharge,
      setDiscount,
      setPaymentMethod,
      clearActiveCart,
      holdActiveCart,
      reopenHeldCart,
      deleteHeldCart,
      finalizeSale,
      upsertProduct,
      mapBarcodeToProduct,
      deleteProduct,
      updateShopProfile,
      updateSettings,
      resetDemoFixtures,
    ],
  );

  return <PosContext.Provider value={value}>{children}</PosContext.Provider>;
};

export function usePos(): PosContextValue {
  const ctx = useContext(PosContext);
  if (!ctx) {
    throw new Error('usePos must be used within a PosProvider');
  }
  return ctx;
}
