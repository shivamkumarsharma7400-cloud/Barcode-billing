import React, { useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Invoice } from './src/domain/types';
import { BillsScreen } from './src/screens/BillsScreen';
import { CartScreen } from './src/screens/CartScreen';
import { CatalogueScreen } from './src/screens/CatalogueScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { InvoiceDetailScreen } from './src/screens/InvoiceDetailScreen';
import { ScannerScreen } from './src/screens/ScannerScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { PosProvider, usePos } from './src/state/PosStore';
import { COLORS } from './src/theme/tokens';

type TabRoute = 'home' | 'products' | 'bills';
type StackRoute =
  | { name: 'tabs'; tab: TabRoute }
  | { name: 'scanner' }
  | { name: 'cart' }
  | { name: 'invoice'; invoiceId: string }
  | { name: 'settings'; tab?: 'general' | 'sheet' };

const AppShell: React.FC = () => {
  const insets = useSafeAreaInsets();
  const { isHydrated, invoices, cartTotals } = usePos();

  const [route, setRoute] = useState<StackRoute>({ name: 'tabs', tab: 'home' });
  const [openAddProduct, setOpenAddProduct] = useState(false);
  const [billsInitialTab, setBillsInitialTab] = useState<
    'invoices' | 'held' | 'customers'
  >('invoices');

  if (!isHydrated) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator size="small" color={COLORS.primaryBlue} />
      </View>
    );
  }

  const renderScreen = () => {
    switch (route.name) {
      case 'scanner':
        return (
          <ScannerScreen
            onBack={() => setRoute({ name: 'tabs', tab: 'home' })}
            onOpenCart={() => setRoute({ name: 'cart' })}
          />
        );
      case 'cart':
        return (
          <CartScreen
            onBack={() => setRoute({ name: 'scanner' })}
            onScanMore={() => setRoute({ name: 'scanner' })}
            onSaleCharged={(inv: Invoice) =>
              setRoute({ name: 'invoice', invoiceId: inv.id })
            }
            onHeldSuccess={() => {
              setBillsInitialTab('held');
              setRoute({ name: 'tabs', tab: 'bills' });
            }}
          />
        );
      case 'invoice': {
        const inv = invoices.find((i) => i.id === route.invoiceId);
        if (!inv) {
          return (
            <HomeScreen
              onOpenScan={() => setRoute({ name: 'scanner' })}
              onOpenCart={() => setRoute({ name: 'cart' })}
              onOpenCatalogue={(add) => {
                setOpenAddProduct(Boolean(add));
                setRoute({ name: 'tabs', tab: 'products' });
              }}
              onOpenBills={(t) => {
                setBillsInitialTab(t ?? 'invoices');
                setRoute({ name: 'tabs', tab: 'bills' });
              }}
              onOpenSettings={() => setRoute({ name: 'settings' })}
              onOpenInvoice={(next) =>
                setRoute({ name: 'invoice', invoiceId: next.id })
              }
            />
          );
        }
        return (
          <InvoiceDetailScreen
            invoice={inv}
            onBack={() => setRoute({ name: 'tabs', tab: 'home' })}
            onOpenPrinterSettings={() => setRoute({ name: 'settings' })}
          />
        );
      }
      case 'settings':
        return (
          <SettingsScreen
            initialTab={route.tab ?? 'general'}
            onBack={() => setRoute({ name: 'tabs', tab: 'home' })}
          />
        );
      case 'tabs':
        return (
          <View style={styles.tabHost}>
            <View style={styles.tabContent}>
              {route.tab === 'home' ? (
                <HomeScreen
                  onOpenScan={() => setRoute({ name: 'scanner' })}
                  onOpenCart={() => setRoute({ name: 'cart' })}
                  onOpenCatalogue={(add) => {
                    setOpenAddProduct(Boolean(add));
                    setRoute({ name: 'tabs', tab: 'products' });
                  }}
                  onOpenBills={(t) => {
                    setBillsInitialTab(t ?? 'invoices');
                    setRoute({ name: 'tabs', tab: 'bills' });
                  }}
                  onOpenSettings={(settingsTab) =>
                    setRoute({ name: 'settings', tab: settingsTab })
                  }
                  onOpenInvoice={(inv) =>
                    setRoute({ name: 'invoice', invoiceId: inv.id })
                  }
                />
              ) : route.tab === 'products' ? (
                <CatalogueScreen
                  openAddInitially={openAddProduct}
                  onConsumeOpenAdd={() => setOpenAddProduct(false)}
                  onAddedToCart={() => setRoute({ name: 'cart' })}
                />
              ) : (
                <BillsScreen
                  initialTab={billsInitialTab}
                  onOpenInvoice={(inv) =>
                    setRoute({ name: 'invoice', invoiceId: inv.id })
                  }
                  onResumedHeldCart={() => setRoute({ name: 'cart' })}
                />
              )}
            </View>

            {/* Compact bottom navigation bar */}
            <View
              style={[
                styles.bottomNav,
                { paddingBottom: Math.max(insets.bottom, 8) },
              ]}
            >
              <TouchableOpacity
                style={styles.navItem}
                onPress={() => setRoute({ name: 'tabs', tab: 'home' })}
              >
                <Ionicons
                  name={route.tab === 'home' ? 'home' : 'home-outline'}
                  size={20}
                  color={
                    route.tab === 'home'
                      ? COLORS.primaryBlue
                      : COLORS.textSecondary
                  }
                />
                <Text
                  style={[
                    styles.navLabel,
                    route.tab === 'home' && styles.navLabelActive,
                  ]}
                >
                  Home
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.navItem}
                onPress={() => setRoute({ name: 'tabs', tab: 'products' })}
              >
                <Ionicons
                  name={route.tab === 'products' ? 'cube' : 'cube-outline'}
                  size={20}
                  color={
                    route.tab === 'products'
                      ? COLORS.primaryBlue
                      : COLORS.textSecondary
                  }
                />
                <Text
                  style={[
                    styles.navLabel,
                    route.tab === 'products' && styles.navLabelActive,
                  ]}
                >
                  Products
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.navItem}
                onPress={() => setRoute({ name: 'scanner' })}
              >
                <View style={styles.scanNavFab}>
                  <Ionicons name="scan-outline" size={20} color={COLORS.white} />
                </View>
                <Text style={styles.navLabel}>Scan</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.navItem}
                onPress={() => {
                  setBillsInitialTab('invoices');
                  setRoute({ name: 'tabs', tab: 'bills' });
                }}
              >
                <Ionicons
                  name={route.tab === 'bills' ? 'receipt' : 'receipt-outline'}
                  size={20}
                  color={
                    route.tab === 'bills'
                      ? COLORS.primaryBlue
                      : COLORS.textSecondary
                  }
                />
                <Text
                  style={[
                    styles.navLabel,
                    route.tab === 'bills' && styles.navLabelActive,
                  ]}
                >
                  Bills
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.navItem}
                onPress={() => setRoute({ name: 'cart' })}
              >
                <View style={{ position: 'relative' }}>
                  <Ionicons
                    name="cart-outline"
                    size={20}
                    color={COLORS.textSecondary}
                  />
                  {cartTotals.totalQty > 0 ? (
                    <View style={styles.cartBadge}>
                      <Text style={styles.cartBadgeText}>
                        {cartTotals.totalQty}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.navLabel}>Cart</Text>
              </TouchableOpacity>
            </View>
          </View>
        );
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar style={route.name === 'scanner' ? 'light' : 'dark'} />
      {renderScreen()}
    </View>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <PosProvider>
        <AppShell />
      </PosProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  splash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
  },
  tabHost: {
    flex: 1,
  },
  tabContent: {
    flex: 1,
  },
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
    paddingTop: 8,
    alignItems: 'flex-end',
  },
  navItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  navLabel: {
    fontSize: 10.5,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  navLabelActive: {
    color: COLORS.primaryBlue,
    fontWeight: '600',
  },
  scanNavFab: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.primaryBlue,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -6,
  },
  cartBadge: {
    position: 'absolute',
    top: -4,
    right: -8,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: COLORS.primaryBlue,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  cartBadgeText: {
    color: COLORS.white,
    fontSize: 9.5,
    fontWeight: '700',
  },
});
