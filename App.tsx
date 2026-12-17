import React, { Suspense, useEffect } from 'react';
import { X, Send, CheckCircle2 } from 'lucide-react';
import { StoreProvider, useStore } from './context/StoreContext.tsx';
import { t, tr, translateSiteDefault, translateApiMessage } from './i18n.ts';
import { Header } from './components/Header.tsx';
import { HomeView } from './components/HomeView.tsx';
import { ProductDetailView } from './components/ProductDetailView.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { FloatingTelegramSupport } from './components/FloatingTelegramSupport.tsx';
import { Footer } from './components/Footer.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { HomeScreenInstallModal } from './components/HomeScreenInstallModal.tsx';
import { BrandWordmark } from './components/BrandWordmark.tsx';

const ShopCatalogView = React.lazy(() =>
  import('./components/ShopCatalogView.tsx').then((m) => ({ default: m.ShopCatalogView }))
);
const CategoriesView = React.lazy(() =>
  import('./components/CategoriesView.tsx').then((m) => ({ default: m.CategoriesView }))
);
const CheckoutView = React.lazy(() =>
  import('./components/CheckoutView.tsx').then((m) => ({ default: m.CheckoutView }))
);
const CustomerAccountView = React.lazy(() =>
  import('./components/CustomerAccountView.tsx').then((m) => ({ default: m.CustomerAccountView }))
);
const OrderTrackingView = React.lazy(() =>
  import('./components/OrderTrackingView.tsx').then((m) => ({ default: m.OrderTrackingView }))
);
const PolicyView = React.lazy(() =>
  import('./components/PolicyView.tsx').then((m) => ({ default: m.PolicyView }))
);
const AdminDashboard = React.lazy(() =>
  import('./components/AdminDashboard.tsx').then((m) => ({ default: m.AdminDashboard }))
);
const ProductManagerPortal = React.lazy(() =>
  import('./components/ProductManagerPortal.tsx').then((m) => ({ default: m.ProductManagerPortal }))
);

