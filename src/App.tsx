import React, { Suspense, useEffect } from 'react';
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
      <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col items-center justify-center gap-3">
        <span className="font-sans text-3xl sm:text-4xl font-extrabold tracking-[0.14em] text-white text-center px-4">
          <BrandWordmark text="SHOPNEXA ROBI HUB" />
        </span>
        <p className="text-xs sm:text-sm font-medium tracking-[0.22em] text-zinc-200">{t(language, 'tagline')}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-zinc-950 text-zinc-100 overflow-x-clip w-full">
      <Header />

      <main className="flex-1 min-w-0">
        <Suspense
          fallback={
            <div className="min-h-[45vh] flex items-center justify-center text-sm font-medium tracking-[0.18em] text-zinc-200">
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
        </Suspense>
      </main>

      <Footer />
      <CartDrawer />
      <FloatingTelegramSupport />
      <OfflineIndicator />
      <HomeScreenInstallModal />

      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 right-5 z-50 px-4 py-3 text-xs font-semibold shadow-xl border ${
            toast.type === 'error'
              ? 'bg-red-950 text-red-100 border-red-700'
              : toast.type === 'success'
              ? 'bg-zinc-900 text-[#E4C76B] border-[#C9A227]'
              : 'bg-zinc-900 text-zinc-100 border-zinc-700'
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
