import React, { useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CompactModalSheet } from '../components/CompactModalSheet';
import { PaperWidthMm } from '../domain/types';
import { PrintResult, thermalPrinterAdapter } from '../services/printer/PrinterAdapter';
import { usePos } from '../state/PosStore';
import { COLORS, RADII, SPACING } from '../theme/tokens';

interface SettingsScreenProps {
  onBack: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({ onBack }) => {
  const insets = useSafeAreaInsets();
  const {
    shopProfile,
    settings,
    updateShopProfile,
    updateSettings,
    resetDemoFixtures,
  } = usePos();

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
    setSavedBanner('Restored reference demo data (3 products + Mani Stores)');
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backHit}>
          <Ionicons name="chevron-back" size={22} color={COLORS.textPrimary} />
          <Text style={styles.title}>Settings</Text>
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
                    style={[styles.chipText, active && styles.chipTextActive]}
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

          <TouchableOpacity style={styles.secondaryBtn} onPress={() => void handleTestPrint()}>
            <Ionicons name="print-outline" size={16} color={COLORS.primaryBlue} />
            <Text style={styles.secondaryBtnText}>Run test print preview</Text>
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

          <TouchableOpacity style={styles.primaryBtn} onPress={handleSaveProfile}>
            <Text style={styles.primaryBtnText}>Save shop profile</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.resetBtn} onPress={() => void handleResetDemo()}>
          <Ionicons name="refresh-outline" size={16} color={COLORS.dangerText} />
          <Text style={styles.resetBtnText}>Reset demo catalogue & settings</Text>
        </TouchableOpacity>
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
    fontSize: 11.5,
    color: COLORS.textSecondary,
    lineHeight: 16,
    marginBottom: 10,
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
    fontFamily: Platform.select({ ios: 'Courier', android: 'monospace', default: 'monospace' }),
    fontSize: 11.5,
    lineHeight: 16,
    color: '#111111',
  },
});