function PreviewGithubZipOverlay({ language }: { language: 'en' | 'bn' | 'ar' | 'es' }) {
  const initialSearch = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const initialExportParam = initialSearch ? initialSearch.get('export') : null;
  const initialFileName = initialSearch ? initialSearch.get('name') : null;
  const isSingleMode = initialExportParam === 'file' || initialExportParam === '3-files';
  const [visible, setVisible] = React.useState(
    initialExportParam === 'github-zip' ||
      initialExportParam === '2-updates' ||
      initialExportParam === 'register-update' ||
      isSingleMode
  );
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [ready, setReady] = React.useState<{
    url: string;
    filename: string;
    sizeText: string;
    mode: 'patch' | 'lite' | 'full';
  } | null>(null);
  const [singleReady, setSingleReady] = React.useState<
    Array<{ name: string; relPath: string; folderHint: string; url: string; sizeText: string }>
  >([]);
  const activeUrlRef = React.useRef('');
  const singleUrlsRef = React.useRef<string[]>([]);

  const dismiss = () => {
    setVisible(false);
    if (typeof window !== 'undefined') {
      const u = new URL(window.location.href);
      u.searchParams.delete('export');
      u.searchParams.delete('name');
      window.history.replaceState({}, '', `${u.pathname}${u.search}${u.hash}`);
    }
  };

  const languageRef = React.useRef(language);
  languageRef.current = language;

  const fetchZip = React.useCallback(async (mode: 'patch' | 'lite' | 'full') => {
    const lang = languageRef.current;
    setBusy(true);
    setError('');
    try {
      const endpoint =
        mode === 'patch'
          ? '/api/preview/export-2-updates-zip'
          : `/api/preview/export-github-zip${mode === 'lite' ? '?lite=1' : ''}`;
      const res = await fetch(endpoint, {
        credentials: 'include',
        cache: 'no-store',
      });
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (!res.ok || ct.includes('text/html')) {
        setError(
          tr(
            lang,
            'Preview ZIP is unavailable here or session expired. Reload this preview tab or use Admin Dashboard.',
            'প্রিভিউ সেশন পাওয়া যায়নি। অনুগ্রহ করে এই প্রিভিউ পেজটি রিলোড করুন।'
          )
        );
        return;
      }
      const rawBlob = await res.blob();
      const sig = new Uint8Array(await rawBlob.slice(0, 2).arrayBuffer());
      if (sig[0] !== 0x50 || sig[1] !== 0x4b) {
        setError(
          tr(
            lang,
            'Invalid ZIP response received. Please reload the page and try again.',
            'সঠিক জিপ ফাইল আসেনি। পেজটি রিলোড করে আবার চেষ্টা করুন।'
          )
        );
        return;
      }
      const verifiedBlob = new Blob([rawBlob], { type: 'application/zip' });
      const createdUrl = URL.createObjectURL(verifiedBlob);
      if (activeUrlRef.current) {
        URL.revokeObjectURL(activeUrlRef.current);
      }
      activeUrlRef.current = createdUrl;
      const dateStr = new Date().toISOString().slice(0, 10);
      const filename =
        mode === 'patch'
          ? `shopnexa-register-checkout-update-${dateStr}.zip`
          : mode === 'lite'
            ? `shopnexa-updated-code-${dateStr}.zip`
            : `shopnexa-github-deploy-ready-${dateStr}.zip`;
      const sizeText =
        verifiedBlob.size >= 1024 * 1024
          ? `${(verifiedBlob.size / (1024 * 1024)).toFixed(1)} MB`
          : `${Math.max(1, Math.round(verifiedBlob.size / 1024))} KB`;

      setReady({ url: createdUrl, filename, sizeText, mode });
      const a = document.createElement('a');
      a.href = createdUrl;
      a.download = filename;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => a.remove(), 5000);
    } catch {
      setError(tr(lang, 'Failed to prepare ZIP file.', 'জিপ ফাইল তৈরি করা যায়নি।'));
    } finally {
      setBusy(false);
    }
  }, []);

  const fetchSingleFiles = React.useCallback(async (autoDownloadName?: string | null) => {
    const lang = languageRef.current;
    if (autoDownloadName) setBusy(true);
    const targets = [
      { name: 'App.tsx', relPath: 'src/App.tsx', folderHint: tr(lang, 'Upload into src/', 'GitHub-এ src/ ফোল্ডারে দিবেন') },
      { name: 'CheckoutView.tsx', relPath: 'src/components/CheckoutView.tsx', folderHint: tr(lang, 'Upload into src/components/', 'GitHub-এ src/components/ ফোল্ডারে দিবেন') },
      { name: 'HomeView.tsx', relPath: 'src/components/HomeView.tsx', folderHint: tr(lang, 'Upload into src/components/', 'GitHub-এ src/components/ ফোল্ডারে দিবেন') },
      { name: 'server.ts', relPath: 'server.ts', folderHint: tr(lang, 'Upload into root (main page)', 'GitHub-এর মেইন পেজে দিবেন') },
    ];
    try {
      const results = await Promise.all(
        targets.map(async (t) => {
          const res = await fetch(
            `/api/preview/export-2-updates-file?file=${encodeURIComponent(t.name)}`,
            { credentials: 'include', cache: 'no-store' }
          );
          if (!res.ok) return null;
          const ct = (res.headers.get('content-type') || '').toLowerCase();
          if (ct.includes('text/html')) return null;
          const raw = await res.blob();
          const url = URL.createObjectURL(new Blob([raw], { type: 'application/octet-stream' }));
          singleUrlsRef.current.push(url);
          return {
            name: t.name,
            relPath: t.relPath,
            folderHint: t.folderHint,
            url,
            sizeText: `${Math.max(1, Math.round(raw.size / 1024))} KB`,
          };
        })
      );
      const valid = results.filter((x): x is NonNullable<typeof x> => Boolean(x));
      if (valid.length === 0 && autoDownloadName) {
        setError(
          tr(
            lang,
            'Session expired. Please reload this preview page to download the file.',
            'প্রিভিউ সেশন পাওয়া যায়নি। পেজটি রিলোড করে আবার চেষ্টা করুন।'
          )
        );
      }
      setSingleReady(valid);
      if (autoDownloadName) {
        const match = valid.find((f) => f.name.toLowerCase() === autoDownloadName.toLowerCase());
        if (match) {
          const a = document.createElement('a');
          a.href = match.url;
          a.download = match.name;
          a.style.display = 'none';
          document.body.appendChild(a);
          a.click();
          setTimeout(() => a.remove(), 5000);
        }
      }
    } catch {
      if (autoDownloadName) {
        setError(tr(lang, 'Failed to download file.', 'ফাইল ডাউনলোড করা যায়নি।'));
      }
    } finally {
      if (autoDownloadName) setBusy(false);
    }
  }, []);

  React.useEffect(() => {
    if (!visible) return;
    if (isSingleMode) {
      void fetchSingleFiles(initialFileName || undefined);
    } else {
      const defaultMode: 'patch' | 'lite' =
        initialExportParam === '2-updates' ? 'patch' : 'patch';
      void fetchZip(defaultMode);
      void fetchSingleFiles(null);
    }
    return () => {
      if (activeUrlRef.current) {
        URL.revokeObjectURL(activeUrlRef.current);
        activeUrlRef.current = '';
      }
      singleUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      singleUrlsRef.current = [];
    };
  }, [visible, isSingleMode, initialFileName, fetchZip, fetchSingleFiles, initialExportParam]);

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white border border-zinc-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl text-zinc-900">
        <div className="flex items-start justify-between gap-3 border-b border-zinc-200 pb-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#11245C]">
              SHOPNEXA ROBI HUB
            </p>
            <h2 className="text-lg font-bold text-zinc-950">
              {isSingleMode
                ? tr(language, 'Direct Single-File Downloads', 'একটি করে আসল ফাইল ডাউনলোড')
                : tr(language, 'Register & Guest Checkout Update', 'রেজিস্টার ও গেস্ট চেকআউট আপডেট')}
            </h2>
          </div>
          <button
            type="button"
            onClick={dismiss}
            className="px-2.5 py-1 text-xs font-semibold border border-zinc-300 rounded-lg text-zinc-700 hover:bg-zinc-100"
          >
            {tr(language, 'Close', 'বন্ধ')}
          </button>
        </div>

        {busy && (
          <p className="text-sm text-zinc-700">
            {tr(language, 'Preparing update file...', 'আপডেট ফাইল প্রস্তুত করা হচ্ছে...')}
          </p>
        )}

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
            {error}
          </div>
        )}

        {ready && (
          <div className="space-y-3">
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 space-y-1">
              <p className="font-bold">
                {ready.mode === 'patch'
                  ? tr(
                      language,
                      'Only Register/Checkout + 12h Request updates ready!',
                      'রেজিস্টার, গেস্ট চেকআউট এবং ১২ ঘণ্টার কালেকশন অনুরোধ আপডেট প্রস্তুত!'
                    )
                  : tr(language, 'Verified ZIP ready!', 'সঠিক জিপ ফাইল প্রস্তুত!')}
              </p>
              <p className="font-mono text-zinc-900 break-all">
                {ready.filename} ({ready.sizeText})
              </p>
            </div>
            <a
              href={ready.url}
              download={ready.filename}
              className="w-full py-3 px-4 bg-[#11245C] hover:bg-[#1B3A8A] text-white text-sm font-bold rounded-xl flex items-center justify-center gap-2 transition-colors"
            >
              {tr(language, 'Save Update ZIP (.zip)', 'আপডেট জিপ সেভ করুন (.zip)')}
            </a>
          </div>
        )}

        {singleReady.length > 0 && (
          <div className="border border-zinc-200 rounded-xl p-3 bg-zinc-50 space-y-2">
            <p className="text-[11px] font-bold text-zinc-700">
              {tr(
                language,
                'Tap each file below to save individually (no ZIP needed) and upload into its GitHub folder:',
                'নিচের প্রতিটি ফাইলে আলাদাভাবে চাপ দিয়ে সেভ করুন (আনজিপ লাগবে না) এবং ডান পাশের নির্দেশনা অনুযায়ী GitHub ফোল্ডারে আপলোড করুন:'
              )}
            </p>
            <div className="grid grid-cols-1 gap-2">
              {singleReady.map((f) => {
                const isHighlighted =
                  initialFileName && f.name.toLowerCase() === initialFileName.toLowerCase();
                return (
                  <a
                    key={f.name}
                    href={f.url}
                    download={f.name}
                    className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold border transition-colors ${
                      isHighlighted
                        ? 'bg-[#11245C] border-[#11245C] text-white'
                        : 'bg-white border-zinc-300 hover:border-[#11245C] text-zinc-900'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-mono truncate">{f.relPath}</p>
                      <p className={`text-[10px] font-normal mt-0.5 ${isHighlighted ? 'text-blue-100' : 'text-zinc-500'}`}>
                        {f.folderHint}
                      </p>
                    </div>
                    <span className={`shrink-0 ml-2 font-bold ${isHighlighted ? 'text-white' : 'text-[#11245C]'}`}>
                      {f.sizeText} ↓
                    </span>
                  </a>
                );
              })}
            </div>
          </div>
        )}

        {ready?.mode === 'patch' && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void fetchZip('lite')}
            className="w-full py-2 px-4 border border-zinc-300 hover:border-[#11245C] text-zinc-700 text-xs font-semibold rounded-xl transition-colors"
          >
            {tr(language, 'Need all site code (~8.7 MB) instead?', 'পুরো সাইটের কোড (~৮.৭ MB) লাগলে এখানে চাপুন')}
          </button>
        )}
      </div>
    </div>
  );
}

