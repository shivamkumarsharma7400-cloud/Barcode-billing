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
  DEMO_CUSTOMERS,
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
  Customer,
  CustomerInfo,
  HeldCart,
  Invoice,
  PaymentMethod,
  Product,
  ShopProfile,
} from '../domain/types';
import { storageRepository } from '../services/storage';
import { triggerScanFeedback } from '../services/feedback/ScanFeedbackService';
import {
  pingGoogleSheet,
  pullFromGoogleSheet,
  pushToGoogleSheet,
  SheetCounts,
} from '../services/sync/GoogleSheetsSyncService';

export type ScanLookupOutcome =
  | { status: 'added'; product: Product }
  | { status: 'not_found'; code: string };

export interface SheetActionOutcome {
  ok: boolean;
  message: string;
  sheetTitle?: string;
  counts?: SheetCounts;
}

interface PosContextValue {
  isHydrated: boolean;
  products: Product[];
  customers: Customer[];
  activeCart: ActiveCartState;
  cartTotals: CartTotals;
  heldCarts: HeldCart[];
  invoices: Invoice[];
  shopProfile: ShopProfile;
  settings: AppSettings;
  isCharging: boolean;
  isSyncingSheet: boolean;
  sheetStatusNote: string | null;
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
  adjustProductStock: (
    productId: string,
    nextStockQty: number,
    lowStockThreshold?: number,
  ) => void;
  mapBarcodeToProduct: (productId: string, barcode: string) => void;
  deleteProduct: (productId: string) => void;
  upsertCustomer: (customer: Customer) => void;
  deleteCustomer: (customerId: string) => void;
  updateShopProfile: (profile: ShopProfile) => void;
  updateSettings: (nextSettings: AppSettings) => void;
  resetDemoFixtures: () => Promise<void>;
  testSheetConnection: (urlOverride?: string) => Promise<SheetActionOutcome>;
  pullFromSheet: (urlOverride?: string) => Promise<SheetActionOutcome>;
  pushAllToSheet: (urlOverride?: string) => Promise<SheetActionOutcome>;
}

