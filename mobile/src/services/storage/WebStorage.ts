import {
  DEFAULT_APP_SETTINGS,
  DEFAULT_DEMO_SHOP_PROFILE,
  DEMO_PRODUCTS,
} from '../../data/demoCatalogue';
import { createEmptyCart } from '../../domain/billing';
import {
  ActiveCartState,
  AppSettings,
  HeldCart,
  Invoice,
  Product,
  ShopProfile,
} from '../../domain/types';
import { AppSnapshotData, StorageRepository } from './StorageRepository';

const KEYS = {
  seeded: 'koshbill_seeded_v1',
  products: 'koshbill_products',
  activeCart: 'koshbill_active_cart',
  heldCarts: 'koshbill_held_carts',
  invoices: 'koshbill_invoices',
  shopProfile: 'koshbill_shop_profile',
  settings: 'koshbill_settings',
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
      return this.resetDemoData();
    }

    return {
      products: readJson<Product[]>(KEYS.products, [...DEMO_PRODUCTS]),
      activeCart: readJson<ActiveCartState>(KEYS.activeCart, createEmptyCart()),
      heldCarts: readJson<HeldCart[]>(KEYS.heldCarts, []),
      invoices: readJson<Invoice[]>(KEYS.invoices, []),
      shopProfile: readJson<ShopProfile>(KEYS.shopProfile, {
        ...DEFAULT_DEMO_SHOP_PROFILE,
      }),
      settings: readJson<AppSettings>(KEYS.settings, {
        ...DEFAULT_APP_SETTINGS,
      }),
    };
  }

  async saveProducts(products: Product[]): Promise<void> {
    writeJson(KEYS.products, products);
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
      activeCart: createEmptyCart(),
      heldCarts: [],
      invoices: [],
      shopProfile: { ...DEFAULT_DEMO_SHOP_PROFILE },
      settings: { ...DEFAULT_APP_SETTINGS },
    };
    writeJson(KEYS.products, snapshot.products);
    writeJson(KEYS.activeCart, snapshot.activeCart);
    writeJson(KEYS.heldCarts, snapshot.heldCarts);
    writeJson(KEYS.invoices, snapshot.invoices);
    writeJson(KEYS.shopProfile, snapshot.shopProfile);
    writeJson(KEYS.settings, snapshot.settings);
    writeJson(KEYS.seeded, true);
    return snapshot;
  }
}