const PROMO_AD_STEP_KEY = 'shopnexa_promo_ads_step_v1';

function StorefrontPromoAds() {
  const { language, authToken, settings, route, navigate, showToast } = useStore();
  const isExportUrl =
    typeof window !== 'undefined' &&
    ['github-zip', '2-updates', 'register-update', 'file', '3-files'].includes(
      new URLSearchParams(window.location.search).get('export') || ''
    );

  const [step, setStep] = React.useState<'1' | '2' | 'done'>(() => {
    if (typeof window === 'undefined') return '1';
    try {
      const saved = sessionStorage.getItem(PROMO_AD_STEP_KEY);
      if (saved === '2' || saved === 'done') return saved;
    } catch {
      // ignore storage access issues
    }
    return '1';
  });
  const [reqEmail, setReqEmail] = React.useState('');
  const [reqDetails, setReqDetails] = React.useState('');
  const [sending, setSending] = React.useState(false);

  const updateStep = (next: '1' | '2' | 'done') => {
    setStep(next);
    try {
      sessionStorage.setItem(PROMO_AD_STEP_KEY, next);
    } catch {
      // ignore storage access issues
    }
  };

  if (
    isExportUrl ||
    route.page === 'admin' ||
    route.page === 'product-manager' ||
    step === 'done'
  ) {
    return null;
  }

  const storeContactEmail =
    settings?.contact_email && settings.contact_email !== 'support@shopnexa.global'
      ? settings.contact_email
      : 'shopnexamarketplace@gmail.com';

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqEmail.trim() || !reqDetails.trim()) return;
    setSending(true);
    try {
      const res = await fetch('/api/collection-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: reqEmail.trim(),
          request_details: reqDetails.trim(),
          language,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setReqEmail('');
        setReqDetails('');
        updateStep('done');
        showToast(
          tr(
            language,
            'Request sent! Your requested new collection will be updated within 12 hours.',
            'ধন্যবাদ! আপনার অনুরোধ পাঠানো হয়েছে—১২ ঘণ্টার মধ্যে নতুন কালেকশন আপডেট দেওয়া হবে।'
          ),
          'success'
        );
      } else {
        showToast(
          translateApiMessage(data.error, language) ||
            tr(language, 'Could not send request. Please try again.', 'অনুরোধ পাঠানো যায়নি।'),
          'error'
        );
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-[126px] lg:bottom-5 left-3 right-3 sm:left-5 sm:right-auto sm:w-[360px] z-40">
      {step === '1' ? (
        <div className="relative bg-white text-zinc-900 border-2 border-[#11245C]/25 rounded-xl shadow-2xl p-4 space-y-3">
          <button
            type="button"
            onClick={() => updateStep('2')}
            aria-label={tr(language, 'Close', 'বন্ধ করুন')}
            className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 flex items-center justify-center text-zinc-600 hover:text-zinc-950 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>

          <div className="pr-8 space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#11245C]">
              {tr(language, 'AD 1/2 • SHOP WITHOUT LIMITS', 'অ্যাড ১/২ • সবার জন্য কেনাকাটা')}
            </p>
            <h3 className="text-sm font-bold text-zinc-950 leading-snug">
              {tr(
                language,
                'Shop Without Registering — Or Save Account for Life',
                'রেজিস্টার ছাড়াই কিনুন — চাইলে আজীবনের জন্য সেভ রাখুন'
              )}
            </h3>
            <p className="text-xs text-zinc-600 leading-relaxed">
              {tr(
                language,
                'You can buy any product without registering. Or register & save once to buy effortlessly for life!',
                'রেজিস্ট্রেশন ছাড়াই যেকোনো প্রোডাক্ট কিনতে পারবেন! আর চাইলে একবার রেজিস্টার করে সেভ করে রাখলে আপনি আজীবন সহজেই প্রোডাক্ট কিনতে পারবেন।'
              )}
            </p>
          </div>

          {authToken && (
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md px-2.5 py-1">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{tr(language, 'Account Saved ✓', 'আপনার অ্যাকাউন্ট সেভ করা আছে ✓')}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => {
                updateStep('2');
                navigate({ page: 'account' });
              }}
              className="px-2.5 py-2 rounded-lg bg-[#11245C] hover:bg-[#1B3A8A] text-white text-[11px] font-bold text-center transition-colors"
            >
              {authToken
                ? tr(language, 'My Account', 'আমার অ্যাকাউন্ট')
                : tr(language, 'Register & Save', 'রেজিস্টার ও সেভ করুন')}
            </button>
            <button
              type="button"
              onClick={() => updateStep('2')}
              className="px-2.5 py-2 rounded-lg border border-zinc-300 bg-zinc-50 hover:bg-zinc-100 text-zinc-800 text-[11px] font-bold text-center transition-colors"
            >
              {tr(language, 'Buy Without Register', 'রেজিস্টার ছাড়াই কিনুন')}
            </button>
          </div>
        </div>
      ) : (
        <div className="relative bg-white text-zinc-900 border-2 border-[#11245C]/25 rounded-xl shadow-2xl p-4 space-y-2.5">
          <button
            type="button"
            onClick={() => updateStep('done')}
            aria-label={tr(language, 'Close', 'বন্ধ করুন')}
            className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-zinc-100 hover:bg-zinc-200 border border-zinc-200 flex items-center justify-center text-zinc-600 hover:text-zinc-950 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>

          <div className="pr-8 space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#11245C]">
              {tr(language, 'AD 2/2 • 12-HOUR COLLECTION UPDATE', 'অ্যাড ২/২ • ১২ ঘণ্টার মধ্যে আপডেট')}
            </p>
            <h3 className="text-sm font-bold text-zinc-950 leading-snug">
              {tr(
                language,
                'Want Any New Product or Collection?',
                'নতুন কিছু নিতে বা কিনতে চান?'
              )}
            </h3>
            <p className="text-[11px] text-zinc-600 leading-relaxed">
              {tr(
                language,
                'Email us what you want to buy—your requested new collection will be updated within 12 hours!',
                'কোনো কিছু নিতে বা নতুন কালেকশন কিনতে চাইলে কী কিনবেন/নিবেন তা লিখে ইমেইল করে পাঠান। ১২ ঘণ্টার মধ্যেই আপডেট দেওয়া হবে!'
              )}
            </p>
          </div>

          <form onSubmit={handleSubmitRequest} className="space-y-2">
            <input
              type="email"
              required
              value={reqEmail}
              onChange={(e) => setReqEmail(e.target.value)}
              placeholder={tr(language, 'Your email *', 'আপনার ইমেইল ঠিকানা *')}
              className="w-full rounded-lg bg-zinc-50 border border-zinc-300 px-3 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:bg-white focus:border-[#11245C] focus:outline-none"
            />
            <input
              type="text"
              required
              value={reqDetails}
              onChange={(e) => setReqDetails(e.target.value)}
              placeholder={tr(language, 'What product/collection do you want? *', 'কী কিনবেন / কী নিবেন লিখুন... *')}
              className="w-full rounded-lg bg-zinc-50 border border-zinc-300 px-3 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:bg-white focus:border-[#11245C] focus:outline-none"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={sending}
                className="flex-1 py-2 px-3 rounded-lg bg-[#11245C] hover:bg-[#1B3A8A] text-white text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors"
              >
                <Send className="w-3 h-3" />
                <span>
                  {sending
                    ? tr(language, 'Sending...', 'পাঠানো হচ্ছে...')
                    : tr(language, 'Send (12h Update)', 'ইমেইল পাঠান (১২ ঘণ্টায়)')}
                </span>
              </button>
              <a
                href={`mailto:${storeContactEmail}?subject=${encodeURIComponent(
                  tr(language, 'New Collection Request (12h Update)', 'নতুন কালেকশন / পণ্য অনুরোধ')
                )}&body=${encodeURIComponent(reqDetails.trim() || '')}`}
                className="px-3 py-2 rounded-lg border border-[#11245C]/30 bg-zinc-50 hover:bg-[#11245C] text-[#11245C] hover:text-white text-[11px] font-bold whitespace-nowrap transition-colors"
              >
                {tr(language, 'Mail App', 'সরাসরি ইমেইল')}
              </a>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function StorefrontShell() {
  const { loading, route, settings, language, toast, isBuyerAppMode } = useStore();

  useEffect(() => {
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    const title = translateSiteDefault(
      settings?.seo_title,
      'SHOPNEXA ROBI HUB – THE FUTURE OF SHOPPING',
      'SHOPNEXA ROBI HUB – কেনাকাটার ভবিষ্যৎ',
      language
    );
    document.title = title;

    const desc = translateSiteDefault(
      settings?.seo_description,
      'Shop direct luxury goods and verified international trusted partner discoveries on SHOPNEXA ROBI HUB.',
      'SHOPNEXA ROBI HUB-এ সরাসরি প্রিমিয়াম পণ্য এবং ভেরিফায়েড আন্তর্জাতিক বিশ্বস্ত পার্টনার কালেকশন কেনাকাটা করুন।',
      language
    );
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute('content', desc);
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute('content', desc);
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', title);

    if (settings?.seo_keywords) {
      let metaKeywords = document.querySelector('meta[name="keywords"]');
      if (!metaKeywords) {
        metaKeywords = document.createElement('meta');
        metaKeywords.setAttribute('name', 'keywords');
        document.head.appendChild(metaKeywords);
      }
      metaKeywords.setAttribute('content', settings.seo_keywords);
    }
  }, [settings, language]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F7FA] text-zinc-900 flex flex-col items-center justify-center gap-3">
        <span className="font-sans text-3xl sm:text-4xl font-extrabold tracking-[0.14em] text-zinc-950 text-center px-4">
          <BrandWordmark text="SHOPNEXA ROBI HUB" surface="light" />
        </span>
        <p className="text-xs sm:text-sm font-medium tracking-[0.22em] text-zinc-600">{t(language, 'tagline')}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA] text-zinc-900 overflow-x-clip w-full">
      <Header />

      <main className="flex-1 min-w-0 pb-16 lg:pb-0">
        <Suspense
          fallback={
            <div className="min-h-[45vh] flex items-center justify-center text-sm font-medium tracking-[0.18em] text-zinc-600">
              {tr(language, 'Loading...', 'লোড হচ্ছে...')}
            </div>
          }
        >
          {route.page === 'home' && <HomeView initialSection={route.section} />}
          {route.page === 'categories' && <CategoriesView />}
          {route.page === 'shop' && (
            <ShopCatalogView
              initialFilter={route.filter}
              initialCategoryId={route.categoryId}
              initialSearch={route.search}
            />
          )}
          {route.page === 'product' && <ProductDetailView productId={route.productId} />}
          {route.page === 'checkout' && <CheckoutView />}
          {route.page === 'account' && <CustomerAccountView initialTab={route.tab} />}
          {route.page === 'track' && <OrderTrackingView initialOrderNumber={route.orderNumber} />}
          {route.page === 'policy' && <PolicyView policyKey={route.policyKey} />}
          {route.page === 'admin' && (isBuyerAppMode ? <HomeView /> : <AdminDashboard />)}
          {route.page === 'product-manager' && (isBuyerAppMode ? <HomeView /> : <ProductManagerPortal />)}
        </Suspense>
      </main>

      <Footer />
      <CartDrawer />
      <FloatingTelegramSupport />
      <StorefrontPromoAds />
      <OfflineIndicator />
      <HomeScreenInstallModal />
      <PreviewGithubZipOverlay language={language} />

      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 right-4 z-50 px-4 py-3 rounded-xl text-xs font-semibold shadow-xl border ${
            toast.type === 'error'
              ? 'bg-red-50 text-red-900 border-red-300'
              : toast.type === 'success'
              ? 'bg-[#11245C] text-white border-[#11245C]'
              : 'bg-white text-zinc-900 border-zinc-300'
          }`}
        >
          {translateApiMessage(toast.message, language)}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <StorefrontShell />
    </StoreProvider>
  );
}
