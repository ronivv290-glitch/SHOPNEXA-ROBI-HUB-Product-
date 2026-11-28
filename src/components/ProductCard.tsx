import React from 'react';
import { Heart, Star, ExternalLink } from 'lucide-react';
import type { Product } from '../types.ts';
import { useStore } from '../context/StoreContext.tsx';
import { t, tr } from '../i18n.ts';
import { SmartImage } from './SmartImage.tsx';
import { BrandWordmark } from './BrandWordmark.tsx';

interface ProductCardProps {
  product: Product;
}

export const ProductCard = React.memo(function ProductCard({ product }: ProductCardProps) {
  const { formatPrice, navigate, wishlistIds, toggleWishlist, language, currency, authToken } = useStore();
  const isWishlisted = wishlistIds.includes(product.id);
  const currentPrice = product.sale_price > 0 ? product.sale_price : product.selling_price;
  const hasDiscount = product.original_price > currentPrice && product.discount_percentage > 0;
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
    <article className="group bg-white text-zinc-950 border border-zinc-200 hover:border-[#C9A227] shadow-lg shadow-black/25 transition-all duration-200 flex flex-col">
      {/* Image Block (68% visual emphasis) */}
      <div className="relative aspect-[4/3] bg-white border-b border-zinc-100 overflow-hidden">
        <button
          type="button"
          onClick={() => navigate({ page: 'product', productId: product.id })}
          className="w-full h-full block text-left"
        >
          <SmartImage
            src={product.images[0]}
            alt={product.name}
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
          className={`absolute top-3 right-3 w-9 h-9 flex items-center justify-center bg-white/95 border border-zinc-200 transition-colors ${
            isWishlisted ? 'text-[#C9A227] border-[#C9A227]' : 'text-zinc-700 hover:text-black'
          }`}
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#C9A227]' : ''}`} />
        </button>

        {product.status === 'out_of_stock' && (
          <div className="absolute bottom-0 inset-x-0 bg-black/80 text-white text-xs font-medium py-1.5 px-3 text-center">
            {tr(language, 'Out of Stock', 'স্টক শেষ')}
          </div>
        )}
      </div>

      {/* Metadata & Pricing */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
            <span className="truncate font-medium uppercase tracking-wider text-zinc-600">
              <BrandWordmark text={product.brand || 'SHOPNEXA ROBI HUB'} />
            </span>
            <span
              className={`shrink-0 font-semibold flex items-center gap-1 ${
                isAffiliate ? 'text-[#A68218]' : 'text-zinc-900'
              }`}
            >
              {isAffiliate ? (
                <>
                  <span>{t(language, 'affiliateProductLabel')}</span>
                  <ExternalLink className="w-3 h-3" />
                </>
              ) : (
                <span>{t(language, 'ownProductLabel')}</span>
              )}
            </span>
          </div>

          <h3 className="text-base font-semibold text-zinc-950 leading-snug line-clamp-2">
            <button
              type="button"
              onClick={() => navigate({ page: 'product', productId: product.id })}
              className="text-left hover:text-[#A68218] transition-colors"
            >
              {product.name}
            </button>
          </h3>

          {/* Rating */}
          <div className="flex items-center gap-1.5 text-xs text-zinc-600">
            <Star
              className={`w-3.5 h-3.5 ${
                product.review_count > 0 ? 'fill-[#C9A227] text-[#C9A227]' : 'text-zinc-300'
              }`}
            />
            {product.review_count > 0 ? (
              <span className="font-mono tabular-nums">
                {product.rating_avg.toFixed(1)} ({product.review_count})
              </span>
            ) : (
              <span className="text-zinc-400">{tr(language, 'No reviews yet', 'এখনো রিভিউ নেই')}</span>
            )}
          </div>

          {/* Available Colors & Sizes */}
          <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600">
            {product.colors.length > 0 && (
              <div className="flex items-center gap-1.5">
                {product.colors.slice(0, 4).map((color, idx) => (
                  <span
                    key={`${color.name}-${idx}`}
                    title={color.name}
                    className="w-3.5 h-3.5 border border-zinc-300 inline-block"
                    style={{ backgroundColor: color.hex_code }}
                  />
                ))}
                {product.colors.length > 4 && (
                  <span className="text-[11px] font-mono">+{product.colors.length - 4}</span>
                )}
              </div>
            )}

            {product.sizes.length > 0 && (
              <span className="text-[11px] text-zinc-500 truncate max-w-[140px]">
                {tr(language, 'Sizes', 'সাইজ')}: {product.sizes.map((s) => s.label).slice(0, 3).join(', ')}
                {product.sizes.length > 3 ? '…' : ''}
              </span>
            )}
          </div>
        </div>

        {/* Price Baseline & Action CTA */}
        <div className="pt-3 border-t border-zinc-100 flex items-center justify-between gap-3">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-base font-semibold font-mono tabular-nums text-zinc-950">
                {formatPrice(currentPrice, product.currency || 'USD')}
              </span>
              {(product.currency || 'USD') === 'BDT' && currency !== 'BDT' && (
                <span className="text-[11px] font-mono tabular-nums text-zinc-500">
                  (৳{Math.round(currentPrice).toLocaleString()})
                </span>
              )}
              {hasDiscount && (
                <span className="text-xs font-mono tabular-nums text-zinc-400 line-through">
                  {formatPrice(product.original_price, product.currency || 'USD')}
                </span>
              )}
            </div>
            {hasDiscount && (
              <span className="text-xs font-medium text-[#A68218]">
                {tr(language, `Save ${product.discount_percentage}%`, `ছাড় ${product.discount_percentage}%`)}
              </span>
            )}
          </div>

          {safeAffiliateUrl ? (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => navigate({ page: 'product', productId: product.id })}
                className="px-2.5 py-2 border border-zinc-300 hover:border-zinc-900 text-zinc-800 text-xs font-semibold transition-colors whitespace-nowrap"
              >
                {tr(language, 'Details', 'বিস্তারিত')}
              </button>
              <a
                href={safeAffiliateUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={trackAffiliateClick}
                className="px-3 py-2 bg-[#C9A227] hover:bg-[#E4C76B] text-black text-xs font-semibold transition-colors whitespace-nowrap inline-flex items-center gap-1"
              >
                <span>{tr(language, 'Buy Now', 'এখনই কিনুন')}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => navigate({ page: 'product', productId: product.id })}
              className="px-3.5 py-2 bg-black hover:bg-[#C9A227] hover:text-black text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              {t(language, 'viewDetails')}
            </button>
          )}
        </div>
      </div>
    </article>
  );
});
