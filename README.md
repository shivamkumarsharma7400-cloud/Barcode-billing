# KoshBill — Retail Billing App & Matching Website

Production-oriented, Android-first retail POS application (`mobile/`) and matching landing website (`website/`) modeled closely after the reference retail billing workflow.

## Workspace Structure

- `mobile/` — React Native + Expo (TypeScript) Android-first POS application
  - `src/config/brand.ts` — Configurable original app name (`KoshBill`), invoice prefix (`KHZ`), and payment chip labels
  - `src/theme/tokens.ts` — Centralized visual design tokens (colors, typography, radii, spacing)
  - `src/domain/` — Platform-independent integer-paise billing math, grouped CGST/SGST calculation, Indian currency words, and 58mm/80mm thermal receipt & ESC/POS generator
  - `src/data/demoCatalogue.ts` — Clearly labelled reference demo fixtures (`Mani Stores`, `Dabur Honey` ₹50.00, `Dukes Waffy Choco Wafer Roll` ₹100.00, `Nescafe Sunrise Coffeepowder` ₹80.00, synthetic test codes `TEST-1001`..`TEST-1003`)
  - `src/services/storage/` — Native `expo-sqlite` persistence (`index.ts`) on Android/iOS and `localStorage` persistence (`index.web.ts`) on Web
  - `src/services/printer/PrinterAdapter.ts` — Replaceable thermal printer adapter (Preview mode, Bluetooth ESC/POS bridge, LAN TCP/9100 adapter contract)
  - `src/services/share/ReceiptShareService.ts` — HTML-to-PDF native share sheet (`expo-print` + `expo-sharing`) and Web Share / download fallback
  - `src/screens/` — `ScannerScreen`, `CartScreen`, `InvoiceDetailScreen`, `HomeScreen`, `CatalogueScreen`, `BillsScreen`, `SettingsScreen`
  - `tests/billing.test.ts` — Unit tests for integer-paise math, inclusive/exclusive tax breakdown, and 58mm/80mm receipt formatting
- `website/` — Matching Vite + React + TypeScript desktop and mobile landing page using captured screenshots from the implemented mobile app (`public/screenshots/`)

---

## Setup & Run Instructions

### 1. Mobile App (`mobile/`)

Prerequisites: Node.js 20+, npm, and for native Android builds: Android Studio / Android SDK + JDK 17.

```bash
cd mobile
npm install
```

Run TypeScript check & domain unit tests:

```bash
npx tsc --noEmit
npx tsc --ignoreConfig --outDir .test-dist --module commonjs --moduleResolution node --esModuleInterop --target es2022 --skipLibCheck tests/billing.test.ts
node --test .test-dist/tests/billing.test.js
```

Run on Android (custom dev build required for full native camera + SQLite + Bluetooth/TCP extensions):

```bash
npx expo run:android
```

Or run in Expo Go / Web preview:

```bash
npx expo start
# or
npx expo start --web
```

### 2. Matching Website (`website/`)

```bash
cd website
npm install
npm run dev      # local development server
npm run build    # production build (dist/)
```

---

## Reference Fidelity, Inferences, and Supporting Additions

### Observed Reference Screens Reproduced
1. **Scanner Screen (`src/screens/ScannerScreen.tsx`)**: Upper ~62% live rear camera preview (`CameraView`), top-left `< Scan`, four circular translucent controls (`Scanner`, `Type code`, `Torch`, `Zoom`), clean white bottom panel transitioning to `Added to cart` + latest product card with stepper + anchored royal-blue `View cart` bar with overlapping icon badges and contrasting white amount pill.
2. **Cart Screen (`src/screens/CartScreen.tsx`)**: Compact `< Cart` header with item-count badge, `Estimate` pill, clear cart action, `Retail | Invoice` selector, vertical product rows with pale lavender icon markers and `- qty +` / delete controls, `Add customer (Optional)`, `Subtotal`, grouped GST lines (`5% included`, `18% included`), `Add charge`, `Add discount`, emphasized `Total`, `Payment method` chips (`Cash`, `Card`, `QR / UPI`), and fixed bottom `Hold` + `Charge` actions.
3. **Invoice Detail Screen (`src/screens/InvoiceDetailScreen.tsx`)**: `< KHZ-0003` header, centered hero total (`₹230.00`), timestamp, payment-method and item-count chips, letter-badged product rows with metadata (`HSN/SAC`, pack size), `Subtotal` + grouped `CGST`/`SGST` breakdown, expandable `More actions`, `HISTORY` card, and fixed bottom `Share receipt` + `Print` bar.
4. **Thermal Receipt (`src/domain/receiptFormatter.ts`)**: Narrow monochrome 58mm (32-col) / 80mm (48-col) layout with centered shop header, `TAX INVOICE`, bill number/date/time, wrapped product names, HSN/SAC, `Items - Qty`, `Subtotal`, grouped `CGST`/`SGST (included)`, `TOTAL`, amount in words, `Paid by`, conditional merchant UPI QR, and thank-you footer.
5. **Website Hero (`website/src/App.tsx`)**: Spacious off-white canvas, top brand mark + nav (`Live demo`, `Features`, `Shops`, `Pricing`, `FAQ`) + black `Get the app` pill, social-proof pill, two-line headline with blue-to-purple-to-coral gradient on the second line, store badges, circular badge, three overlapping phone mockups populated with screenshots of the implemented app, and floating summary cards.

