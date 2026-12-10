import * as SQLite from 'expo-sqlite';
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

const DB_NAME = 'kartpos.db';

export class SqliteStorageRepository implements StorageRepository {
  private dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

  private async getDb(): Promise<SQLite.SQLiteDatabase> {
    if (!this.dbPromise) {
      this.dbPromise = SQLite.openDatabaseAsync(DB_NAME);
    }
    return this.dbPromise;
  }

  private async ensureSchema(db: SQLite.SQLiteDatabase): Promise<void> {
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        price_paise INTEGER NOT NULL,
        tax_inclusive INTEGER NOT NULL,
        gst_rate_bps INTEGER NOT NULL,
        hsn_sac TEXT,
        unit_label TEXT,
        category_icon TEXT NOT NULL,
        barcodes_json TEXT NOT NULL,
        stock_qty INTEGER NOT NULL,
        low_stock_threshold INTEGER NOT NULL DEFAULT 5,
        is_demo INTEGER NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS customers (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        gstin TEXT,
        address TEXT,
        notes TEXT,
        total_bills_count INTEGER NOT NULL DEFAULT 0,
        total_spent_paise INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS held_carts (
        id TEXT PRIMARY KEY NOT NULL,
        label TEXT NOT NULL,
        cart_json TEXT NOT NULL,
        total_paise INTEGER NOT NULL,
        item_count INTEGER NOT NULL,
        held_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS invoices (
        id TEXT PRIMARY KEY NOT NULL,
        invoice_number TEXT NOT NULL UNIQUE,
        created_at_iso TEXT NOT NULL,
        total_paise INTEGER NOT NULL,
        payload_json TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS kv_store (
        key TEXT PRIMARY KEY NOT NULL,
        value_json TEXT NOT NULL
      );
    `);

    // Safe migration for existing installations created before low_stock_threshold existed
    try {
      await db.execAsync(
        'ALTER TABLE products ADD COLUMN low_stock_threshold INTEGER NOT NULL DEFAULT 5;',
      );
    } catch {
      // Column already exists
    }
  }

  async initialize(): Promise<AppSnapshotData> {
    const db = await this.getDb();
    await this.ensureSchema(db);

    const seededRow = await db.getFirstAsync<{ value_json: string }>(
      'SELECT value_json FROM kv_store WHERE key = ?',
      ['seeded_v1'],
    );

    if (!seededRow) {
      return this.seedInitialData(db);
    }

    const productRows = await db.getAllAsync<{
      id: string;
      name: string;
      price_paise: number;
      tax_inclusive: number;
      gst_rate_bps: number;
      hsn_sac: string | null;
      unit_label: string | null;
      category_icon: Product['categoryIcon'];
      barcodes_json: string;
      stock_qty: number;
      low_stock_threshold: number | null;
      is_demo: number;
      created_at: string;
      updated_at: string;
    }>('SELECT * FROM products ORDER BY name ASC');

    const products: Product[] = productRows.map((row) => ({
      id: row.id,
      name: row.name,
      pricePaise: row.price_paise,
      taxInclusive: row.tax_inclusive === 1,
      gstRateBps: row.gst_rate_bps,
      hsnSac: row.hsn_sac ?? undefined,
      unitLabel: row.unit_label ?? undefined,
      categoryIcon: row.category_icon,
      barcodes: JSON.parse(row.barcodes_json),
      stockQty: row.stock_qty,
      lowStockThreshold: row.low_stock_threshold ?? 5,
      isDemo: row.is_demo === 1,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));

    const customerRows = await db.getAllAsync<{
      id: string;
      name: string;
      phone: string;
      gstin: string | null;
      address: string | null;
      notes: string | null;
      total_bills_count: number;
      total_spent_paise: number;
      updated_at: string;
    }>('SELECT * FROM customers ORDER BY name ASC');

    const customers: Customer[] = customerRows.map((row) => ({
      id: row.id,
      name: row.name,
      phone: row.phone,
      gstin: row.gstin ?? undefined,
      address: row.address ?? undefined,
      notes: row.notes ?? undefined,
      totalBillsCount: row.total_bills_count ?? 0,
      totalSpentPaise: row.total_spent_paise ?? 0,
      updatedAt: row.updated_at,
    }));

    const heldRows = await db.getAllAsync<{
      id: string;
      label: string;
      cart_json: string;
      total_paise: number;
      item_count: number;
      held_at: string;
    }>('SELECT * FROM held_carts ORDER BY held_at DESC');

    const heldCarts: HeldCart[] = heldRows.map((row) => ({
      id: row.id,
      label: row.label,
      cart: JSON.parse(row.cart_json),
      totalPaise: row.total_paise,
      itemCount: row.item_count,
      heldAt: row.held_at,
    }));

    const invoiceRows = await db.getAllAsync<{ payload_json: string }>(
      'SELECT payload_json FROM invoices ORDER BY created_at_iso DESC',
    );
    const invoices: Invoice[] = invoiceRows.map((r) => JSON.parse(r.payload_json));

    const activeCart = await this.readKv<ActiveCartState>(
      db,
      'active_cart',
      createEmptyCart(),
    );
    const shopProfile = await this.readKv<ShopProfile>(
      db,
      'shop_profile',
      DEFAULT_DEMO_SHOP_PROFILE,
    );
    const storedSettings = await this.readKv<Partial<AppSettings>>(
      db,
      'app_settings',
      DEFAULT_APP_SETTINGS,
    );
    const settings: AppSettings = {
      ...DEFAULT_APP_SETTINGS,
      ...storedSettings,
    };

    return {
      products,
      customers,
      activeCart,
      heldCarts,
      invoices,
      shopProfile,
      settings,
    };
  }

  private async readKv<T>(
    db: SQLite.SQLiteDatabase,
    key: string,
    fallback: T,
  ): Promise<T> {
    const row = await db.getFirstAsync<{ value_json: string }>(
      'SELECT value_json FROM kv_store WHERE key = ?',
      [key],
    );
    if (!row) return fallback;
    try {
      return JSON.parse(row.value_json) as T;
    } catch {
      return fallback;
    }
  }

  private async seedInitialData(db: SQLite.SQLiteDatabase): Promise<AppSnapshotData> {
    const snapshot: AppSnapshotData = {
      products: [...DEMO_PRODUCTS],
      customers: [...DEMO_CUSTOMERS],
      activeCart: createEmptyCart(),
      heldCarts: [],
      invoices: [],
      shopProfile: { ...DEFAULT_DEMO_SHOP_PROFILE },
      settings: { ...DEFAULT_APP_SETTINGS },
    };

    await this.saveProducts(snapshot.products);
    await this.saveCustomers(snapshot.customers);
    await this.saveActiveCart(snapshot.activeCart);
    await this.saveHeldCarts(snapshot.heldCarts);
    await this.saveInvoices(snapshot.invoices);
    await this.saveShopProfile(snapshot.shopProfile);
    await this.saveSettings(snapshot.settings);
    await db.runAsync(
      'INSERT OR REPLACE INTO kv_store (key, value_json) VALUES (?, ?)',
      ['seeded_v1', JSON.stringify(true)],
    );
    return snapshot;
  }

  async saveProducts(products: Product[]): Promise<void> {
    const db = await this.getDb();
    await db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM products');
      for (const p of products) {
        await db.runAsync(
          `INSERT INTO products (
            id, name, price_paise, tax_inclusive, gst_rate_bps,
            hsn_sac, unit_label, category_icon, barcodes_json,
            stock_qty, low_stock_threshold, is_demo, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            p.id,
            p.name,
            p.pricePaise,
            p.taxInclusive ? 1 : 0,
            p.gstRateBps,
            p.hsnSac ?? null,
            p.unitLabel ?? null,
            p.categoryIcon,
            JSON.stringify(p.barcodes),
            p.stockQty,
            p.lowStockThreshold ?? 5,
            p.isDemo ? 1 : 0,
            p.createdAt,
            p.updatedAt,
          ],
        );
      }
    });
  }

  async saveCustomers(customers: Customer[]): Promise<void> {
    const db = await this.getDb();
    await db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM customers');
      for (const c of customers) {
        await db.runAsync(
          `INSERT INTO customers (
            id, name, phone, gstin, address, notes,
            total_bills_count, total_spent_paise, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            c.id,
            c.name,
            c.phone,
            c.gstin ?? null,
            c.address ?? null,
            c.notes ?? null,
            c.totalBillsCount,
            c.totalSpentPaise,
            c.updatedAt,
          ],
        );
      }
    });
  }

  async saveActiveCart(cart: ActiveCartState): Promise<void> {
    const db = await this.getDb();
    await db.runAsync(
      'INSERT OR REPLACE INTO kv_store (key, value_json) VALUES (?, ?)',
      ['active_cart', JSON.stringify(cart)],
    );
  }

  async saveHeldCarts(heldCarts: HeldCart[]): Promise<void> {
    const db = await this.getDb();
    await db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM held_carts');
      for (const h of heldCarts) {
        await db.runAsync(
          `INSERT INTO held_carts (id, label, cart_json, total_paise, item_count, held_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            h.id,
            h.label,
            JSON.stringify(h.cart),
            h.totalPaise,
            h.itemCount,
            h.heldAt,
          ],
        );
      }
    });
  }

  async saveInvoices(invoices: Invoice[]): Promise<void> {
    const db = await this.getDb();
    await db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM invoices');
      for (const inv of invoices) {
        await db.runAsync(
          `INSERT INTO invoices (id, invoice_number, created_at_iso, total_paise, payload_json)
           VALUES (?, ?, ?, ?, ?)`,
          [
            inv.id,
            inv.invoiceNumber,
            inv.createdAtIso,
            inv.totalPaise,
            JSON.stringify(inv),
          ],
        );
      }
    });
  }

  async saveShopProfile(profile: ShopProfile): Promise<void> {
    const db = await this.getDb();
    await db.runAsync(
      'INSERT OR REPLACE INTO kv_store (key, value_json) VALUES (?, ?)',
      ['shop_profile', JSON.stringify(profile)],
    );
  }

  async saveSettings(settings: AppSettings): Promise<void> {
    const db = await this.getDb();
    await db.runAsync(
      'INSERT OR REPLACE INTO kv_store (key, value_json) VALUES (?, ?)',
      ['app_settings', JSON.stringify(settings)],
    );
  }

  async resetDemoData(): Promise<AppSnapshotData> {
    const db = await this.getDb();
    await db.runAsync('DELETE FROM kv_store WHERE key = ?', ['seeded_v1']);
    return this.seedInitialData(db);
  }
}
