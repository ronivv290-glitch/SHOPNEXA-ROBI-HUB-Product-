import React, { useEffect } from 'react';
import { StoreProvider, useStore } from './context/StoreContext.tsx';
import { t, translateSiteDefault, translateApiMessage } from './i18n.ts';
import { Header } from './components/Header.tsx';
import { HomeView } from './components/HomeView.tsx';
import { ShopCatalogView } from './components/ShopCatalogView.tsx';
import { ProductDetailView } from './components/ProductDetailView.tsx';
import { CheckoutView } from './components/CheckoutView.tsx';
import { CustomerAccountView } from './components/CustomerAccountView.tsx';
import { OrderTrackingView } from './components/OrderTrackingView.tsx';
import { PolicyView } from './components/PolicyView.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { FloatingTelegramSupport } from './components/FloatingTelegramSupport.tsx';
import { Footer } from './components/Footer.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { BrandWordmark } from './components/BrandWordmark.tsx';

function StorefrontShell() {
  const { loading, route, settings, language, toast, isBuyerAppMode } = useStore();

  useEffect(() => {
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    document.title = translateSiteDefault(
      settings?.seo_title,
      'SHOPNEXA ROBI HUB – THE FUTURE OF SHOPPING',
      'SHOPNEXA ROBI HUB – কেনাকাটার ভবিষ্যৎ',
      language
    );
  }, [settings, language]);

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col items-center justify-center gap-3">
        <span className="font-display text-3xl sm:text-4xl font-semibold tracking-[0.2em] text-[#C9A227] text-center px-4">
          <BrandWordmark text="SHOPNEXA ROBI HUB" />
        </span>
        <p className="text-xs tracking-[0.25em] text-zinc-400">{t(language, 'tagline')}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-zinc-950 text-zinc-100 overflow-x-clip w-full">
      <Header />

      <main className="flex-1 min-w-0">
        {route.page === 'home' && <HomeView initialSection={route.section} />}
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
      </main>

      <Footer />
      <CartDrawer />
      <FloatingTelegramSupport />
      <OfflineIndicator />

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