### Explicitly Documented Visual Inferences & Assumptions
- **`Scanner` circular button**: The reference shows a scan-reticle icon labeled `Scanner`; assumed to toggle continuous barcode scanning pause/resume without closing the camera.
- **Third payment chip (`QR / UPI`)**: In the video, the text after `QR` is occluded by the user's thumb; labelled `QR / UPI` clearly and records payment method locally without claiming automated bank verification.
- **`Add discount` chip**: Positioned beside `Add charge` in the cart summary; documented alongside `Add charge` and `Estimate` (preview-only non-binding quote).
- **`Retail | Invoice` selector**: Visual position and segmented styling match the video; switches cart mode metadata on the invoice without inventing unverified wholesale/B2B workflows.
- **Website circular seal**: Copy around the circular seal in the monitor frame is partially illegible; uses configurable truthful text (`OFFLINE FIRST • 58MM & 80MM • GST BILLING`, `OFFLINE POS`) in `website/src/config.ts`.
- **Lower website sections**: Only the hero is visible in the video; lower sections (`Live demo`, `Features`, `Shops`, `Pricing`, `FAQ`) are explicitly labelled as original extensions.

### Supporting Screens Added Beyond the Video
- `HomeScreen.tsx` — Entry point into scanning, real-time today/GST summaries computed from saved invoices, and recent invoices.
- `CatalogueScreen.tsx` — Persistent product CRUD and barcode-to-product mapping (synthetic demo codes `TEST-1001..1003` are used instead of fabricated manufacturer EAN-13 codes).
- `BillsScreen.tsx` — Saved invoice history and held cart management (`Hold` / `Resume`).
- `SettingsScreen.tsx` — Shop profile, merchant UPI ID configuration (payment QR is omitted unless a valid merchant VPA is set), 58mm/80mm thermal paper width, printer adapter settings, scan feedback toggles, and demo reset.

---

## Verification Status & Hardware Testing Remaining

- **Verified in this environment**:
  - `mobile/`: TypeScript (`npx tsc --noEmit` exit 0), 4/4 domain & thermal receipt unit tests passing, production Metro Web export (`npx expo export --platform web`), and automated headless Chrome verification across the full flow (scan 3 demo items -> `₹230.00` -> quantity `+`/`-` -> `Hold` & `Resume` -> `Charge` -> `KHZ-0003` Invoice Detail -> 58mm receipt preview -> reload persistence) with zero console/page errors.
  - `website/`: Production build (`tsc -b && vite build`) and headless Chrome checks on desktop (`1440x900`) and mobile (`390x844`) with zero console errors and zero horizontal overflow.
- **Requires physical Android device & printer hardware testing (not present in this environment)**:
  - Live rear-camera barcode decoding (`expo-camera`), hardware torch/flashlight toggle, and optical camera zoom on Android.
  - Native `expo-sqlite` storage and Android system share sheet (`expo-print` + `expo-sharing`).
  - Physical ESC/POS thermal receipt printing over Bluetooth Classic SPP / BLE or LAN TCP-9100 on target hardware (e.g., 58mm/80mm ESC/POS printers). Physical printing is currently marked **unverified** and runs in Print Preview mode until bound to a native transport module on a custom Android build.
