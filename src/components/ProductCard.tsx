import React from 'react';
import { Heart, Star, ExternalLink } from 'lucide-react';
import type { Product } from '../types.ts';
import { useStore } from '../context/StoreContext.tsx';
import { t, tr, translateColorName } from '../i18n.ts';
import { SmartImage } from './SmartImage.tsx';
import { BrandWordmark } from './BrandWordmark.tsx';
import { calculateExactDiscount, formatDiscountPercent } from '../utils/pricing.ts';
import { getLocalizedProductContent } from '../utils/productText.ts';

interface ProductCardProps {
  product: Product;
}

export const ProductCard = React.memo(function ProductCard({ product }: ProductCardProps) {
  const { formatPrice, navigate, wishlistIds, toggleWishlist, language, currency, detectedCountry, authToken } = useStore();
  const localized = getLocalizedProductContent(product, language);
  const isWishlisted = wishlistIds.includes(product.id);
  const discountInfo = calculateExactDiscount(product.original_price, product.selling_price, product.sale_price);
  const currentPrice = discountInfo.activePrice;
  const comparePrice = discountInfo.comparePrice;
  const hasDiscount = discountInfo.hasDiscount;
  const discountPercentLabel = formatDiscountPercent(discountInfo.discountPercent);
  const isAffiliate = product.product_type === 'affiliate';
  const safeAffiliateUrl =
    isAffiliate && typeof product.affiliate_url === 'string' && /^https?:\/\/.+/i.test(product.affiliate_url.trim())
      ? product.affiliate_url.trim()
      : '';

  const trackAffiliateClick = () => {
    try {
      void fetch('/api/affiliate/track', {
        method: 'POST',
        keepalive: true,
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({
          product_id: product.id,
          selected_color: '',
          selected_size: '',
          selected_model: '',
        }),
      });
    } catch {
      // ignore non-blocking tracking errors
    }
  };

  return (
    <article className="group bg-white text-zinc-950 border border-zinc-200 hover:border-[#C9A227] shadow-lg shadow-black/25 transition-all duration-200 flex flex-col min-w-0">
      {/* Image Block (68% visual emphasis) */}
      <div className="relative aspect-[4/3] bg-white border-b border-zinc-100 overflow-hidden">
        <button
          type="button"
          onClick={() => navigate({ page: 'product', productId: product.id })}
          className="w-full h-full block text-left"
        >
          <SmartImage
            src={product.images[0]}
            alt={localized.name}
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          />
        </button>

        <button
          type="button"
          onClick={() => void toggleWishlist(product.id)}
          aria-label={
            isWishlisted
              ? tr(language, 'Remove from wishlist', 'উইশলিস্ট থেকে সরান')
              : tr(language, 'Save to wishlist', 'উইশলিস্টে সেভ করুন')
          }
          className={`absolute top-2 right-2 sm:top-3 sm:right-3 w-7 h-7 sm:w-9 sm:h-9 flex items-center justify-center bg-white/95 border border-zinc-200 transition-colors ${
            isWishlisted ? 'text-[#C9A227] border-[#C9A227]' : 'text-zinc-700 hover:text-black'
          }`}
        >
          <Heart className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isWishlisted ? 'fill-[#C9A227]' : ''}`} />
        </button>

        {product.status === 'out_of_stock' && (
          <div className="absolute bottom-0 inset-x-0 bg-black/80 text-white text-[11px] sm:text-xs font-medium py-1 sm:py-1.5 px-2 sm:px-3 text-center">
            {tr(language, 'Out of Stock', 'স্টক শেষ')}
          </div>
        )}
      </div>

      {/* Metadata & Pricing */}
      <div className="p-2.5 sm:p-5 flex-1 flex flex-col justify-between gap-2 sm:gap-3 min-w-0">
        <div className="space-y-1 sm:space-y-1.5 min-w-0">
          <div className="flex flex-col items-start sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2 text-[10px] sm:text-xs text-zinc-600 min-w-0">
            <span className="truncate max-w-full font-bold uppercase tracking-wider text-zinc-900">
              <BrandWordmark text={product.brand || 'SHOPNEXA ROBI HUB'} surface="light" />
            </span>
            <span
              className={`shrink-0 max-w-full truncate font-semibold inline-flex items-center gap-1 ${
                isAffiliate ? 'text-[#8C680A]' : 'text-zinc-900'
              }`}
            >
              {isAffiliate ? (
                <>
                  <span className="truncate">{t(language, 'affiliateProductLabel')}</span>
                  <ExternalLink className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
                </>
              ) : (
                <BrandWordmark text={t(language, 'ownProductLabel')} surface="light" />
              )}
            </span>
          </div>

          <h3 className="text-xs sm:text-base font-bold text-zinc-950 leading-snug line-clamp-2 min-w-0">
            <button
              type="button"
              onClick={() => navigate({ page: 'product', productId: product.id })}
              className="text-left hover:text-[#8C680A] transition-colors w-full break-words"
            >
              {localized.name}
            </button>
          </h3>

          {/* Rating */}
          <div className="flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs text-zinc-700 min-w-0">
            <Star
              className={`w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 ${
                product.review_count > 0 ? 'fill-[#C9A227] text-[#C9A227]' : 'text-zinc-400'
              }`}
            />
            {product.review_count > 0 ? (
              <span className="font-mono tabular-nums font-medium truncate">
                {product.rating_avg.toFixed(1)} ({product.review_count})
              </span>
            ) : (
              <span className="text-zinc-600 truncate">{tr(language, 'No reviews yet', 'এখনো রিভিউ নেই')}</span>
            )}
          </div>

          {/* Available Colors & Sizes */}
          {(product.colors.length > 0 || product.sizes.length > 0) && (
            <div className="pt-0.5 sm:pt-1 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-zinc-700 min-w-0">
              {product.colors.length > 0 && (
                <div className="flex items-center gap-1 sm:gap-1.5">
                  {product.colors.slice(0, 4).map((color, idx) => (
                    <span
                      key={`${color.name}-${idx}`}
                      title={translateColorName(color.name, language)}
                      className="w-3 h-3 sm:w-3.5 sm:h-3.5 border border-zinc-400 inline-block"
                      style={{ backgroundColor: color.hex_code }}
                    />
                  ))}
                  {product.colors.length > 4 && (
                    <span className="text-[10px] sm:text-[11px] font-mono font-medium">+{product.colors.length - 4}</span>
                  )}
                </div>
              )}

              {product.sizes.length > 0 && (
                <span className="text-[10px] sm:text-xs font-medium text-zinc-700 truncate max-w-full sm:max-w-[140px]">
                  {tr(language, 'Sizes', 'সাইজ')}: {product.sizes.map((s) => s.label).slice(0, 3).join(', ')}
                  {product.sizes.length > 3 ? '…' : ''}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Price Baseline & Action CTA */}
        <div className="pt-2 sm:pt-3 border-t border-zinc-200 flex flex-col items-stretch sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3 min-w-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
              <span className="text-sm sm:text-base font-bold font-mono tabular-nums text-zinc-950">
                {formatPrice(currentPrice, product.currency || 'USD')}
              </span>
              {(product.currency || 'USD') === 'BDT' && currency !== 'BDT' && (language === 'bn' || detectedCountry === 'Bangladesh') && (
                <span className="text-[10px] sm:text-xs font-mono tabular-nums text-zinc-600">
                  (৳{Math.round(currentPrice).toLocaleString()})
                </span>
              )}
              {hasDiscount && (
                <span className="text-[11px] sm:text-xs font-mono tabular-nums text-zinc-500 line-through">
                  {formatPrice(comparePrice, product.currency || 'USD')}
                </span>
              )}
            </div>
            {hasDiscount && (
              <span className="block text-[10px] sm:text-xs font-semibold text-[#8C680A] mt-0.5">
                {tr(language, `Save ${discountPercentLabel}%`, `ছাড় ${discountPercentLabel}%`)}
              </span>
            )}
          </div>

          {safeAffiliateUrl ? (
            <div className="grid grid-cols-2 sm:flex sm:items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => navigate({ page: 'product', productId: product.id })}
                className="px-2 sm:px-2.5 py-1.5 sm:py-2 border border-zinc-300 hover:border-zinc-900 text-zinc-800 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap text-center"
              >
                {tr(language, 'Details', 'বিস্তারিত')}
              </button>
              <a
                href={safeAffiliateUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={trackAffiliateClick}
                className="px-2 sm:px-3 py-1.5 sm:py-2 bg-[#C9A227] hover:bg-[#E4C76B] text-black text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap inline-flex items-center justify-center gap-1"
              >
                <span>{tr(language, 'Buy Now', 'এখনই কিনুন')}</span>
                <ExternalLink className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
              </a>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => navigate({ page: 'product', productId: product.id })}
              className="w-full sm:w-auto px-2.5 sm:px-3.5 py-1.5 sm:py-2 bg-black hover:bg-[#C9A227] hover:text-black text-white text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 text-center"
            >
              {t(language, 'viewDetails')}
            </button>
          )}
        </div>
      </div>
    </article>
  );
});
