import React, { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CompactModalSheet } from '../components/CompactModalSheet';
import { PaperWidthMm } from '../domain/types';
import { PrintResult, thermalPrinterAdapter } from '../services/printer/PrinterAdapter';
import { GOOGLE_SHEETS_APPS_SCRIPT } from '../services/sync/appsScriptTemplate';
import { usePos } from '../state/PosStore';
import { COLORS, RADII, SPACING } from '../theme/tokens';

interface SettingsScreenProps {
  onBack: () => void;
  initialTab?: 'general' | 'sheet';
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  onBack,
  initialTab = 'general',
}) => {
  const insets = useSafeAreaInsets();
  const {
    products,
    customers,
    invoices,
    shopProfile,
    settings,
    isSyncingSheet,
    sheetStatusNote,
    updateShopProfile,
    updateSettings,
    resetDemoFixtures,
    testSheetConnection,
    pullFromSheet,
    pushAllToSheet,
  } = usePos();

  const [tab, setTab] = useState<'general' | 'sheet'>(initialTab);

  // Shop profile state
  const [shopName, setShopName] = useState(shopProfile.shopName);
  const [addressLine, setAddressLine] = useState(shopProfile.addressLine);
  const [phone, setPhone] = useState(shopProfile.phone);
  const [gstin, setGstin] = useState(shopProfile.gstin);
  const [prefix, setPrefix] = useState(shopProfile.invoicePrefix);
  const [nextSeq, setNextSeq] = useState(String(shopProfile.nextInvoiceSequence));
  const [operatorName, setOperatorName] = useState(shopProfile.operatorName);
  const [upiId, setUpiId] = useState(shopProfile.upiId);
  const [upiPayeeName, setUpiPayeeName] = useState(shopProfile.upiPayeeName);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  // Google Sheet state
  const [sheetUrl, setSheetUrl] = useState(settings.googleSheetWebAppUrl);
  const [scriptCopied, setScriptCopied] = useState(false);
  const [scriptVisible, setScriptVisible] = useState(false);

  const [testPrintModal, setTestPrintModal] = useState(false);
  const [testResult, setTestResult] = useState<PrintResult | null>(null);

  const handleSaveProfile = () => {
    const seq = Math.max(1, parseInt(nextSeq || '1', 10) || 1);
    updateShopProfile({
      shopName: shopName.trim() || 'Retail Store',
      addressLine: addressLine.trim(),
      phone: phone.trim(),
      gstin: gstin.trim().toUpperCase(),
      invoicePrefix: (prefix.trim() || 'KHZ').toUpperCase(),
      nextInvoiceSequence: seq,
      operatorName: operatorName.trim() || 'Owner',
      upiId: upiId.trim(),
      upiPayeeName: upiPayeeName.trim() || shopName.trim(),
      isDemoProfile: false,
    });
    setSavedBanner('Shop profile saved');
  };

  const handleTestPrint = async () => {
    const res = await thermalPrinterAdapter.printTestPage(
      shopProfile.shopName,
      settings,
    );
    setTestResult(res);
    setTestPrintModal(true);
  };

  const handleResetDemo = async () => {
    await resetDemoFixtures();
    setSheetUrl('');
    setSavedBanner('Restored reference demo data (3 products + Mani Stores)');
  };

  const handleCopyScript = async () => {
    try {
      await Clipboard.setStringAsync(GOOGLE_SHEETS_APPS_SCRIPT);
      setScriptCopied(true);
      setSavedBanner('Copied Apps Script! Paste it into Google Sheet → Extensions → Apps Script.');
      setTimeout(() => setScriptCopied(false), 3000);
    } catch {
      setSavedBanner('Expand the script box below to select & copy manually.');
      setScriptVisible(true);
    }
  };

  const handlePasteUrl = async () => {
    try {
      const text = await Clipboard.getStringAsync();
      if (text?.trim()) {
        setSheetUrl(text.trim());
      }
    } catch {
      // Ignore clipboard read denial
    }
  };

  const handleConnect = async () => {
    const clean = sheetUrl.trim();
    updateSettings({ ...settings, googleSheetWebAppUrl: clean });
    const res = await testSheetConnection(clean);
    setSavedBanner(res.message);
  };

  const handlePull = async () => {
    const clean = sheetUrl.trim();
    const res = await pullFromSheet(clean);
    setSavedBanner(res.message);
  };

  const handlePushAll = async () => {
    const clean = sheetUrl.trim();
    const res = await pushAllToSheet(clean);
    setSavedBanner(res.message);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backHit}>
          <Ionicons name="chevron-back" size={22} color={COLORS.textPrimary} />
          <Text style={styles.title}>Settings</Text>
        </TouchableOpacity>
      </View>

      {/* General | Sheet Segmented Tabs */}
      <View style={styles.segmentTrack}>
        <TouchableOpacity
          style={[styles.segmentBtn, tab === 'general' && styles.segmentActive]}
          onPress={() => setTab('general')}
        >
          <Text
            style={[
              styles.segmentText,
              tab === 'general' && styles.segmentTextActive,
            ]}
          >
            Shop & Printer
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.segmentBtn, tab === 'sheet' && styles.segmentActive]}
          onPress={() => setTab('sheet')}
        >
          <Text
            style={[
              styles.segmentText,
              tab === 'sheet' && styles.segmentTextActive,
            ]}
          >
            Sheet (Sync)
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {savedBanner ? (
          <View style={styles.banner}>
            <Text style={styles.bannerText}>{savedBanner}</Text>
          </View>
        ) : null}

        {tab === 'sheet' ? (
          <View>
            {/* Step 1: Copy-Paste Ready Apps Script */}
            <Text style={styles.sectionLabel}>1. APPS SCRIPT BACKEND CODE</Text>
            <View style={styles.card}>
              <Text style={styles.helperText}>
                1. Open a Google Sheet → Extensions → Apps Script{'\n'}
                2. Delete existing code, paste this script &amp; Save{'\n'}
                3. Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone){'\n'}
                4. Copy the Web App URL and paste it below
              </Text>

              <View style={styles.scriptBtnsRow}>
                <TouchableOpacity
                  style={[styles.primaryBtn, { flex: 1, marginTop: 0 }]}
                  onPress={() => void handleCopyScript()}
                >
                  <View style={styles.btnInner}>
                    <Ionicons
                      name={scriptCopied ? 'checkmark-circle' : 'copy-outline'}
                      size={16}
                      color={COLORS.white}
                    />
                    <Text style={styles.primaryBtnText}>
                      {scriptCopied ? 'Copied Apps Script' : 'Copy Apps Script'}
                    </Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.viewCodeBtn}
                  onPress={() => setScriptVisible((v) => !v)}
                >
                  <Text style={styles.viewCodeText}>
                    {scriptVisible ? 'Hide' : 'View'}
                  </Text>
                </TouchableOpacity>
              </View>

              {scriptVisible ? (
                <ScrollView
                  style={styles.codeBox}
                  nestedScrollEnabled
                  horizontal={false}
                >
                  <Text selectable style={styles.codeMono}>
                    {GOOGLE_SHEETS_APPS_SCRIPT}
                  </Text>
                </ScrollView>
              ) : null}
            </View>

            {/* Step 2: Connect Web App URL */}
            <Text style={styles.sectionLabel}>2. CONNECT GOOGLE SHEET URL</Text>
            <View style={styles.card}>
              <View style={styles.urlHeaderRow}>
                <Text style={styles.fieldLabel}>Web App URL (/exec)</Text>
                <TouchableOpacity onPress={() => void handlePasteUrl()}>
                  <Text style={styles.pasteLink}>Paste URL</Text>
                </TouchableOpacity>
              </View>
              <TextInput
                value={sheetUrl}
                onChangeText={setSheetUrl}
                placeholder="https://script.google.com/macros/s/.../exec"
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
              />

              {settings.googleSheetTitle || sheetStatusNote ? (
                <View style={styles.sheetStatusBox}>
                  <Ionicons
                    name={
                      settings.googleSheetWebAppUrl
                        ? 'cloud-done-outline'
                        : 'cloud-offline-outline'
                    }
                    size={16}
                    color={COLORS.primaryBlue}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.sheetStatusTitle}>
                      {settings.googleSheetTitle || 'Sheet status'}
                    </Text>
                    <Text style={styles.sheetStatusSub}>
                      {sheetStatusNote ||
                        (settings.lastSheetSyncedAt
                          ? `Last synced ${new Date(
                              settings.lastSheetSyncedAt,
                            ).toLocaleString('en-IN')}`
                          : 'Connected')}
                    </Text>
                  </View>
                </View>
              ) : null}

              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => void handleConnect()}
                disabled={isSyncingSheet}
              >
                {isSyncingSheet ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <Text style={styles.primaryBtnText}>Test &amp; Connect</Text>
                )}
              </TouchableOpacity>

              <View style={styles.syncActionsRow}>
                <TouchableOpacity
                  style={styles.syncActionBtn}
                  onPress={() => void handlePull()}
                  disabled={isSyncingSheet}
                >
                  <Ionicons
                    name="cloud-download-outline"
                    size={16}
                    color={COLORS.primaryBlue}
                  />
                  <Text style={styles.syncActionText}>Pull from Sheet</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.syncActionBtn}
                  onPress={() => void handlePushAll()}
                  disabled={isSyncingSheet}
                >
                  <Ionicons
                    name="cloud-upload-outline"
                    size={16}
                    color={COLORS.primaryBlue}
                  />
                  <Text style={styles.syncActionText}>Sync All to Sheet</Text>
                </TouchableOpacity>
              </View>

              <View style={[styles.switchRow, { marginTop: 8 }]}>
                <View style={{ flex: 1, paddingRight: 10 }}>
                  <Text style={styles.switchLabel}>Auto-sync with Sheet</Text>
                  <Text style={styles.switchSub}>
                    Updates Products, Stock, Customers &amp; Invoices automatically
                  </Text>
                </View>
                <Switch
                  value={settings.googleSheetAutoSync}
                  onValueChange={(v) =>
                    updateSettings({ ...settings, googleSheetAutoSync: v })
                  }
                  trackColor={{ true: COLORS.primaryBlue }}
                />
              </View>

              <Text style={styles.localCountsNote}>
                Local device data: {products.length} products · {customers.length}{' '}
                customers · {invoices.length} invoices
              </Text>
            </View>
          </View>
        ) : (
          <View>
            {/* Thermal Printer Adapter */}
            <Text style={styles.sectionLabel}>THERMAL PRINTER</Text>
            <View style={styles.card}>
              <Text style={styles.fieldLabel}>Paper width</Text>
              <View style={styles.chipRow}>
                {([58, 80] as PaperWidthMm[]).map((mm) => {
                  const active = settings.paperWidthMm === mm;
                  return (
                    <TouchableOpacity
                      key={mm}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() =>
                        updateSettings({ ...settings, paperWidthMm: mm })
                      }
                    >
                      <Text
                        style={[styles.chipText, active && styles.chipTextActive]}
                      >
                        {mm}mm ({mm === 58 ? '32 cols' : '48 cols'})
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>Printer adapter mode</Text>
              <View style={styles.chipRow}>
                {(
                  [
                    { key: 'preview_only', label: 'Print Preview' },
                    { key: 'bluetooth_escpos', label: 'Bluetooth ESC/POS' },
                    { key: 'tcp_escpos', label: 'LAN IP:9100' },
                  ] as const
                ).map((opt) => {
                  const active = settings.printerConnectionType === opt.key;
                  return (
                    <TouchableOpacity
                      key={opt.key}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() =>
                        updateSettings({
                          ...settings,
                          printerConnectionType: opt.key,
                        })
                      }
                    >
                      <Text
                        style={[
                          styles.chipText,
                          active && styles.chipTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {settings.printerConnectionType === 'tcp_escpos' ? (
                <View style={styles.twoCol}>
                  <View style={{ flex: 2 }}>
                    <Text style={styles.fieldLabel}>Printer IP</Text>
                    <TextInput
                      value={settings.printerAddress}
                      onChangeText={(v) =>
                        updateSettings({ ...settings, printerAddress: v })
                      }
                      placeholder="192.168.1.100"
                      placeholderTextColor={COLORS.textMuted}
                      style={styles.input}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.fieldLabel}>Port</Text>
                    <TextInput
                      value={String(settings.printerPort)}
                      onChangeText={(v) =>
                        updateSettings({
                          ...settings,
                          printerPort: parseInt(v || '9100', 10) || 9100,
                        })
                      }
                      keyboardType="number-pad"
                      style={styles.input}
                    />
                  </View>
                </View>
              ) : null}

              <Text style={styles.helperText}>
                Physical Bluetooth SPP / raw TCP ESC/POS requires pairing on Android hardware with a custom native build. Preview mode generates verified ESC/POS bytes without hardware.
              </Text>

              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={() => void handleTestPrint()}
              >
                <Ionicons
                  name="print-outline"
                  size={16}
                  color={COLORS.primaryBlue}
                />
                <Text style={styles.secondaryBtnText}>
                  Run test print preview
                </Text>
              </TouchableOpacity>
            </View>

            {/* Scanner Feedback */}
            <Text style={styles.sectionLabel}>SCANNER FEEDBACK</Text>
            <View style={styles.card}>
              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Audible beep on scan</Text>
                <Switch
                  value={settings.scanSoundEnabled}
                  onValueChange={(v) =>
                    updateSettings({ ...settings, scanSoundEnabled: v })
                  }
                  trackColor={{ true: COLORS.primaryBlue }}
                />
              </View>
              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Haptic vibration on scan</Text>
                <Switch
                  value={settings.scanHapticsEnabled}
                  onValueChange={(v) =>
                    updateSettings({ ...settings, scanHapticsEnabled: v })
                  }
                  trackColor={{ true: COLORS.primaryBlue }}
                />
              </View>
            </View>

            {/* Shop Profile & Merchant UPI */}
            <Text style={styles.sectionLabel}>SHOP PROFILE & RECEIPT HEADER</Text>
            <View style={styles.card}>
              <Text style={styles.fieldLabel}>Shop name</Text>
              <TextInput
                value={shopName}
                onChangeText={setShopName}
                style={styles.input}
              />
              <Text style={styles.fieldLabel}>Address</Text>
              <TextInput
                value={addressLine}
                onChangeText={setAddressLine}
                style={styles.input}
              />
              <Text style={styles.fieldLabel}>Phone</Text>
              <TextInput
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                style={styles.input}
              />
              <Text style={styles.fieldLabel}>GSTIN (optional)</Text>
              <TextInput
                value={gstin}
                onChangeText={setGstin}
                autoCapitalize="characters"
                style={styles.input}
              />
              <View style={styles.twoCol}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Invoice prefix</Text>
                  <TextInput
                    value={prefix}
                    onChangeText={setPrefix}
                    autoCapitalize="characters"
                    style={styles.input}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Next bill #</Text>
                  <TextInput
                    value={nextSeq}
                    onChangeText={setNextSeq}
                    keyboardType="number-pad"
                    style={styles.input}
                  />
                </View>
              </View>
              <Text style={styles.fieldLabel}>Operator name</Text>
              <TextInput
                value={operatorName}
                onChangeText={setOperatorName}
                style={styles.input}
              />
              <Text style={styles.fieldLabel}>Merchant UPI ID (optional)</Text>
              <TextInput
                value={upiId}
                onChangeText={setUpiId}
                placeholder="e.g. yourshop@upi (empty = QR omitted)"
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="none"
                style={styles.input}
              />
              <Text style={styles.fieldLabel}>UPI Payee Name</Text>
              <TextInput
                value={upiPayeeName}
                onChangeText={setUpiPayeeName}
                style={styles.input}
              />

              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={handleSaveProfile}
              >
                <Text style={styles.primaryBtnText}>Save shop profile</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.resetBtn}
              onPress={() => void handleResetDemo()}
            >
              <Ionicons
                name="refresh-outline"
                size={16}
                color={COLORS.dangerText}
              />
              <Text style={styles.resetBtnText}>
                Reset demo catalogue & settings
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      <CompactModalSheet
        visible={testPrintModal}
        title="Thermal Alignment Test"
        subtitle={testResult?.message}
        onClose={() => setTestPrintModal(false)}
      >
        {testResult ? (
          <View style={styles.previewPaper}>
            <Text style={styles.mono}>{testResult.document.plainText}</Text>
          </View>
        ) : null}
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
    height: 50,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  backHit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  segmentTrack: {
    flexDirection: 'row',
    backgroundColor: COLORS.lavenderSoft,
    marginHorizontal: SPACING.lg,
    marginBottom: 10,
    borderRadius: 12,
    padding: 3,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 9,
  },
  segmentActive: {
    backgroundColor: COLORS.white,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  segmentTextActive: {
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: 30,
  },
  banner: {
    backgroundColor: COLORS.lavenderAccent,
    borderRadius: RADII.sm,
    padding: 10,
    marginBottom: 12,
  },
  bannerText: {
    color: COLORS.primaryBlue,
    fontSize: 12.5,
    fontWeight: '600',
    lineHeight: 17,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
    letterSpacing: 0.6,
    marginBottom: 6,
    marginTop: 6,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADII.md,
    padding: 14,
    marginBottom: 14,
  },
  fieldLabel: {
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
    flexWrap: 'wrap',
    marginBottom: 12,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surfaceSubtle,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  chipActive: {
    backgroundColor: COLORS.primaryBlue,
    borderColor: COLORS.primaryBlue,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  chipTextActive: {
    color: COLORS.white,
  },
  helperText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 18,
    marginBottom: 12,
  },
  scriptBtnsRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  btnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  viewCodeBtn: {
    backgroundColor: COLORS.lavenderAccent,
    borderRadius: RADII.pill,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  viewCodeText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.primaryBlue,
  },
  codeBox: {
    marginTop: 12,
    maxHeight: 220,
    backgroundColor: '#151722',
    borderRadius: RADII.sm,
    padding: 12,
  },
  codeMono: {
    fontFamily: Platform.select({
      ios: 'Courier',
      android: 'monospace',
      default: 'monospace',
    }),
    fontSize: 11,
    lineHeight: 16,
    color: '#E5E7F5',
  },
  urlHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pasteLink: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.primaryBlue,
    marginBottom: 5,
  },
  sheetStatusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.lavenderSoft,
    borderRadius: RADII.sm,
    padding: 10,
    marginBottom: 10,
  },
  sheetStatusTitle: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  sheetStatusSub: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  syncActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  syncActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.lavenderAccent,
    borderRadius: RADII.pill,
    paddingVertical: 10,
  },
  syncActionText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.primaryBlue,
  },
  localCountsNote: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    marginTop: 8,
    textAlign: 'center',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.lavenderAccent,
    paddingVertical: 10,
    borderRadius: RADII.pill,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.primaryBlue,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  switchLabel: {
    fontSize: 13.5,
    fontWeight: '500',
    color: COLORS.textPrimary,
  },
  switchSub: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  primaryBtn: {
    backgroundColor: COLORS.primaryBlue,
    borderRadius: RADII.pill,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '600',
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.dangerSoft,
    paddingVertical: 12,
    borderRadius: RADII.pill,
  },
  resetBtnText: {
    color: COLORS.dangerText,
    fontSize: 13.5,
    fontWeight: '600',
  },
  previewPaper: {
    backgroundColor: '#FAFAFA',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    padding: 12,
  },
  mono: {
    fontFamily: Platform.select({
      ios: 'Courier',
      android: 'monospace',
      default: 'monospace',
    }),
    fontSize: 11.5,
    lineHeight: 16,
    color: '#111111',
  },
});
