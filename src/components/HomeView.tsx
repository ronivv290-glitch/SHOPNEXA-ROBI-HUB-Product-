import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  ArrowRight,
  Globe,
  ShieldCheck,
  Truck,
  Headphones,
  Star,
  Send,
  Youtube,
  Instagram,
  Facebook,
  Tag,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { t, tr, translateApiMessage, translateCategory, translateSiteDefault } from '../i18n.ts';
import { ProductCard } from './ProductCard.tsx';
import { SmartImage } from './SmartImage.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { AppDownloadSection } from './AppDownloadSection.tsx';
import { BrandWordmark } from './BrandWordmark.tsx';

export function HomeView({ initialSection }: { initialSection?: string }) {
  const { settings, categories, products, reviews, navigate, language, showToast, canShowCustomerDownload, refreshStore } = useStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'featured' | 'new-arrivals' | 'trending' | 'best-sellers' | 'special-offers'>('all');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [submittingNews, setSubmittingNews] = useState(false);

  useEffect(() => {
    if (!settings && products.length === 0) {
      void refreshStore();
    }
  }, [settings, products.length, refreshStore]);

  useEffect(() => {
    if (
      initialSection === 'all' ||
      initialSection === 'featured' ||
      initialSection === 'new-arrivals' ||
      initialSection === 'trending' ||
      initialSection === 'best-sellers' ||
      initialSection === 'special-offers'
    ) {
      setActiveTab(initialSection);
      const el = document.getElementById('showcase-section');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  }, [initialSection]);

  const featuredCats = useMemo(() => categories.filter((c) => c.is_featured === 1).slice(0, 8), [categories]);
  const ownProducts = useMemo(() => products.filter((p) => p.product_type === 'own').slice(0, 12), [products]);
  const affiliateProducts = useMemo(() => products.filter((p) => p.product_type === 'affiliate').slice(0, 12), [products]);
  const recommendedProducts = useMemo(() => products.filter((p) => p.is_recommended).slice(0, 6), [products]);

  const tabProducts = useMemo(
    () =>
      products.filter((p) => {
        if (activeTab === 'all') return true;
        if (activeTab === 'featured') return p.is_featured;
        if (activeTab === 'new-arrivals') return p.is_new_arrival;
        if (activeTab === 'trending') return p.is_trending;
        if (activeTab === 'best-sellers') return p.is_best_seller;
        if (activeTab === 'special-offers') return p.is_special_offer || p.discount_percentage > 0;
        return true;
      }),
    [products, activeTab]
  );

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate({ page: 'shop', search: searchQuery.trim(), filter: 'all' });
  };

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setSubmittingNews(true);
    try {
      const res = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: newsletterEmail.trim(), language }),
      });
      const data = await res.json();
      if (res.ok) {
        showToast(
          tr(language, data.message || 'Subscribed successfully', 'সফলভাবে সাবস্ক্রাইব সম্পন্ন হয়েছে'),
          'success'
        );
        setNewsletterEmail('');
      } else {
        showToast(translateApiMessage(data.error, language) || tr(language, 'Subscription failed', 'সাবস্ক্রিপশন ব্যর্থ হয়েছে'), 'error');
      }
    } finally {
      setSubmittingNews(false);
    }
  };

  const taglineText = translateSiteDefault(
    settings?.tagline,
    'THE FUTURE OF SHOPPING 🛍️',
    'কেনাকাটার ভবিষ্যৎ 🛍️',
    language
  );
  const sloganText = translateSiteDefault(
    settings?.logo_slogan,
    'SHOP • DISCOVER • ENJOY',
    'কিনুন • জানুন • উপভোগ করুন',
    language
  );
  const heroTitleText = translateSiteDefault(
    settings?.hero_title,
    'Curated Luxury, Direct & Global Discovery',
    'বাছাইকৃত প্রিমিয়াম, সরাসরি ও গ্লোবাল শপিং কালেকশন',
    language
  );
  const heroSubtitleText = translateSiteDefault(
    settings?.hero_subtitle,
    'A global shopping destination uniting direct-from-vault SHOPNEXA ROBI HUB editions with verified international partner collections.',
    t(language, 'globalMessage'),
    language
  );
  const heroCtaText = translateSiteDefault(
    settings?.hero_cta_text,
    'Explore Collection',
    'কালেকশন দেখুন',
    language
  );

  return (
    <div className="bg-zinc-950 text-zinc-100 overflow-x-clip w-full">
      {/* 1. HERO SECTION — Obsidian Black, Gold & Crisp White */}
      <section className="bg-zinc-950 text-white border-b border-zinc-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6 min-w-0">
            <div className="space-y-3">
              <p className="text-xs sm:text-sm font-semibold tracking-[0.18em] text-[#E4C76B]">
                <BrandWordmark text={settings?.brand_name || 'SHOPNEXA ROBI HUB'} /> – {taglineText}
              </p>
              <p className="text-xs font-semibold tracking-[0.24em] text-zinc-200">
                <BrandWordmark text={sloganText} />
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold leading-[1.08] text-balance text-white">
                {heroTitleText}
              </h1>
              <p className="text-sm sm:text-base text-zinc-200 leading-relaxed max-w-xl">
                <BrandWordmark text={heroSubtitleText} />
              </p>
            </div>

            {/* Hero Product Search */}
            <form onSubmit={handleHeroSearch} className="flex w-full max-w-lg bg-zinc-900 border border-zinc-700 focus-within:border-[#C9A227]">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t(language, 'searchPlaceholder')}
                className="flex-1 min-w-0 bg-transparent px-4 py-3 text-sm text-white placeholder:text-zinc-400 focus:outline-none"
              />
              <button
                type="submit"
                className="px-5 py-3 bg-[#C9A227] hover:bg-[#E4C76B] text-black text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Search className="w-4 h-4" />
                <span>{tr(language, 'Search', 'খুঁজুন')}</span>
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={() => navigate({ page: 'shop', filter: 'all' })}
                className="px-6 py-3 bg-[#C9A227] hover:bg-[#E4C76B] text-black text-xs font-semibold tracking-wide flex items-center gap-2 transition-colors"
              >
                <span>{heroCtaText}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate({ page: 'shop', filter: 'own' })}
                className="px-6 py-3 border border-zinc-600 hover:border-white text-white text-xs font-semibold tracking-wide transition-colors"
              >
                {t(language, 'ownProducts')}
              </button>
              <button
                type="button"
                onClick={() => navigate({ page: 'track' })}
                className="px-5 py-3 border border-[#C9A227]/60 hover:bg-[#C9A227] text-[#E4C76B] hover:text-black text-xs font-semibold tracking-wide transition-colors flex items-center gap-2"
              >
                <Truck className="w-4 h-4" />
                <span>{t(language, 'trackOrder')}</span>
              </button>
              {canShowCustomerDownload && (
                <PWAInstallButton variant="footer" label={tr(language, 'Download App', 'অ্যাপ ডাউনলোড')} />
              )}
            </div>
          </div>

          <div className="lg:col-span-6 relative min-h-[280px] sm:min-h-[380px] overflow-hidden border border-[#C9A227]/30 bg-zinc-900">
            {(() => {
              const latestProductImg = products.find((p) => p.images?.[0])?.images?.[0];
              const customHeroImg =
                settings?.hero_image && !settings.hero_image.includes('hero_shopnexa_luxury_')
                  ? settings.hero_image
                  : '';
              const displayHeroImg = customHeroImg || latestProductImg;
              if (displayHeroImg) {
                return (
                  <SmartImage
                    src={displayHeroImg}
                    alt={settings?.brand_name || 'SHOPNEXA ROBI HUB'}
                    className="w-full h-full object-cover"
                    priority
                  />
                );
              }
              return (
                <div className="w-full h-full min-h-[280px] sm:min-h-[380px] bg-gradient-to-br from-zinc-900 via-zinc-950 to-black flex flex-col items-center justify-center p-8 text-center">
                  <img
                    src="/pwa-192x192.png"
                    alt="SHOPNEXA ROBI HUB"
                    className="w-20 h-20 rounded-2xl border border-[#C9A227]/40 object-cover mb-4 shadow-xl"
                  />
                  <p className="font-sans text-2xl sm:text-3xl font-extrabold text-white tracking-[0.1em]">
                    <BrandWordmark text={settings?.brand_name || 'SHOPNEXA ROBI HUB'} />
                  </p>
                  <p className="text-xs sm:text-sm text-zinc-200 mt-2 max-w-sm leading-relaxed">
                    {tr(
                      language,
                      'Ready for your products — every product you upload appears directly here on your storefront.',
                      'আপনার নতুন স্টোর প্রস্তুত — আপনি যে পণ্য আপলোড করবেন তা সরাসরি এখানে প্রদর্শিত হবে।'
                    )}
                  </p>
                </div>
              );
            })()}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent pointer-events-none" />
            <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-4 text-xs">
              <div>
                <p className="text-[#E4C76B] font-semibold tracking-wider">
                  {tr(language, 'WORLDWIDE DESTINATION', 'দেশ ও বিদেশে ডেলিভারি')}
                </p>
                <p className="text-zinc-200 mt-0.5">
                  {tr(language, 'Direct Bangladesh & Global Fulfillment', 'বাংলাদেশের প্রতিটি জেলা-উপজেলা, থানা ও ডাকঘরসহ বিশ্বব্যাপী ডেলিভারি')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. FEATURED CATEGORIES — Clean Category Tiles (Shows owner's uploaded product image if present; zero demo product photos) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-b border-zinc-800">
        <div className="flex items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] text-[#C9A227]">
              {tr(language, 'CURATED DEPARTMENTS', 'জনপ্রিয় বিভাগসমূহ')}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-white mt-1">
              {tr(language, 'Featured Categories', 'ফিচার্ড ক্যাটাগরি')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate({ page: 'shop', filter: 'all' })}
            className="text-xs font-semibold text-zinc-300 hover:text-[#E4C76B] flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <span>
              {tr(language, `View All ${categories.length} Categories`, `সকল ${categories.length}টি ক্যাটাগরি দেখুন`)}
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {featuredCats.map((cat) => {
            const uploadedCatImg = products.find((p) => p.category_id === cat.id && p.images?.[0])?.images?.[0];
            const cleanCustomCatImg =
              cat.image_url &&
              !cat.image_url.includes('/src/assets/images/prod_') &&
              !cat.image_url.includes('/src/assets/images/hero_shopnexa')
                ? cat.image_url
                : '';
            const tileImg = uploadedCatImg || cleanCustomCatImg;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => navigate({ page: 'shop', categoryId: cat.id })}
                className="group text-left border border-zinc-800 hover:border-[#C9A227] bg-zinc-900 transition-colors flex flex-col"
              >
                {tileImg ? (
                  <div className="aspect-[4/3] bg-white overflow-hidden">
                    <SmartImage
                      src={tileImg}
                      alt={translateCategory(cat.name, language)}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                ) : (
                  <div className="aspect-[4/3] bg-zinc-950 border-b border-zinc-800 flex items-center justify-center">
                    <Tag className="w-6 h-6 text-[#C9A227]/70 group-hover:text-[#E4C76B] transition-colors" />
                  </div>
                )}
                <div className="p-2.5">
                  <p className="text-xs sm:text-[13px] font-semibold text-white truncate">{translateCategory(cat.name, language)}</p>
                  <p className="text-xs font-mono tabular-nums text-zinc-300 mt-0.5">
                    {cat.product_count ?? 0} {tr(language, 'items', 'টি পণ্য')}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. CURATED SHOWCASE — Defaults to Latest Uploads so any newly uploaded product appears #1 right away */}
      <section id="showcase-section" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 border-b border-zinc-800">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] text-[#C9A227]">
              {tr(language, 'LIVE STOREFRONT SHOWCASE', 'লাইভ স্টোর শোকেস')}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-white mt-1">
              {tr(language, 'Curated Marketplace Highlights', 'সর্বশেষ আপলোড ও জনপ্রিয় কালেকশন')}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1 bg-zinc-900 border border-zinc-800 p-1">
            {(
              [
                { id: 'all', label: t(language, 'latestUploads') },
                { id: 'featured', label: t(language, 'featuredProducts') },
                { id: 'new-arrivals', label: t(language, 'newArrivals') },
                { id: 'trending', label: t(language, 'trendingProducts') },
                { id: 'best-sellers', label: t(language, 'bestSellers') },
                { id: 'special-offers', label: t(language, 'specialOffers') },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === tab.id ? 'bg-[#C9A227] text-black' : 'text-zinc-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {products.length === 0 ? (
          <div className="border border-zinc-800 bg-zinc-900 p-8 sm:p-10 text-center space-y-2">
            <p className="text-sm sm:text-base font-semibold text-white">
              {tr(language, 'No products uploaded yet', 'এখনো কোনো পণ্য আপলোড করা হয়নি')}
            </p>
            <p className="text-sm text-zinc-200 max-w-xl mx-auto leading-relaxed">
              {tr(
                language,
                'This store is ready for your own inventory. Upload a product from the Administrator Dashboard and it will appear here immediately.',
                'আপনার নতুন স্টোর প্রস্তুত! অ্যাডমিন ড্যাশবোর্ড থেকে আপনার নিজের পণ্য আপলোড করার সাথে সাথেই এখানে মূল পেজে দেখা যাবে।'
              )}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
            {(tabProducts.length > 0 ? tabProducts : products).slice(0, 12).map((prod) => (
              <ProductCard key={prod.id} product={prod} />
            ))}
          </div>
        )}
      </section>

      {/* 4. OWN PRODUCTS SECTION */}
      {(ownProducts.length > 0 || products.length === 0) && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 border-b border-zinc-800">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-semibold tracking-[0.18em] text-[#E4C76B]">
                {tr(language, 'DIRECT FULFILLMENT', 'সরাসরি নিজস্ব ডেলিভারি')}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-white mt-1">
                {t(language, 'ownProducts')}
              </h2>
              <p className="text-sm text-zinc-200 mt-1.5 leading-relaxed">
                <BrandWordmark
                  text={tr(
                    language,
                    'Checkout directly on SHOPNEXA ROBI HUB with bKash, Nagad, or Cash on Delivery in Bangladesh, or worldwide express shipping.',
                    'বাংলাদেশে বিকাশ, নগদ বা ক্যাশ অন ডেলিভারি অথবা বিশ্বব্যাপী এক্সপ্রেস শিপিংয়ের মাধ্যমে সরাসরি SHOPNEXA ROBI HUB থেকে অর্ডার করুন।'
                  )}
                />
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate({ page: 'shop', filter: 'own' })}
              className="px-4 py-2 border border-[#C9A227] text-[#E4C76B] text-xs font-semibold hover:bg-[#C9A227] hover:text-black transition-colors whitespace-nowrap shrink-0"
            >
              {tr(language, 'Shop All Direct', 'সকল নিজস্ব পণ্য দেখুন')}
            </button>
          </div>

          {ownProducts.length === 0 ? (
            <div className="border border-zinc-800 bg-zinc-900 p-6 text-center text-xs sm:text-sm text-zinc-200">
              {tr(
                language,
                'Your uploaded direct-checkout products will appear here automatically.',
                'অ্যাডমিন থেকে আপলোড করা আপনার নিজস্ব পণ্যগুলো স্বয়ংক্রিয়ভাবে এখানে প্রদর্শিত হবে।'
              )}
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
              {ownProducts.map((prod) => (
                <ProductCard key={prod.id} product={prod} />
              ))}
            </div>
          )}
        </section>
      )}

      {/* 4B. PARTNER COLLECTION */}
      {affiliateProducts.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 border-b border-zinc-800">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs font-semibold tracking-[0.18em] text-[#E4C76B]">
                {tr(language, 'GLOBAL PARTNER FINDS', 'গ্লোবাল পার্টনার কালেকশন')}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-white mt-1">
                {t(language, 'affiliateProducts')}
              </h2>
              <p className="text-sm text-zinc-200 mt-1.5 leading-relaxed">
                {tr(
                  language,
                  'Curated global partner products — click Buy Now to complete your purchase securely.',
                  'বাছাইকৃত গ্লোবাল পার্টনার পণ্য — বাই নাও-এ ক্লিক করলে নিরাপদে কেনাকাটা সম্পন্ন করতে পারবেন।'
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate({ page: 'shop', filter: 'affiliate' })}
              className="px-4 py-2 border border-[#C9A227] text-[#E4C76B] text-xs font-semibold hover:bg-[#C9A227] hover:text-black transition-colors whitespace-nowrap shrink-0"
            >
              {tr(language, 'View All Affiliate Products', 'সকল অ্যাফিলিয়েট পণ্য দেখুন')}
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6">
            {affiliateProducts.map((prod) => (
              <ProductCard key={prod.id} product={prod} />
            ))}
          </div>
        </section>
      )}

      {/* 5. PROMOTIONAL & APP DOWNLOAD SECTION */}
      <AppDownloadSection />

      {/* 6. RECOMMENDED PRODUCTS & SHOPPING BENEFITS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 border-b border-zinc-800">
        {recommendedProducts.length > 0 && (
          <>
            <div className="mb-8">
              <p className="text-xs font-semibold tracking-[0.18em] text-[#C9A227]">
                {tr(language, 'HANDPICKED', 'আপনার জন্য বিশেষ বাছাই')}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-white mt-1">
                {t(language, 'recommendedProducts')}
              </h2>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-6 mb-14">
              {recommendedProducts.map((prod) => (
                <ProductCard key={prod.id} product={prod} />
              ))}
            </div>
          </>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-10 border-t border-zinc-800">
          <div className="space-y-2">
            <Globe className="w-5 h-5 text-[#E4C76B]" />
            <h3 className="text-sm sm:text-[15px] font-semibold text-white">
              {tr(language, 'Worldwide & Bangladesh Delivery', 'সারা বাংলাদেশ ও বিশ্বে ডেলিভারি')}
            </h3>
            <p className="text-xs sm:text-[13px] text-zinc-200 leading-relaxed">
              {tr(
                language,
                'Dynamic division, district, upazila, thana, post office & village support across Bangladesh plus global express shipping.',
                'বাংলাদেশের প্রতিটি বিভাগ, জেলা, উপজেলা, থানা, ডাকঘর ও গ্রাম পর্যায়ে ডেলিভারি এবং আন্তর্জাতিক এক্সপ্রেস শিপিং সুবিধা।'
              )}
            </p>
          </div>
          <div className="space-y-2">
            <ShieldCheck className="w-5 h-5 text-[#E4C76B]" />
            <h3 className="text-sm sm:text-[15px] font-semibold text-white">
              {tr(language, 'Verified Payment Options', 'নিরাপদ ও যাচাইকৃত পেমেন্ট')}
            </h3>
            <p className="text-xs sm:text-[13px] text-zinc-200 leading-relaxed">
              {tr(
                language,
                'Authorized bKash, Nagad, and Cash on Delivery for Bangladesh orders. Zero PIN or OTP collection.',
                'বিকাশ, নগদ এবং ক্যাশ অন ডেলিভারির সুবিধা। কখনোই পিন বা ওটিপি চাওয়া হয় না।'
              )}
            </p>
          </div>
          <div className="space-y-2">
            <Truck className="w-5 h-5 text-[#E4C76B]" />
            <h3 className="text-sm sm:text-[15px] font-semibold text-white">
              {tr(language, 'Real-Time Stock & Tracking', 'রিয়েল-টাইম স্টক ও অর্ডার ট্র্যাকিং')}
            </h3>
            <p className="text-xs sm:text-[13px] text-zinc-200 leading-relaxed">
              {tr(
                language,
                'Exact color, size, and model stock validation with instant order tracking and printable invoices.',
                'সঠিক রঙ ও সাইজের স্টক যাচাই, তাৎক্ষণিক অর্ডার ট্র্যাকিং এবং প্রিন্টযোগ্য ইনভয়েস।'
              )}
            </p>
          </div>
          <div className="space-y-2">
            <Headphones className="w-5 h-5 text-[#E4C76B]" />
            <h3 className="text-sm sm:text-[15px] font-semibold text-white">
              {tr(language, 'Direct Telegram Support', 'সরাসরি টেলিগ্রাম সাপোর্ট')}
            </h3>
            <p className="text-xs sm:text-[13px] text-zinc-200 leading-relaxed">
              {tr(
                language,
                `Connect directly with ${settings?.telegram_support_username || '@ShoponexaMarketplaceSuport'} anytime.`,
                `যেকোনো সময় সরাসরি ${settings?.telegram_support_username || '@ShoponexaMarketplaceSuport'}-এ যোগাযোগ করুন।`
              )}
            </p>
          </div>
        </div>
      </section>

      {/* 8. REAL CUSTOMER REVIEWS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 border-b border-zinc-800">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] text-[#E4C76B]">
              {tr(language, 'AUTHENTIC FEEDBACK', 'ক্রেতাদের প্রকৃত মতামত')}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white mt-1">
              {t(language, 'customerReviews')}
            </h2>
          </div>
        </div>

        {reviews.filter((r) => r.rating > 0).length === 0 ? (
          <div className="border border-zinc-800 bg-zinc-900 p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-sm sm:text-base font-semibold text-white">
                {tr(language, 'No customer reviews submitted yet', 'এখনো কোনো ক্রেতার রিভিউ জমা পড়েনি')}
              </p>
              <p className="text-xs sm:text-[13px] text-zinc-200 leading-relaxed">
                <BrandWordmark
                  text={tr(
                    language,
                    'SHOPNEXA ROBI HUB displays only authentic reviews submitted by customers. Open any product page to leave the first rating or ask a question.',
                    'SHOPNEXA ROBI HUB শুধুমাত্র ক্রেতাদের দেওয়া আসল রিভিউ প্রকাশ করে। প্রথম রিভিউ দিতে বা প্রশ্ন করতে যেকোনো পণ্যের পেজ খুলুন।'
                  )}
                />
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate({ page: 'shop', filter: 'all' })}
              className="px-4 py-2 bg-[#C9A227] hover:bg-[#E4C76B] text-black text-xs font-semibold whitespace-nowrap transition-colors"
            >
              {tr(language, 'Explore Products', 'পণ্যগুলো দেখুন')}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {reviews
              .filter((r) => r.rating > 0)
              .slice(0, 6)
              .map((rev) => (
                <div key={rev.id} className="border border-zinc-800 p-5 space-y-3 bg-zinc-900 text-zinc-100">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${
                            i < rev.rating ? 'fill-[#C9A227] text-[#C9A227]' : 'text-zinc-700'
                          }`}
                        />
                      ))}
                    </div>
                    {rev.is_verified_purchase && (
                      <span className="text-[11px] font-medium text-[#E4C76B]">
                        {tr(language, 'Verified Purchase', 'যাচাইকৃত ক্রেতা')}
                      </span>
                    )}
                  </div>
                  {rev.title && <h3 className="text-sm font-semibold text-white">{rev.title}</h3>}
                  <p className="text-xs sm:text-[13px] text-zinc-200 leading-relaxed">{rev.comment}</p>
                  <div className="pt-2 border-t border-zinc-800 text-xs text-zinc-300 flex justify-between">
                    <span className="font-semibold text-white">{rev.author_name}</span>
                    {rev.product_name && <span className="truncate max-w-[140px]">{rev.product_name}</span>}
                  </div>
                </div>
              ))}
          </div>
        )}
      </section>

      {/* 9. SOCIAL MEDIA & NEWSLETTER */}
      <section className="bg-zinc-900/50 border-b border-zinc-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          {/* Official Social Media Buttons */}
          <div className="space-y-4">
            <p className="text-xs font-semibold tracking-[0.18em] text-[#E4C76B]">
              <BrandWordmark text={tr(language, 'CONNECT WITH SHOPNEXA ROBI HUB', 'SHOPNEXA ROBI HUB-এর সাথে যুক্ত থাকুন')} />
            </p>
            <h2 className="font-display text-3xl font-bold text-white">
              {tr(language, 'Follow Our Official Global Channels', 'আমাদের অফিসিয়াল চ্যানেলগুলো ফলো করুন')}
            </h2>
            <p className="text-sm text-zinc-200 leading-relaxed">
              {tr(
                language,
                'Stay updated on new vault drops, product reviews, and direct customer support.',
                'নতুন কালেকশন, পণ্যের রিভিউ এবং সরাসরি কাস্টমার সাপোর্টের আপডেট পেতে যুক্ত হন।'
              )}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href={settings?.facebook_url || 'https://www.facebook.com/share/1WFDAntMgp/'}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 bg-zinc-900 border border-zinc-700 hover:border-[#C9A227] hover:bg-[#C9A227] text-white hover:text-black text-xs font-semibold flex items-center gap-2 transition-colors"
              >
                <Facebook className="w-4 h-4" />
                <span>{tr(language, 'Facebook Page', 'ফেসবুক পেজ')}</span>
              </a>
              <a
                href={settings?.youtube_url || 'https://www.youtube.com/@shopnexamarketplase'}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 bg-zinc-900 border border-zinc-700 hover:border-[#C9A227] hover:bg-[#C9A227] text-white hover:text-black text-xs font-semibold flex items-center gap-2 transition-colors"
              >
                <Youtube className="w-4 h-4" />
                <span>{tr(language, 'YouTube Channel', 'ইউটিউব চ্যানেল')}</span>
              </a>
              <a
                href={settings?.instagram_url || 'https://www.instagram.com/shopnexa978?knvt=NTd5OHhtMDN6bGc3'}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 bg-zinc-900 border border-zinc-700 hover:border-[#C9A227] hover:bg-[#C9A227] text-white hover:text-black text-xs font-semibold flex items-center gap-2 transition-colors"
              >
                <Instagram className="w-4 h-4" />
                <span>{tr(language, 'Instagram', 'ইনস্টাগ্রাম')}</span>
              </a>
              <a
                href={settings?.telegram_channel_url || 'https://t.me/shopnexamarketplace'}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 bg-[#C9A227] hover:bg-[#E4C76B] text-black text-xs font-semibold flex items-center gap-2 transition-colors"
              >
                <Send className="w-4 h-4" />
                <span>{tr(language, 'Join Telegram Channel', 'টেলিগ্রাম চ্যানেলে যুক্ত হন')}</span>
              </a>
              <a
                href={settings?.telegram_support_url || 'https://t.me/ShoponexaMarketplaceSuport'}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 border border-[#C9A227]/60 bg-zinc-950 hover:bg-[#C9A227] text-[#E4C76B] hover:text-black text-xs font-semibold flex items-center gap-2 transition-colors"
              >
                <Headphones className="w-4 h-4" />
                <span>{tr(language, 'Telegram Support', 'টেলিগ্রাম সাপোর্ট')}</span>
              </a>
            </div>
          </div>

          {/* Newsletter Subscription */}
          <div className="bg-zinc-900 border border-zinc-800 p-6 sm:p-8 space-y-4">
            <h3 className="font-display text-2xl font-bold text-white">
              <BrandWordmark text={t(language, 'newsletterTitle')} />
            </h3>
            <p className="text-xs sm:text-[13px] text-zinc-200 leading-relaxed">{t(language, 'newsletterSubtitle')}</p>
            <form onSubmit={handleNewsletter} className="flex flex-col sm:flex-row gap-2">
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder={tr(language, 'Enter your email address', 'আপনার ইমেইল ঠিকানা লিখুন')}
                className="flex-1 bg-zinc-950 border border-zinc-700 px-4 py-2.5 text-sm text-white placeholder:text-zinc-400 focus:border-[#C9A227] focus:outline-none"
              />
              <button
                type="submit"
                disabled={submittingNews}
                className="px-6 py-2.5 bg-[#C9A227] hover:bg-[#E4C76B] text-black text-xs font-semibold whitespace-nowrap transition-colors"
              >
                {submittingNews ? tr(language, 'Subscribing...', 'সাবস্ক্রাইব হচ্ছে...') : t(language, 'subscribe')}
              </button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
