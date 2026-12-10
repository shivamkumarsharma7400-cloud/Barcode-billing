import { useState } from 'react';
import {
  ArrowRight,
  Barcode,
  ChevronDown,
  Menu,
  Printer,
  Receipt,
  ShieldCheck,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { BlurText } from './components/BlurText';
import { SITE_BRAND } from './config';

type DemoStepKey = 'scanner' | 'cart' | 'invoice' | 'home';

const DEMO_STEPS: {
  key: DemoStepKey;
  num: string;
  title: string;
  copy: string;
  image: string;
}[] = [
  {
    key: 'scanner',
    num: '01',
    title: 'Scan & beep in milliseconds',
    copy: 'Camera barcode scan with instant audio beep, torch, and zoom.',
    image: '/screenshots/scanner.png',
  },
  {
    key: 'cart',
    num: '02',
    title: 'Edit cart & GST effortlessly',
    copy: 'Adjust qty, apply charges or discounts, and pick Cash, Card, or UPI.',
    image: '/screenshots/cart.png',
  },
  {
    key: 'invoice',
    num: '03',
    title: 'Share or print 58mm / 80mm bills',
    copy: 'Instant GST breakdown, PDF share sheet, and ESC/POS thermal receipt.',
    image: '/screenshots/invoice.png',
  },
  {
    key: 'home',
    num: '04',
    title: 'Live daily totals, offline',
    copy: 'Sales, monthly GST, stock, and held bills saved directly on-device.',
    image: '/screenshots/home.png',
  },
];

const FAQS = [
  {
    q: 'Does it work without internet?',
    a: 'Yes. Barcode lookup, cart billing, stock updates, and invoice history run locally on your Android device via SQLite.',
  },
  {
    q: 'How does the scanner beep & UPI QR work?',
    a: 'Each successful barcode fetch plays the built-in scanner beep sound. Payment QR codes appear on receipts only after you add your UPI ID in Shop Profile.',
  },
  {
    q: 'Which thermal printers are supported?',
    a: 'Supports 58mm (32-col) and 80mm (48-col) ESC/POS receipts behind a replaceable printer adapter, plus instant print preview.',
  },
];

export function App() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeDemo, setActiveDemo] = useState<DemoStepKey>('scanner');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [getAppModal, setGetAppModal] = useState<'android' | 'ios' | null>(null);

  const currentDemo =
    DEMO_STEPS.find((s) => s.key === activeDemo) ?? DEMO_STEPS[0];

  return (
    <div className="site-page">
      {/* Header */}
      <header className="nav-header">
        <a href="#top" className="brand-link">
          <img src="/logo.png" alt="KartPOS logo" className="brand-mark-img" />
          <span>{SITE_BRAND.appName}</span>
        </a>

        <nav className="nav-links" aria-label="Primary">
          <a href="#live-demo">Live demo</a>
          <a href="#features">Features</a>
          <a href="#shops">Shops</a>
          <a href="#pricing">Download</a>
          <a href="#faq">FAQ</a>
        </nav>

        <div className="nav-actions">
          <button
            type="button"
            className="btn-black-pill"
            onClick={() => setGetAppModal('android')}
          >
            Get the app
          </button>
          <button
            type="button"
            className="mobile-menu-btn"
            aria-label="Toggle navigation menu"
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </header>

      <div className={`mobile-drawer ${menuOpen ? 'open' : ''}`}>
        <a href="#live-demo" onClick={() => setMenuOpen(false)}>
          Live demo
        </a>
        <a href="#features" onClick={() => setMenuOpen(false)}>
          Features
        </a>
        <a href="#shops" onClick={() => setMenuOpen(false)}>
          Shops
        </a>
        <a href="#pricing" onClick={() => setMenuOpen(false)}>
          Download
        </a>
        <a href="#faq" onClick={() => setMenuOpen(false)}>
          FAQ
        </a>
      </div>

      {/* Hero Section */}
      <main id="top" className="hero-section">
        <div className="hero-top-cluster">
          <div className="social-pill">
            <div className="avatar-stack" aria-hidden="true">
              <span className="avatar-dot" style={{ background: '#2940F5' }}>
                M
              </span>
              <span className="avatar-dot" style={{ background: '#E04646' }}>
                S
              </span>
              <span className="avatar-dot" style={{ background: '#148547' }}>
                R
              </span>
            </div>
            <span className="social-text">{SITE_BRAND.socialProofText}</span>
            <button
              type="button"
              className="social-cta"
              onClick={() => setGetAppModal('android')}
            >
              Get APK <ArrowRight size={12} />
            </button>
          </div>

          <h1 className="hero-title">
            <span className="hero-title-line1">
              <BlurText
                text="Everything your shop needs"
                delayMs={40}
                stepMs={22}
                durationMs={520}
              />
            </span>
            <span className="hero-title-line2">
              <BlurText
                text="to sell, in one simple app."
                delayMs={480}
                stepMs={24}
                durationMs={540}
                gradientStops={['#2940F5', '#6D3EE8', '#E04646']}
              />
            </span>
          </h1>

          <p className="hero-subtitle">
            <BlurText
              text="Scan barcodes, print 58mm thermal bills, and track GST. Built offline-first for Android counters."
              delayMs={880}
              stepMs={9}
              durationMs={420}
            />
          </p>

          <div className="store-badges">
            <button
              type="button"
              className="store-badge-btn"
              onClick={() => setGetAppModal('android')}
            >
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none">
                <path d="M4 3.5L14.5 12L4 20.5V3.5Z" fill="#34A853" />
                <path d="M14.5 12L18 9.2L6.2 2.4L14.5 12Z" fill="#4285F4" />
                <path d="M14.5 12L6.2 21.6L18 14.8L14.5 12Z" fill="#EA4335" />
                <path
                  d="M18 9.2L20.8 10.8C21.6 11.3 21.6 12.7 20.8 13.2L18 14.8L14.5 12L18 9.2Z"
                  fill="#FBBC05"
                />
              </svg>
              <span>
                <span className="store-badge-sub">Android APK</span>
                <span className="store-badge-main">Google Play</span>
              </span>
            </button>

            <button
              type="button"
              className="store-badge-btn"
              onClick={() => setGetAppModal('ios')}
            >
              <svg width="21" height="21" viewBox="0 0 24 24" fill="#fff">
                <path d="M16.4 12.8c0-2.1 1.7-3.1 1.8-3.2-1-1.4-2.5-1.6-3-1.7-1.3-.1-2.5.8-3.1.8-.6 0-1.6-.8-2.7-.8-1.4 0-2.7.8-3.4 2.1-1.5 2.6-.4 6.4 1 8.4.7 1 1.5 2.1 2.6 2.1 1 0 1.4-.7 2.7-.7 1.3 0 1.6.7 2.7.7 1.1 0 1.8-1 2.5-2 .8-1.1 1.1-2.2 1.1-2.3-.1 0-2.2-.8-2.2-3.2zM14.4 6.5c.6-.7 1-1.7.9-2.7-.9 0-1.9.6-2.5 1.3-.5.6-1 1.6-.9 2.6 1 .1 2-.5 2.5-1.2z" />
              </svg>
              <span>
                <span className="store-badge-sub">Coming soon</span>
                <span className="store-badge-main">App Store</span>
              </span>
            </button>
          </div>

          <div className="promo-seal" aria-label="Offline POS highlight badge">
            <svg className="seal-ring" viewBox="0 0 100 100">
              <defs>
                <path
                  id="sealCirclePath"
                  d="M 50, 50 m -38, 0 a 38,38 0 1,1 76,0 a 38,38 0 1,1 -76,0"
                />
              </defs>
              <text
                fill="#4F5266"
                fontSize="7.4"
                fontWeight="700"
                letterSpacing="1.1"
              >
                <textPath href="#sealCirclePath">
                  {SITE_BRAND.sealRingText}
                </textPath>
              </text>
            </svg>
            <div className="seal-core">
              <span className="seal-core-top">{SITE_BRAND.sealCenterText}</span>
              <span className="seal-core-main">{SITE_BRAND.sealSubText}</span>
            </div>
          </div>
        </div>

        {/* Overlapping 3-Phone Showcase */}
        <div className="showcase-stage">
          <div className="stage-glow" aria-hidden="true" />

          <div className="float-icon-pill float-icon-left" aria-hidden="true">
            <WifiOff size={16} />
          </div>
          <div className="float-icon-pill float-icon-right" aria-hidden="true">
            <Printer size={16} />
          </div>

          <div className="float-card float-left-tx">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div className="tx-badge-icon">
                <Receipt size={15} />
              </div>
              <div>
                <div className="tx-meta">KHZ-0003 · Cash</div>
                <div className="tx-amt">₹230.00</div>
              </div>
            </div>
            <span className="paid-pill">Saved</span>
          </div>

          <div className="float-card float-right-chart">
            <div className="chart-eyebrow">A clearer picture of your day</div>
            <div className="chart-title">Every sale counts.</div>
            <div className="mini-bars" aria-hidden="true">
              <div className="mini-bar" style={{ height: '32%' }} />
              <div className="mini-bar" style={{ height: '48%' }} />
              <div className="mini-bar" style={{ height: '40%' }} />
              <div className="mini-bar" style={{ height: '65%' }} />
              <div className="mini-bar" style={{ height: '55%' }} />
              <div className="mini-bar" style={{ height: '78%' }} />
              <div className="mini-bar active" style={{ height: '100%' }} />
            </div>
          </div>

          <div className="float-card float-right-orders">
            <div className="mini-items-group" aria-hidden="true">
              <span className="mini-item-dot">D</span>
              <span className="mini-item-dot">W</span>
              <span className="mini-item-dot">N</span>
            </div>
            <div>
              <div className="tx-meta">Today · 3 items</div>
              <div className="tx-amt">₹230.00</div>
            </div>
          </div>

          <div className="phones-cluster">
            <div className="phone-frame phone-side-left">
              <div className="phone-notch" />
              <img
                src="/screenshots/products.png"
                alt="Products catalogue and barcode mapping screen"
              />
            </div>

            <div className="phone-frame phone-center">
              <div className="phone-notch" />
              <img
                src="/screenshots/home.png"
                alt="KartPOS Today sales dashboard screen"
              />
            </div>

            <div className="phone-frame phone-side-right">
              <div className="phone-notch" />
              <img
                src="/screenshots/bills.png"
                alt="Saved invoices and held bills screen"
              />
            </div>
          </div>
        </div>
      </main>

      {/* Interactive App Walkthrough */}
      <section id="live-demo" className="clean-section">
        <div className="section-header-center">
          <span className="section-kicker">Live workflow</span>
          <h2 className="section-title">
            <BlurText text="Scan to receipt in seconds" triggerOnView stepMs={20} />
          </h2>
          <p className="section-lead">
            Tap any step to inspect the actual Android POS screens.
          </p>
        </div>

        <div className="demo-grid">
          <div className="demo-steps">
            {DEMO_STEPS.map((step) => (
              <button
                key={step.key}
                type="button"
                className={`demo-step-btn ${
                  activeDemo === step.key ? 'active' : ''
                }`}
                onClick={() => setActiveDemo(step.key)}
              >
                <span className="step-num-badge">{step.num}</span>
                <div>
                  <div className="demo-step-title">{step.title}</div>
                  <div className="demo-step-copy">{step.copy}</div>
                </div>
              </button>
            ))}
          </div>

          <div className="demo-phone-preview">
            <img src={currentDemo.image} alt={currentDemo.title} />
          </div>
        </div>
      </section>

      {/* Core Capabilities */}
      <section id="features" className="clean-section">
        <div className="section-header-center">
          <span className="section-kicker">Core POS</span>
          <h2 className="section-title">
            <BlurText text="Fast counter essentials" triggerOnView stepMs={20} />
          </h2>
        </div>

        <div className="cards-grid">
          <div className="info-card">
            <div className="card-icon-wrap">
              <Barcode size={20} />
            </div>
            <h3>Instant barcode scan</h3>
            <p>
              Rear-camera scan with beep audio, manual code lookup, torch, and
              zoom.
            </p>
          </div>

          <div className="info-card">
            <div className="card-icon-wrap">
              <ShieldCheck size={20} />
            </div>
            <h3>Exact GST math</h3>
            <p>
              Integer-paise totals with tax-inclusive or exclusive CGST &amp;
              SGST breakdown.
            </p>
          </div>

          <div className="info-card">
            <div className="card-icon-wrap">
              <Printer size={20} />
            </div>
            <h3>58mm &amp; 80mm thermal print</h3>
            <p>
              ESC/POS receipt output, PDF sharing, and optional merchant UPI QR.
            </p>
          </div>
        </div>
      </section>

      {/* Store Fit */}
      <section id="shops" className="clean-section">
        <div className="section-header-center">
          <span className="section-kicker">Built for retail</span>
          <h2 className="section-title">
            <BlurText text="Ready for daily rush" triggerOnView stepMs={20} />
          </h2>
        </div>

        <div className="shop-spotlight">
          <div className="shop-illustration-card">
            <img
              src="/home-illustration.jpg"
              alt="Shopper scanning and adding items to cart in KartPOS"
            />
          </div>

          <div className="shop-points-col">
            <div className="info-card">
              <div className="card-icon-wrap">
                <Smartphone size={20} />
              </div>
              <div>
                <h3>Packaged goods</h3>
                <p>
                  Map any product barcode once with HSN/SAC codes and stock count.
                </p>
              </div>
            </div>

            <div className="info-card">
              <div className="card-icon-wrap">
                <Receipt size={20} />
              </div>
              <div>
                <h3>Hold &amp; resume</h3>
                <p>
                  Pause a bill mid-checkout and resume it anytime without losing
                  items.
                </p>
              </div>
            </div>

            <div className="info-card">
              <div className="card-icon-wrap">
                <WifiOff size={20} />
              </div>
              <div>
                <h3>Offline SQLite</h3>
                <p>
                  Carts, held drafts, and invoices stay saved locally with zero lag.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Download / Deployment CTA */}
      <section id="pricing" className="clean-section">
        <div className="cta-card">
          <div>
            <h2>Install on your Android counter</h2>
            <p>
              Download the standalone APK directly from GitHub Actions or run
              from source.
            </p>
          </div>
          <a
            href={SITE_BRAND.githubApkActionsUrl}
            target="_blank"
            rel="noreferrer"
            className="btn-white-pill"
          >
            Download Android APK <ArrowRight size={16} />
          </a>
        </div>
      </section>

      {/* Clean Accordion FAQ */}
      <section id="faq" className="clean-section">
        <div className="section-header-center">
          <span className="section-kicker">FAQ</span>
          <h2 className="section-title">
            <BlurText text="Quick answers" triggerOnView stepMs={22} />
          </h2>
        </div>

        <div className="faq-list">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} className="faq-item">
                <button
                  type="button"
                  className="faq-trigger"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    size={18}
                    style={{
                      transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                      transition: 'transform 0.16s ease',
                      flexShrink: 0,
                    }}
                  />
                </button>
                {isOpen ? <p className="faq-a">{item.a}</p> : null}
              </div>
            );
          })}
        </div>
      </section>

      <footer className="site-footer">
        <span>{SITE_BRAND.appName} — Retail Billing &amp; Thermal POS</span>
        <div className="footer-links">
          <a
            href={SITE_BRAND.githubRepoUrl}
            target="_blank"
            rel="noreferrer"
          >
            GitHub Repo
          </a>
          <a
            href={SITE_BRAND.githubApkActionsUrl}
            target="_blank"
            rel="noreferrer"
          >
            APK Builds
          </a>
        </div>
      </footer>

      {getAppModal ? (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setGetAppModal(null)}
        >
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h3>
              {getAppModal === 'android'
                ? `Get ${SITE_BRAND.appName} for Android`
                : 'iOS / App Store'}
            </h3>
            <p>
              {getAppModal === 'android'
                ? 'Download the standalone APK built on GitHub Actions (Artifacts → KartPOS-android-apk) or run the Expo app locally:'
                : 'This POS is built Android-first. No public App Store listing is published yet, though you can run the Expo source locally.'}
            </p>
            <div className="modal-code">
              cd mobile &amp;&amp; npm install &amp;&amp; npx expo run:android
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {getAppModal === 'android' ? (
                <a
                  href={SITE_BRAND.githubApkActionsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="social-cta"
                  style={{ padding: '11px 18px', fontSize: 13 }}
                >
                  Download APK <ArrowRight size={13} />
                </a>
              ) : null}
              <button
                type="button"
                className="btn-black-pill"
                onClick={() => setGetAppModal(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default App;