const PosContext = createContext<PosContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export const PosProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isHydrated, setIsHydrated] = useState(false);
  const [products, setProducts] = useState<Product[]>(DEMO_PRODUCTS);
  const [customers, setCustomers] = useState<Customer[]>(DEMO_CUSTOMERS);
  const [activeCart, setActiveCart] = useState<ActiveCartState>(createEmptyCart);
  const [heldCarts, setHeldCarts] = useState<HeldCart[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [shopProfile, setShopProfile] = useState<ShopProfile>(DEFAULT_DEMO_SHOP_PROFILE);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [isCharging, setIsCharging] = useState(false);
  const [isSyncingSheet, setIsSyncingSheet] = useState(false);
  const [sheetStatusNote, setSheetStatusNote] = useState<string | null>(null);

  const chargeLockRef = useRef(false);

  useEffect(() => {
    let mounted = true;
    storageRepository
      .initialize()
      .then((snap) => {
        if (!mounted) return;
        setProducts(snap.products);
        setCustomers(snap.customers);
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

  const updateSettings = useCallback((nextSettings: AppSettings) => {
    setSettings(nextSettings);
    void storageRepository.saveSettings(nextSettings);
  }, []);

  const backgroundAutoSync = useCallback(
    async (payload: {
      action: 'sale' | 'sync_products' | 'sync_customers';
      products?: Product[];
      customers?: Customer[];
      invoice?: Invoice;
    }) => {
      const url = settings.googleSheetWebAppUrl.trim();
      if (!url || !settings.googleSheetAutoSync) return;
      const res = await pushToGoogleSheet(url, payload);
      if (res.ok) {
        const syncedAt = res.syncedAt ?? new Date().toISOString();
        setSettings((prev) => {
          const next: AppSettings = {
            ...prev,
            googleSheetTitle: res.sheetTitle ?? prev.googleSheetTitle,
            lastSheetSyncedAt: syncedAt,
          };
          void storageRepository.saveSettings(next);
          return next;
        });
        setSheetStatusNote(`Synced to ${res.sheetTitle || 'Google Sheet'}`);
      } else if (res.error) {
        setSheetStatusNote(`Offline / Sync pending: ${res.error}`);
      }
    },
    [settings.googleSheetAutoSync, settings.googleSheetWebAppUrl],
  );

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

      let nextCustomers = customers;
      if (activeCart.customer?.id) {
        const targetId = activeCart.customer.id;
        nextCustomers = customers.map((c) =>
          c.id === targetId
            ? {
                ...c,
                totalBillsCount: c.totalBillsCount + 1,
                totalSpentPaise: c.totalSpentPaise + invoice.totalPaise,
                updatedAt: createdAtIso,
              }
            : c,
        );
      }

      const nextCart = createEmptyCart();

      setInvoices(nextInvoices);
      setShopProfile(nextProfile);
      setProducts(nextProducts);
      setCustomers(nextCustomers);
      setActiveCart(nextCart);

      await Promise.all([
        storageRepository.saveInvoices(nextInvoices),
        storageRepository.saveShopProfile(nextProfile),
        storageRepository.saveProducts(nextProducts),
        storageRepository.saveCustomers(nextCustomers),
        storageRepository.saveActiveCart(nextCart),
      ]);

      // Fire-and-forget Google Sheet sync so checkout stays instant & offline-safe
      void backgroundAutoSync({
        action: 'sale',
        products: nextProducts,
        customers: nextCustomers,
        invoice,
      });

      return invoice;
    } finally {
      chargeLockRef.current = false;
      setIsCharging(false);
    }
  }, [activeCart, backgroundAutoSync, customers, invoices, products, shopProfile]);

  const upsertProduct = useCallback(
    (product: Product) => {
      setProducts((prev) => {
        const exists = prev.some((p) => p.id === product.id);
        const next = exists
          ? prev.map((p) => (p.id === product.id ? product : p))
          : [product, ...prev];
        void storageRepository.saveProducts(next);
        void backgroundAutoSync({ action: 'sync_products', products: next });
        return next;
      });
    },
    [backgroundAutoSync],
  );

  const adjustProductStock = useCallback(
    (productId: string, nextStockQty: number, lowStockThreshold?: number) => {
      const clamped = Math.max(0, Math.round(nextStockQty));
      const now = new Date().toISOString();
      setProducts((prev) => {
        const next = prev.map((p) =>
          p.id === productId
            ? {
                ...p,
                stockQty: clamped,
                lowStockThreshold:
                  lowStockThreshold !== undefined
                    ? Math.max(0, Math.round(lowStockThreshold))
                    : p.lowStockThreshold,
                updatedAt: now,
              }
            : p,
        );
        void storageRepository.saveProducts(next);
        void backgroundAutoSync({ action: 'sync_products', products: next });
        return next;
      });
    },
    [backgroundAutoSync],
  );

  const mapBarcodeToProduct = useCallback(
    (productId: string, barcode: string) => {
      const clean = barcode.trim();
      if (!clean) return;
      setProducts((prev) => {
        const next = prev.map((p) => {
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
        void backgroundAutoSync({ action: 'sync_products', products: next });
        return next;
      });
    },
    [backgroundAutoSync],
  );

  const deleteProduct = useCallback(
    (productId: string) => {
      setProducts((prev) => {
        const next = prev.filter((p) => p.id !== productId);
        void storageRepository.saveProducts(next);
        void backgroundAutoSync({ action: 'sync_products', products: next });
        return next;
      });
    },
    [backgroundAutoSync],
  );

  const upsertCustomer = useCallback(
    (customer: Customer) => {
      setCustomers((prev) => {
        const exists = prev.some((c) => c.id === customer.id);
        const next = exists
          ? prev.map((c) => (c.id === customer.id ? customer : c))
          : [customer, ...prev];
        void storageRepository.saveCustomers(next);
        void backgroundAutoSync({ action: 'sync_customers', customers: next });
        return next;
      });
    },
    [backgroundAutoSync],
  );

  const deleteCustomer = useCallback(
    (customerId: string) => {
      setCustomers((prev) => {
        const next = prev.filter((c) => c.id !== customerId);
        void storageRepository.saveCustomers(next);
        void backgroundAutoSync({ action: 'sync_customers', customers: next });
        return next;
      });
    },
    [backgroundAutoSync],
  );

  const updateShopProfile = useCallback((profile: ShopProfile) => {
    setShopProfile(profile);
    void storageRepository.saveShopProfile(profile);
  }, []);

  const resetDemoFixtures = useCallback(async () => {
    const snap = await storageRepository.resetDemoData();
    setProducts(snap.products);
    setCustomers(snap.customers);
    setActiveCart(snap.activeCart);
    setHeldCarts(snap.heldCarts);
    setInvoices(snap.invoices);
    setShopProfile(snap.shopProfile);
    setSettings(snap.settings);
  }, []);

  const testSheetConnection = useCallback(
    async (urlOverride?: string): Promise<SheetActionOutcome> => {
      const targetUrl = (urlOverride ?? settings.googleSheetWebAppUrl).trim();
      setIsSyncingSheet(true);
      try {
        const res = await pingGoogleSheet(targetUrl);
        if (!res.ok) {
          setSheetStatusNote(res.error ?? 'Connection failed');
          return { ok: false, message: res.error ?? 'Connection failed' };
        }
        const nextSettings: AppSettings = {
          ...settings,
          googleSheetWebAppUrl: targetUrl,
          googleSheetTitle: res.sheetTitle ?? settings.googleSheetTitle,
        };
        updateSettings(nextSettings);
        const msg = `Connected to "${res.sheetTitle || 'Google Sheet'}" (${res.counts?.products ?? 0} products, ${res.counts?.customers ?? 0} customers, ${res.counts?.invoices ?? 0} invoices)`;
        setSheetStatusNote(msg);
        return {
          ok: true,
          message: msg,
          sheetTitle: res.sheetTitle,
          counts: res.counts,
        };
      } finally {
        setIsSyncingSheet(false);
      }
    },
    [settings, updateSettings],
  );

  const pullFromSheet = useCallback(
    async (urlOverride?: string): Promise<SheetActionOutcome> => {
      const targetUrl = (urlOverride ?? settings.googleSheetWebAppUrl).trim();
      setIsSyncingSheet(true);
      try {
        const res = await pullFromGoogleSheet(targetUrl);
        if (!res.ok) {
          setSheetStatusNote(res.error ?? 'Pull failed');
          return { ok: false, message: res.error ?? 'Pull failed' };
        }

        const nextProducts = res.products.length > 0 ? res.products : products;
        const nextCustomers = res.customers;

        if (res.products.length > 0) {
          setProducts(nextProducts);
          await storageRepository.saveProducts(nextProducts);
        }
        setCustomers(nextCustomers);
        await storageRepository.saveCustomers(nextCustomers);

        const nowIso = new Date().toISOString();
        updateSettings({
          ...settings,
          googleSheetWebAppUrl: targetUrl,
          googleSheetTitle: res.sheetTitle ?? settings.googleSheetTitle,
          lastSheetSyncedAt: nowIso,
        });

        const msg = `Pulled ${res.products.length} products & ${res.customers.length} customers from "${res.sheetTitle || 'Google Sheet'}"`;
        setSheetStatusNote(msg);
        return { ok: true, message: msg, sheetTitle: res.sheetTitle, counts: res.counts };
      } finally {
        setIsSyncingSheet(false);
      }
    },
    [products, settings, updateSettings],
  );

  const pushAllToSheet = useCallback(
    async (urlOverride?: string): Promise<SheetActionOutcome> => {
      const targetUrl = (urlOverride ?? settings.googleSheetWebAppUrl).trim();
      setIsSyncingSheet(true);
      try {
        const res = await pushToGoogleSheet(targetUrl, {
          action: 'sync_all',
          products,
          customers,
          invoices,
        });
        if (!res.ok) {
          setSheetStatusNote(res.error ?? 'Push failed');
          return { ok: false, message: res.error ?? 'Push failed' };
        }
        const nowIso = res.syncedAt ?? new Date().toISOString();
        updateSettings({
          ...settings,
          googleSheetWebAppUrl: targetUrl,
          googleSheetTitle: res.sheetTitle ?? settings.googleSheetTitle,
          lastSheetSyncedAt: nowIso,
        });
        const msg = `Synced ${products.length} products, ${customers.length} customers & ${invoices.length} invoices to "${res.sheetTitle || 'Google Sheet'}"`;
        setSheetStatusNote(msg);
        return { ok: true, message: msg, sheetTitle: res.sheetTitle, counts: res.counts };
      } finally {
        setIsSyncingSheet(false);
      }
    },
    [customers, invoices, products, settings, updateSettings],
  );

  const cartTotals = useMemo(() => calculateCartTotals(activeCart), [activeCart]);

  const value = useMemo<PosContextValue>(
    () => ({
      isHydrated,
      products,
      customers,
      activeCart,
      cartTotals,
      heldCarts,
      invoices,
      shopProfile,
      settings,
      isCharging,
      isSyncingSheet,
      sheetStatusNote,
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
      adjustProductStock,
      mapBarcodeToProduct,
      deleteProduct,
      upsertCustomer,
      deleteCustomer,
      updateShopProfile,
      updateSettings,
      resetDemoFixtures,
      testSheetConnection,
      pullFromSheet,
      pushAllToSheet,
    }),
    [
      isHydrated,
      products,
      customers,
      activeCart,
      cartTotals,
      heldCarts,
      invoices,
      shopProfile,
      settings,
      isCharging,
      isSyncingSheet,
      sheetStatusNote,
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
      adjustProductStock,
      mapBarcodeToProduct,
      deleteProduct,
      upsertCustomer,
      deleteCustomer,
      updateShopProfile,
      updateSettings,
      resetDemoFixtures,
      testSheetConnection,
      pullFromSheet,
      pushAllToSheet,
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
