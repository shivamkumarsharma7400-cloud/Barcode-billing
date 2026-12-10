import {
  ActiveCartState,
  AppSettings,
  Customer,
  HeldCart,
  Invoice,
  Product,
  ShopProfile,
} from '../../domain/types';

export interface AppSnapshotData {
  products: Product[];
  customers: Customer[];
  activeCart: ActiveCartState;
  heldCarts: HeldCart[];
  invoices: Invoice[];
  shopProfile: ShopProfile;
  settings: AppSettings;
}

export interface StorageRepository {
  initialize(): Promise<AppSnapshotData>;
  saveProducts(products: Product[]): Promise<void>;
  saveCustomers(customers: Customer[]): Promise<void>;
  saveActiveCart(cart: ActiveCartState): Promise<void>;
  saveHeldCarts(heldCarts: HeldCart[]): Promise<void>;
  saveInvoices(invoices: Invoice[]): Promise<void>;
  saveShopProfile(profile: ShopProfile): Promise<void>;
  saveSettings(settings: AppSettings): Promise<void>;
  resetDemoData(): Promise<AppSnapshotData>;
}
