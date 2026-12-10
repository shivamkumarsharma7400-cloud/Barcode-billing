import {
  DEFAULT_APP_SETTINGS,
  DEFAULT_DEMO_SHOP_PROFILE,
  DEMO_CUSTOMERS,
  DEMO_PRODUCTS,
} from '../../data/demoCatalogue';
import { createEmptyCart } from '../../domain/billing';
import {
  ActiveCartState,
  AppSettings,
  Customer,
  HeldCart,
  Invoice,
  Product,
  ShopProfile,
} from '../../domain/types';
import { AppSnapshotData, StorageRepository } from './StorageRepository';

const KEYS = {
  seeded: 'kartpos_seeded_v1',
  products: 'kartpos_products',
  customers: 'kartpos_customers',
  activeCart: 'kartpos_active_cart',
  heldCarts: 'kartpos_held_carts',
  invoices: 'kartpos_invoices',
  shopProfile: 'kartpos_shop_profile',
  settings: 'kartpos_settings',
} as const;

function readJson<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors cleanly
  }
}

/**
 * Persistent localStorage repository for Web preview/verification,
 * mirroring the native SQLite repository schema and seed behavior.
 */
export class WebStorageRepository implements StorageRepository {
  async initialize(): Promise<AppSnapshotData> {
    const seeded = readJson<boolean>(KEYS.seeded, false);
    if (!seeded) {
      // Migrate from prior koshbill_* keys if present so existing browser state isn't lost
      const legacyProducts = readJson<Product[] | null>('koshbill_products', null);
      if (legacyProducts) {
        const migrated: AppSnapshotData = {
          products: legacyProducts.map((p) => ({
            ...p,
            lowStockThreshold: p.lowStockThreshold ?? 5,
          })),
          customers: [],
          activeCart: readJson<ActiveCartState>('koshbill_active_cart', createEmptyCart()),
          heldCarts: readJson<HeldCart[]>('koshbill_held_carts', []),
          invoices: readJson<Invoice[]>('koshbill_invoices', []),
          shopProfile: readJson<ShopProfile>('koshbill_shop_profile', {
            ...DEFAULT_DEMO_SHOP_PROFILE,
          }),
          settings: {
            ...DEFAULT_APP_SETTINGS,
            ...readJson<Partial<AppSettings>>('koshbill_settings', {}),
          },
        };
        writeJson(KEYS.products, migrated.products);
        writeJson(KEYS.customers, migrated.customers);
        writeJson(KEYS.activeCart, migrated.activeCart);
        writeJson(KEYS.heldCarts, migrated.heldCarts);
        writeJson(KEYS.invoices, migrated.invoices);
        writeJson(KEYS.shopProfile, migrated.shopProfile);
        writeJson(KEYS.settings, migrated.settings);
        writeJson(KEYS.seeded, true);
        return migrated;
      }
      return this.resetDemoData();
    }

    const rawProducts = readJson<Product[]>(KEYS.products, [...DEMO_PRODUCTS]);
    const products = rawProducts.map((p) => ({
      ...p,
      lowStockThreshold: p.lowStockThreshold ?? 5,
    }));

    return {
      products,
      customers: readJson<Customer[]>(KEYS.customers, [...DEMO_CUSTOMERS]),
      activeCart: readJson<ActiveCartState>(KEYS.activeCart, createEmptyCart()),
      heldCarts: readJson<HeldCart[]>(KEYS.heldCarts, []),
      invoices: readJson<Invoice[]>(KEYS.invoices, []),
      shopProfile: readJson<ShopProfile>(KEYS.shopProfile, {
        ...DEFAULT_DEMO_SHOP_PROFILE,
      }),
      settings: {
        ...DEFAULT_APP_SETTINGS,
        ...readJson<Partial<AppSettings>>(KEYS.settings, {}),
      },
    };
  }

  async saveProducts(products: Product[]): Promise<void> {
    writeJson(KEYS.products, products);
  }

  async saveCustomers(customers: Customer[]): Promise<void> {
    writeJson(KEYS.customers, customers);
  }

  async saveActiveCart(cart: ActiveCartState): Promise<void> {
    writeJson(KEYS.activeCart, cart);
  }

  async saveHeldCarts(heldCarts: HeldCart[]): Promise<void> {
    writeJson(KEYS.heldCarts, heldCarts);
  }

  async saveInvoices(invoices: Invoice[]): Promise<void> {
    writeJson(KEYS.invoices, invoices);
  }

  async saveShopProfile(profile: ShopProfile): Promise<void> {
    writeJson(KEYS.shopProfile, profile);
  }

  async saveSettings(settings: AppSettings): Promise<void> {
    writeJson(KEYS.settings, settings);
  }

  async resetDemoData(): Promise<AppSnapshotData> {
    const snapshot: AppSnapshotData = {
      products: [...DEMO_PRODUCTS],
      customers: [...DEMO_CUSTOMERS],
      activeCart: createEmptyCart(),
      heldCarts: [],
      invoices: [],
      shopProfile: { ...DEFAULT_DEMO_SHOP_PROFILE },
      settings: { ...DEFAULT_APP_SETTINGS },
    };
    writeJson(KEYS.products, snapshot.products);
    writeJson(KEYS.customers, snapshot.customers);
    writeJson(KEYS.activeCart, snapshot.activeCart);
    writeJson(KEYS.heldCarts, snapshot.heldCarts);
    writeJson(KEYS.invoices, snapshot.invoices);
    writeJson(KEYS.shopProfile, snapshot.shopProfile);
    writeJson(KEYS.settings, snapshot.settings);
    writeJson(KEYS.seeded, true);
    return snapshot;
  }
}
