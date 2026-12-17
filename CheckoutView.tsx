import React, { useState, useEffect } from 'react';
import { ShieldCheck, Printer, CheckCircle2, Tag, MapPin, Lock, Copy, Check, X } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import type { CustomerAddress, PaymentMethod } from '../types.ts';
import { SmartImage } from './SmartImage.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { BrandWordmark } from './BrandWordmark.tsx';
import {
  BD_DIVISIONS,
  BD_DISTRICTS,
  DELIVERY_COUNTRIES,
  tr,
  translateOrderStatus,
  translatePaymentStatus,
  translateAddressLabel,
  translatePaymentGatewayName,
  translatePaymentInstructions,
  translateShippingZoneName,
  translateEstimatedDelivery,
  translateApiMessage,
  translateColorName,
  formatDetailedAddress,
} from '../i18n.ts';
import { getLocalizedProductContent } from '../utils/productText.ts';

const EMPTY_ADDRESS: CustomerAddress = {
  label: 'Home',
  is_default: true,
  full_name: '',
  mobile: '',
  alt_phone: '',
  email: '',
  country: 'Bangladesh',
  division: '',
  district: '',
  upazila: '',
  thana: '',
  post_office: '',
  union_name: '',
  municipality: '',
  city: '',
  village: '',
  area: '',
  road_number: '',
  house_number: '',
  apartment_number: '',
  floor_number: '',
  state_province: '',
  street_address: '',
  postal_code: '',
  landmark: '',
  instructions: '',
};

const CHECKOUT_DRAFT_KEY = 'shopnexa_checkout_draft_v1';
const SAVED_GUEST_ADDRESS_KEY = 'shopnexa_saved_guest_address_v1';

interface CheckoutDraft {
  address?: Partial<CustomerAddress>;
  paymentMethod?: PaymentMethod;
  transactionId?: string;
  couponCode?: string;
  orderNotes?: string;
}

function loadCheckoutDraft(): CheckoutDraft | null {
  try {
    const raw = localStorage.getItem(CHECKOUT_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as CheckoutDraft) : null;
  } catch {
    return null;
  }
}

function loadSavedGuestAddress(): Partial<CustomerAddress> | null {
  try {
    const raw = localStorage.getItem(SAVED_GUEST_ADDRESS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Partial<CustomerAddress>) : null;
  } catch {
    return null;
  }
}

export function CheckoutView() {
  const {
    language,
    detectedCountry,
    cart,
    user,
    authToken,
    setCustomerSession,
    paymentSettings,
    formatPrice,
    toBaseUsd,
    clearCart,
    refreshStore,
    navigate,
    lastCompletedOrder,
    setLastCompletedOrder,
    showToast,
  } = useStore();

  const defaultCountry = DELIVERY_COUNTRIES.some((c) => c.value === detectedCountry)
    ? detectedCountry
    : 'International';

  const [initialDraft] = useState<CheckoutDraft | null>(() => loadCheckoutDraft());
  const [savedGuestAddress] = useState<Partial<CustomerAddress> | null>(() => loadSavedGuestAddress());
  const [savedAddresses, setSavedAddresses] = useState<CustomerAddress[]>([]);
  const [address, setAddress] = useState<CustomerAddress>(() => ({
    ...EMPTY_ADDRESS,
    country: defaultCountry,
    division: '',
    district: '',
    full_name: user?.name || '',
    mobile: user?.phone || '',
    email: '',
    ...(savedGuestAddress || {}),
    ...(initialDraft?.address || {}),
  }));
  const [saveAddressToAccount, setSaveAddressToAccount] = useState(true);
  const [saveGuestLocally, setSaveGuestLocally] = useState(true);
  const [registerAtCheckout, setRegisterAtCheckout] = useState(false);
  const [registerEmail, setRegisterEmail] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');
  const [showOptionalRegisterBox, setShowOptionalRegisterBox] = useState(true);
  const [showPostOrderRegisterBox, setShowPostOrderRegisterBox] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(() => initialDraft?.paymentMethod || 'cod');
  const [transactionId, setTransactionId] = useState(() => initialDraft?.transactionId || '');
  const [couponCode, setCouponCode] = useState(() => initialDraft?.couponCode || '');
  const [appliedDiscount, setAppliedDiscount] = useState<{ code: string; amount: number } | null>(null);
  const [shippingQuote, setShippingQuote] = useState<{
    shipping_charge: number;
    estimated_days: string;
    zone_name: string;
  }>({ shipping_charge: 0, estimated_days: '2–5 Business Days', zone_name: 'Standard' });
  const [orderNotes, setOrderNotes] = useState(() => initialDraft?.orderNotes || '');
  const [submitting, setSubmitting] = useState(false);
  const [copiedWallet, setCopiedWallet] = useState(false);

  // Auto-save form draft continuously so customers never lose progress even if they switch apps/tabs to check district/address
  useEffect(() => {
    try {
      const payload: CheckoutDraft = {
        address,
        paymentMethod,
        transactionId,
        couponCode,
        orderNotes,
      };
      localStorage.setItem(CHECKOUT_DRAFT_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  }, [address, paymentMethod, transactionId, couponCode, orderNotes]);

  useEffect(() => {
    if (authToken) {
      fetch('/api/addresses', { headers: { Authorization: `Bearer ${authToken}` } })
        .then((r) => (r.ok ? r.json() : []))
        .then((list: CustomerAddress[]) => {
          setSavedAddresses(list);
          const def = list.find((a) => a.is_default) || list[0];
          if (def) {
            setAddress((prev) => {
              const hasTypedInput = Boolean(
                prev.full_name?.trim() ||
                  prev.mobile?.trim() ||
                  prev.district?.trim() ||
                  prev.upazila?.trim() ||
                  prev.area?.trim() ||
                  prev.street_address?.trim()
              );
              return hasTypedInput ? prev : { ...EMPTY_ADDRESS, ...def, email: '' };
            });
          }
        })
        .catch(() => {});
    }
  }, [authToken]);

  const getCartItemUnitPrice = (item: (typeof cart)[number]) => {
    const varPrice = item.selected_variation && item.selected_variation.price > 0 ? item.selected_variation.price : 0;
    const sizePrice =
      item.selected_size && item.selected_size.price_override && item.selected_size.price_override > 0
        ? item.selected_size.price_override
        : 0;
    const colorPrice =
      item.selected_color && item.selected_color.price_override && item.selected_color.price_override > 0
        ? item.selected_color.price_override
        : 0;
    const basePrice = item.product.sale_price > 0 ? item.product.sale_price : item.product.selling_price;
    return varPrice || sizePrice || colorPrice || basePrice;
  };

  const subtotal = cart.reduce((sum, item) => {
    const unit = getCartItemUnitPrice(item);
    return sum + toBaseUsd(unit * item.quantity, item.product.currency || 'USD');
  }, 0);

  useEffect(() => {
    fetch('/api/shipping/calculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        country: address.country,
        district: address.district,
        area: address.area,
        subtotal,
        items: cart.map((i) => ({ product_id: i.product_id, quantity: i.quantity })),
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setShippingQuote(data);
      })
      .catch(() => {});
  }, [address.country, address.district, address.area, subtotal, cart]);

  const isBangladesh = address.country.toLowerCase() === 'bangladesh';

  const availableGateways = paymentSettings.filter((g) => {
    if (!g.is_enabled) return false;
    if (isBangladesh) return ['bkash', 'nagad', 'cod'].includes(g.gateway);
    return g.gateway === 'international_card';
  });

  useEffect(() => {
    if (availableGateways.length > 0 && !availableGateways.some((g) => g.gateway === paymentMethod)) {
      setPaymentMethod(availableGateways[0].gateway);
    }
  }, [isBangladesh, availableGateways, paymentMethod]);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode.trim()) return;
    const res = await fetch('/api/coupons/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: couponCode.trim(), subtotal }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(translateApiMessage(data.error, language) || tr(language, 'Invalid coupon', 'সঠিক কুপন কোড নয়'), 'error');
      setAppliedDiscount(null);
      return;
    }
    setAppliedDiscount({ code: data.code, amount: data.discount_amount });
    showToast(
      tr(language, `Coupon ${data.code} applied`, `কুপন ${data.code} সফলভাবে প্রয়োগ হয়েছে`),
      'success'
    );
  };

  const discountAmount = appliedDiscount ? Math.min(subtotal, appliedDiscount.amount) : 0;
  const finalTotal = Math.max(0, subtotal - discountAmount + shippingQuote.shipping_charge);

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;

    const ownCartItems = cart.filter((i) => i.product.product_type === 'own');
    if (ownCartItems.length !== cart.length || ownCartItems.length === 0) {
      showToast(
        tr(
          language,
          'Partner products must be purchased via the Buy Now link and cannot use direct cart checkout.',
          'পার্টনার পণ্য সরাসরি বাই নাও বাটনের মাধ্যমে কিনতে হবে, কার্ট চেকআউটে নয়।'
        ),
        'error'
      );
      return;
    }

    setSubmitting(true);
    try {
      let activeToken = authToken;
      let activeEmail = '';

      if (!activeToken && registerAtCheckout) {
        const cleanEmail = registerEmail.trim().toLowerCase();
        if (!cleanEmail || !cleanEmail.includes('@') || registerPassword.length < 6) {
          showToast(
            tr(
              language,
              'Enter a valid email and password (min 6 characters) to register, or uncheck Register to buy as Guest.',
              'রেজিস্টার করতে সঠিক ইমেইল ও কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন, অথবা টিক সরিয়ে রেজিস্টার ছাড়াই অর্ডার করুন।'
            ),
            'error'
          );
          return;
        }

        const regRes = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: address.full_name.trim(),
            email: cleanEmail,
            phone: address.mobile.trim(),
            password: registerPassword,
          }),
        });
        const regData = await regRes.json();
        if (!regRes.ok) {
          showToast(
            translateApiMessage(regData.error, language) ||
              tr(
                language,
                'Could not register account. Uncheck Register to buy without an account.',
                'রেজিস্টার করা যায়নি। টিক সরিয়ে রেজিস্টার ছাড়াই সরাসরি অর্ডার করতে পারবেন।'
              ),
            'error'
          );
          return;
        }
        activeToken = regData.token;
        activeEmail = cleanEmail;
        setCustomerSession(regData.token, regData.user);
      }

      if (saveGuestLocally) {
        try {
          localStorage.setItem(SAVED_GUEST_ADDRESS_KEY, JSON.stringify({ ...address, id: undefined }));
        } catch {
          // ignore storage errors
        }
      }

      if (activeToken && saveAddressToAccount && !address.id) {
        await fetch('/api/addresses', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${activeToken}`,
          },
          body: JSON.stringify(address),
        }).catch(() => {});
      }

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {}),
        },
        body: JSON.stringify({
          address: { ...address, email: activeEmail },
          payment_method: paymentMethod,
          transaction_id: transactionId.trim(),
          coupon_code: appliedDiscount?.code || '',
          notes: orderNotes,
          items: cart.map((i) => ({
            product_id: i.product_id,
            color_id: i.color_id,
            size_id: i.size_id,
            variation_id: i.variation_id,
            quantity: i.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(translateApiMessage(data.error, language) || tr(language, 'Checkout failed', 'অর্ডার সম্পন্ন করা যায়নি'), 'error');
        return;
      }

      setLastCompletedOrder(data.order);
      clearCart();
      try {
        localStorage.removeItem(CHECKOUT_DRAFT_KEY);
      } catch {
        // ignore storage errors
      }
      await refreshStore(true);
      showToast(
        tr(
          language,
          `Order ${data.order.order_number} placed successfully`,
          `অর্ডার ${data.order.order_number} সফলভাবে সম্পন্ন হয়েছে!`
        ),
        'success'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (lastCompletedOrder && cart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10 sm:py-12 space-y-6 text-zinc-900">
        <div className="rounded-2xl border border-[#11245C]/20 bg-[#11245C] text-white p-7 space-y-3 shadow-md">
          <div className="flex items-center gap-3 text-white">
            <CheckCircle2 className="w-7 h-7 text-emerald-400 shrink-0" />
            <div>
              <p className="text-xs font-bold tracking-wide text-blue-200">
                {tr(language, 'ORDER CONFIRMATION', 'অর্ডার নিশ্চিতকরণ')}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
                {tr(language, 'Order', 'অর্ডার')} {lastCompletedOrder.order_number}
              </h1>
            </div>
          </div>
          <p className="text-sm text-blue-100">
            {tr(language, 'Status:', 'অবস্থা:')}{' '}
            <span className="font-semibold text-white">
              {translateOrderStatus(lastCompletedOrder.order_status, language)}
            </span>{' '}
            · {tr(language, 'Payment:', 'পেমেন্ট:')}{' '}
            <span className="font-semibold text-white">
              {translatePaymentGatewayName(lastCompletedOrder.payment_method, lastCompletedOrder.payment_method, language)}
            </span>{' '}
            ({translatePaymentStatus(lastCompletedOrder.payment_status, language)})
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200 p-6 sm:p-8 space-y-6 bg-white text-zinc-900 shadow-sm">
          <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-zinc-950">
                {tr(language, 'Order Invoice', 'অর্ডার ইনভয়েস / রসিদ')}
              </h2>
              <p className="text-xs text-zinc-500 font-mono">{lastCompletedOrder.created_at}</p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-full border border-zinc-300 text-zinc-700 text-xs font-semibold flex items-center gap-2 hover:border-[#11245C] hover:bg-[#11245C] hover:text-white transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>{tr(language, 'Print Invoice', 'ইনভয়েস প্রিন্ট করুন')}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
            <div className="space-y-1">
              <p className="font-bold text-[#11245C]">{tr(language, 'Customer', 'ক্রেতার তথ্য')}</p>
              <p className="font-semibold text-zinc-950">{lastCompletedOrder.customer_name}</p>
              <p className="text-zinc-600">{lastCompletedOrder.customer_phone}</p>
              {lastCompletedOrder.customer_email ? (
                <p className="text-zinc-600">{lastCompletedOrder.customer_email}</p>
              ) : null}
            </div>
            <div className="space-y-1">
              <p className="font-bold text-[#11245C]">{tr(language, 'Delivery Address', 'ডেলিভারির ঠিকানা')}</p>
              <p className="text-zinc-700 leading-relaxed">
                {formatDetailedAddress(lastCompletedOrder.address, language)}
              </p>
              {lastCompletedOrder.address?.landmark && (
                <p className="text-zinc-500">
                  {tr(language, 'Landmark:', 'পরিচিত স্থান:')} {lastCompletedOrder.address.landmark}
                </p>
              )}
              <p className="text-zinc-500">
                {tr(language, 'Estimated Delivery:', 'সম্ভাব্য ডেলিভারি:')} {translateEstimatedDelivery(lastCompletedOrder.estimated_delivery, language)}
              </p>
            </div>
          </div>

          <div className="border-t border-zinc-200 pt-4 space-y-3">
            {lastCompletedOrder.items.map((item) => (
              <div key={item.id} className="flex items-center justify-between text-xs py-2 border-b border-zinc-100">
                <div>
                  <p className="font-semibold text-zinc-950">{item.product_name}</p>
                  <p className="text-zinc-500">
                    {tr(language, 'Qty', 'পরিমাণ')} {item.quantity} ·{' '}
                    {[item.color_name, item.size_label, item.model_name].filter(Boolean).join(' / ')}
                  </p>
                </div>
                <span className="font-mono tabular-nums font-semibold text-zinc-950">{formatPrice(item.line_total)}</span>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 text-xs pt-2">
            <div className="flex justify-between text-zinc-600">
              <span>{tr(language, 'Subtotal', 'উপমোট')}</span>
              <span className="font-mono tabular-nums">{formatPrice(lastCompletedOrder.subtotal)}</span>
            </div>
            {lastCompletedOrder.discount_amount > 0 && (
              <div className="flex justify-between text-emerald-700 font-medium">
                <span>
                  {tr(language, 'Discount', 'ছাড়')} ({lastCompletedOrder.coupon_code})
                </span>
                <span className="font-mono tabular-nums">-{formatPrice(lastCompletedOrder.discount_amount)}</span>
              </div>
            )}
            <div className="flex justify-between text-zinc-600">
              <span>{tr(language, 'Shipping', 'ডেলিভারি চার্জ')}</span>
              <span className="font-mono tabular-nums">{formatPrice(lastCompletedOrder.shipping_charge)}</span>
            </div>
            <div className="flex justify-between text-base font-bold text-zinc-950 pt-2 border-t border-zinc-200">
              <span>{tr(language, 'Final Total', 'সর্বমোট মূল্য')}</span>
              <span className="font-mono tabular-nums text-[#11245C]">{formatPrice(lastCompletedOrder.final_total)}</span>
            </div>
          </div>

          {!authToken && showPostOrderRegisterBox && (
            <div className="relative rounded-xl bg-emerald-50/70 text-zinc-900 border border-emerald-200 p-4 pr-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowPostOrderRegisterBox(false)}
                aria-label={tr(language, 'Close', 'বন্ধ করুন')}
                className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-white/90 hover:bg-white border border-emerald-200 flex items-center justify-center text-zinc-500 hover:text-zinc-900 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-emerald-800">
                  {tr(language, 'SAVE ACCOUNT FOR LIFETIME QUICK BUY', 'আজীবন সহজ কেনাকাটার জন্য ঐচ্ছিক রেজিস্ট্রেশন')}
                </p>
                <p className="text-xs text-zinc-700">
                  {tr(
                    language,
                    'Register once (optional) to save your account & order history forever for one-tap future purchases.',
                    'একবার রেজিস্টার করে সেভ রাখলে ভবিষ্যতে কোনো ঝামেলা ছাড়াই আজীবন প্রোডাক্ট কিনতে ও অর্ডার ট্র্যাক করতে পারবেন।'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate({ page: 'account' })}
                className="px-4 py-2 rounded-lg bg-[#11245C] hover:bg-[#1B3A8A] text-white text-xs font-semibold shrink-0 transition-colors"
              >
                {tr(language, 'Register & Save', 'রেজিস্টার করুন')}
              </button>
            </div>
          )}

          <div className="rounded-xl bg-[#F5F7FA] text-zinc-900 border border-zinc-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-bold tracking-wide text-[#11245C]">
                {tr(language, 'BUYER EXCLUSIVE ACCESS', 'ক্রেতা অ্যাপ')}
              </p>
              <p className="text-[13px] text-zinc-600">
                <BrandWordmark
                  surface="light"
                  text={tr(
                    language,
                    'Download the SHOPNEXA ROBI HUB Buyer App to browse products and track your order in one tap.',
                    'সহজেই পণ্য দেখতে ও অর্ডার ট্র্যাক করতে SHOPNEXA ROBI HUB অ্যাপটি ডাউনলোড করুন।'
                  )}
                />
              </p>
            </div>
            <PWAInstallButton variant="banner" label={tr(language, 'Download SHOPNEXA ROBI HUB App', 'অ্যাপ ডাউনলোড করুন')} />
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setLastCompletedOrder(null);
                navigate({ page: 'shop', filter: 'own' });
              }}
              className="px-6 py-2.5 rounded-full bg-[#11245C] hover:bg-[#1B3A8A] text-white text-xs font-semibold transition-colors"
            >
              {tr(language, 'Continue Shopping', 'আরও কেনাকাটা করুন')}
            </button>
            <button
              type="button"
              onClick={() => navigate({ page: 'track', orderNumber: lastCompletedOrder.order_number })}
              className="px-6 py-2.5 rounded-full border border-zinc-300 hover:border-[#11245C] text-zinc-800 text-xs font-semibold transition-colors"
            >
              {tr(language, 'Track Order', 'অর্ডার ট্র্যাক করুন')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4 text-zinc-900">
        <h1 className="font-display text-3xl font-bold text-zinc-950">
          {tr(language, 'Direct Checkout', 'সরাসরি চেকআউট')}
        </h1>
        <p className="text-sm text-zinc-600">
          {tr(language, 'Your cart has no direct-selling items to check out.', 'চেকআউট করার জন্য আপনার কার্টে কোনো পণ্য নেই।')}
        </p>
        <button
          type="button"
          onClick={() => navigate({ page: 'shop', filter: 'own' })}
          className="px-7 py-3 rounded-full bg-[#11245C] hover:bg-[#1B3A8A] text-white text-xs font-semibold transition-colors"
        >
          {tr(language, 'Browse Own Products', 'সকল পণ্য দেখুন')}
        </button>
      </div>
    );
  }

  const selectedGatewayMeta = availableGateways.find((g) => g.gateway === paymentMethod);
  const inputCls =
    'w-full rounded-lg bg-zinc-50 border border-zinc-300 px-3 py-2.5 text-zinc-950 placeholder:text-zinc-400 focus:bg-white focus:border-[#11245C] focus:outline-none';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 text-zinc-900">
      <div className="border-b border-zinc-200 pb-5 mb-8">
        <p className="text-xs font-bold tracking-[0.18em] text-[#11245C]">
          {tr(language, 'DIRECT CHECKOUT', 'সরাসরি অর্ডার ও চেকআউট')}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-zinc-950 mt-1">
          {tr(language, 'Delivery Address & Payment', 'বিস্তারিত ডেলিভারি ঠিকানা ও পেমেন্ট')}
        </h1>
        {!authToken && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-3 py-1">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>
              {tr(
                language,
                'Guest Checkout Active — No registration or login required to buy',
                'রেজিস্ট্রেশন বা লগইন ছাড়াই সরাসরি অর্ডার করতে পারবেন'
              )}
            </span>
          </p>
        )}
      </div>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left 7 cols: Personal Info, Dynamic Address, Payment */}
        <div className="lg:col-span-7 space-y-6">
          {savedAddresses.length > 0 && (
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-3 shadow-sm">
              <div className="flex items-center gap-2 text-xs font-bold text-zinc-950">
                <MapPin className="w-4 h-4 text-[#11245C]" />
                <span>{tr(language, 'Choose Saved Address', 'সংরক্ষিত ঠিকানা বেছে নিন')}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {savedAddresses.map((sa) => (
                  <button
                    key={sa.id}
                    type="button"
                    onClick={() => setAddress({ ...EMPTY_ADDRESS, ...sa })}
                    className={`p-3 rounded-xl border text-left text-xs transition-colors ${
                      address.id === sa.id
                        ? 'border-[#11245C] bg-[#11245C]/5 text-zinc-950 ring-1 ring-[#11245C]'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-[#11245C]'
                    }`}
                  >
                    <p className="font-semibold text-zinc-950">
                      {translateAddressLabel(sa.label, language)} — {sa.full_name}
                    </p>
                    <p className="text-zinc-500 mt-0.5 line-clamp-2">
                      {formatDetailedAddress(sa, language)}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Optional Register / Save Box — Always visible for Guest buyers, dismissible with X */}
          {!authToken && showOptionalRegisterBox && (
            <div className="relative rounded-2xl border border-[#11245C]/20 bg-[#F8FAFC] p-4 sm:p-5 space-y-3 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-2 pr-8">
                <div>
                  <p className="text-xs font-bold text-[#11245C]">
                    {tr(
                      language,
                      'Buy Without Registering — Or Save Account (Optional)',
                      'রেজিস্ট্রেশন ছাড়াই কিনুন — চাইলে নিচে সেভ ও রেজিস্টার করুন (ঐচ্ছিক)'
                    )}
                  </p>
                  <p className="text-[11px] text-zinc-600 mt-0.5">
                    {tr(
                      language,
                      'Registration is not required. Save your details once and buy anytime for life!',
                      'কেনাকাটার জন্য রেজিস্টার করা বাধ্যতামূলক নয়। চাইলে একবার সেভ ও রেজিস্টার করে রাখলে আজীবন সহজেই প্রোডাক্ট কিনতে পারবেন।'
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate({ page: 'account' })}
                  className="px-3 py-1.5 rounded-lg border border-[#11245C]/30 bg-white hover:bg-[#11245C] hover:text-white text-[#11245C] text-[11px] font-bold transition-colors shrink-0"
                >
                  {tr(language, 'Login / Register', 'রেজিস্টার / লগইন')}
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setRegisterAtCheckout(false);
                  setShowOptionalRegisterBox(false);
                }}
                aria-label={tr(language, 'Close', 'বন্ধ করুন')}
                className="absolute top-3 right-3 w-7 h-7 rounded-full bg-white hover:bg-zinc-100 border border-zinc-200 flex items-center justify-center text-zinc-500 hover:text-zinc-900 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>

              {/* Two small square checkbox option boxes side-by-side */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <label
                  className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors ${
                    saveGuestLocally
                      ? 'bg-white border-[#11245C] shadow-xs'
                      : 'bg-white/70 border-zinc-200 hover:border-zinc-300'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={saveGuestLocally}
                    onChange={(e) => setSaveGuestLocally(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded-sm accent-[#11245C] shrink-0 cursor-pointer"
                  />
                  <span className="leading-snug">
                    <span className="block font-bold text-zinc-900">
                      {tr(language, 'Save Details for Future Orders', 'ঠিকানা ও তথ্য সেভ রাখুন')}
                    </span>
                    <span className="block text-[11px] text-zinc-500 mt-0.5">
                      {tr(language, 'No registration needed — auto-fills next time', 'রেজিস্টার ছাড়াই পরেরবার অটো পূরণ থাকবে')}
                    </span>
                  </span>
                </label>

                <label
                  className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-colors ${
                    registerAtCheckout
                      ? 'bg-white border-[#11245C] shadow-xs'
                      : 'bg-white/70 border-zinc-200 hover:border-zinc-300'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={registerAtCheckout}
                    onChange={(e) => setRegisterAtCheckout(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded-sm accent-[#11245C] shrink-0 cursor-pointer"
                  />
                  <span className="leading-snug">
                    <span className="block font-bold text-zinc-900">
                      {tr(language, 'Register & Save Account (Optional)', 'রেজিস্টার করে অ্যাকাউন্ট সেভ রাখুন')}
                    </span>
                    <span className="block text-[11px] text-zinc-500 mt-0.5">
                      {tr(language, 'Keep account saved for lifetime shopping', 'সেভ রাখলে আজীবন এক ক্লিকে কিনতে পারবেন')}
                    </span>
                  </span>
                </label>
              </div>

              {registerAtCheckout && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-zinc-200 text-xs">
                  <div>
                    <label className="block font-medium text-zinc-700 mb-1">
                      {tr(language, 'Email for Account *', 'অ্যাকাউন্টের জন্য ইমেইল *')}
                    </label>
                    <input
                      type="email"
                      required={registerAtCheckout}
                      value={registerEmail}
                      onChange={(e) => setRegisterEmail(e.target.value)}
                      placeholder="you@example.com"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-zinc-700 mb-1">
                      {tr(language, 'Create Password (min 6 chars) *', 'পাসওয়ার্ড দিন (কমপক্ষে ৬ অক্ষর) *')}
                    </label>
                    <input
                      type="password"
                      required={registerAtCheckout}
                      minLength={6}
                      value={registerPassword}
                      onChange={(e) => setRegisterPassword(e.target.value)}
                      placeholder="••••••"
                      className={inputCls}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Personal Information */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 space-y-4 shadow-sm">
            <h2 className="text-sm font-bold text-[#11245C] uppercase tracking-wider">
              {tr(language, '1. Personal Information', '১. ব্যক্তিগত তথ্য')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-medium text-zinc-700 mb-1">
                  {tr(language, 'Full Name *', 'সম্পূর্ণ নাম *')}
                </label>
                <input
                  type="text"
                  required
                  value={address.full_name}
                  onChange={(e) => setAddress({ ...address, id: undefined, full_name: e.target.value })}
                  placeholder={tr(language, 'Enter your full name', 'আপনার পুরো নাম লিখুন')}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block font-medium text-zinc-700 mb-1">
                  {isBangladesh
                    ? tr(language, 'Mobile Number *', 'মোবাইল নম্বর *')
                    : tr(language, 'Phone Number with Country Code *', 'দেশের কোডসহ ফোন নম্বর *')}
                </label>
                <input
                  type="tel"
                  required
                  value={address.mobile}
                  onChange={(e) => setAddress({ ...address, id: undefined, mobile: e.target.value })}
                  placeholder={isBangladesh ? '01XXXXXXXXX' : '+1 555-0199'}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-zinc-700 mb-1">
                  {tr(language, 'Alternative Phone Number (Optional)', 'বিকল্প মোবাইল নম্বর (যদি থাকে)')}
                </label>
                <input
                  type="tel"
                  value={address.alt_phone}
                  onChange={(e) => setAddress({ ...address, id: undefined, alt_phone: e.target.value })}
                  placeholder={tr(language, 'Optional backup phone', 'বিকল্প নম্বর (যদি থাকে)')}
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          {/* Dynamic Delivery Address */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 space-y-4 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#11245C] uppercase tracking-wider">
                {isBangladesh
                  ? tr(language, '2. Bangladesh Detailed Delivery Address', '২. বাংলাদেশের বিস্তারিত ডেলিভারি ঠিকানা')
                  : tr(language, '2. International Delivery Address', '২. আন্তর্জাতিক ডেলিভারি ঠিকানা')}
              </h2>
              <select
                value={address.country}
                onChange={(e) => setAddress({ ...address, id: undefined, country: e.target.value })}
                className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-semibold bg-zinc-50 text-zinc-900 focus:outline-none focus:border-[#11245C]"
              >
                {DELIVERY_COUNTRIES.map((c) => (
                  <option key={c.value} value={c.value} className="bg-white text-zinc-900">
                    {language === 'bn' ? c.bn : c.en}
                  </option>
                ))}
              </select>
            </div>

            {isBangladesh ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block font-medium text-zinc-700 mb-1">
                    {tr(language, 'Division', 'বিভাগ')}
                  </label>
                  <select
                    value={address.division}
                    onChange={(e) => setAddress({ ...address, id: undefined, division: e.target.value })}
                    className={inputCls}
                  >
                    <option value="" className="bg-white text-zinc-500">
                      {tr(language, 'Select Division (Optional)', 'বিভাগ বেছে নিন (ঐচ্ছিক)')}
                    </option>
                    {BD_DIVISIONS.map((d) => (
                      <option key={d.value} value={d.value} className="bg-white text-zinc-900">
                        {language === 'bn' ? d.bn : d.en}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-zinc-700 mb-1">
                    {tr(language, 'District', 'জেলা')}
                  </label>
                  <input
                    type="text"
                    list="bd-checkout-districts"
                    value={address.district}
                    onChange={(e) => setAddress({ ...address, id: undefined, district: e.target.value })}
                    placeholder={tr(language, 'Type any district (e.g. Dhaka, Rangpur)', 'যেকোনো জেলার নাম লিখুন (যেমন: ঢাকা, রংপুর)')}
                    className={inputCls}
                  />
                  <datalist id="bd-checkout-districts">
                    {BD_DISTRICTS.map((d) => (
                      <option key={d.en} value={language === 'bn' ? d.bn : d.en}>
                        {language === 'bn' ? d.bn : d.en}
                      </option>
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block font-medium text-zinc-700 mb-1">
                    {tr(language, 'Upazila', 'উপজেলা')}
                  </label>
                  <input
                    type="text"
                    value={address.upazila}
                    onChange={(e) => setAddress({ ...address, id: undefined, upazila: e.target.value })}
                    placeholder={tr(language, 'e.g. Sadar, Pirgachha', 'যেমন: সদর, পীরগাছা')}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block font-medium text-zinc-700 mb-1">
                    {tr(language, 'Thana / Police Station', 'থানা')}
                  </label>
                  <input
                    type="text"
                    value={address.thana}
                    onChange={(e) => setAddress({ ...address, id: undefined, thana: e.target.value })}
                    placeholder={tr(language, 'e.g. Kotwali, Mirpur', 'যেমন: কোতোয়ালী, মিরপুর')}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block font-medium text-zinc-700 mb-1">
                    {tr(language, 'Post Office', 'ডাকঘর')}
                  </label>
                  <input
                    type="text"
                    value={address.post_office || ''}
                    onChange={(e) => setAddress({ ...address, id: undefined, post_office: e.target.value })}
                    placeholder={tr(language, 'Post Office name', 'ডাকঘরের নাম লিখুন')}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block font-medium text-zinc-700 mb-1">
                    {tr(language, 'Postal Code', 'পোস্টাল কোড')}
                  </label>
                  <input
                    type="text"
                    value={address.postal_code}
                    onChange={(e) => setAddress({ ...address, id: undefined, postal_code: e.target.value })}
                    placeholder={tr(language, 'e.g. 5400', 'যেমন: ৫৪০০')}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block font-medium text-zinc-700 mb-1">
                    {tr(language, 'Union', 'ইউনিয়ন')}
                  </label>
                  <input
                    type="text"
                    value={address.union_name}
                    onChange={(e) => setAddress({ ...address, id: undefined, union_name: e.target.value })}
                    placeholder={tr(language, 'Union name', 'ইউনিয়নের নাম')}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block font-medium text-zinc-700 mb-1">
                    {tr(language, 'Municipality / Pourashava', 'পৌরসভা / সিটি কর্পোরেশন')}
                  </label>
                  <input
                    type="text"
                    value={address.municipality}
                    onChange={(e) => setAddress({ ...address, id: undefined, municipality: e.target.value })}
                    placeholder={tr(language, 'Municipality / Ward', 'পৌরসভা / ওয়ার্ড নং')}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block font-medium text-zinc-700 mb-1">
                    {tr(language, 'City / Town', 'শহর / নগরী')}
                  </label>
                  <input
                    type="text"
                    value={address.city}
                    onChange={(e) => setAddress({ ...address, id: undefined, city: e.target.value })}
                    placeholder={tr(language, 'City or town name', 'শহরের নাম')}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block font-medium text-zinc-700 mb-1">
                    {tr(language, 'Village / Mohalla', 'গ্রাম / মহল্লা / পাড়া')}
                  </label>
                  <input
                    type="text"
                    value={address.village}
                    onChange={(e) => setAddress({ ...address, id: undefined, village: e.target.value })}
                    placeholder={tr(language, 'Village or para name', 'গ্রাম বা পাড়ার নাম')}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block font-medium text-zinc-700 mb-1">
                    {tr(language, 'Area / Sector / Bazar', 'এলাকা / সেক্টর / বাজার')}
                  </label>
                  <input
                    type="text"
                    value={address.area}
                    onChange={(e) => setAddress({ ...address, id: undefined, area: e.target.value })}
                    placeholder={tr(language, 'e.g. Jahaj Company More, Gulshan-2', 'যেমন: জাহাজ কোম্পানি মোড়, গুলশান-২')}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block font-medium text-zinc-700 mb-1">
                    {tr(language, 'Road Number / Name', 'রোড / সড়ক নং')}
                  </label>
                  <input
                    type="text"
                    value={address.road_number}
                    onChange={(e) => setAddress({ ...address, id: undefined, road_number: e.target.value })}
                    placeholder={tr(language, 'e.g. Road 04', 'যেমন: রোড ০৪')}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block font-medium text-zinc-700 mb-1">
                    {tr(language, 'House Number / Name', 'বাড়ি নং / নাম')}
                  </label>
                  <input
                    type="text"
                    value={address.house_number}
                    onChange={(e) => setAddress({ ...address, id: undefined, house_number: e.target.value })}
                    placeholder={tr(language, 'e.g. House 12', 'যেমন: বাড়ি ১২')}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block font-medium text-zinc-700 mb-1">
                    {tr(language, 'Apartment / Flat No.', 'ফ্ল্যাট / বাসা নং')}
                  </label>
                  <input
                    type="text"
                    value={address.apartment_number}
                    onChange={(e) => setAddress({ ...address, id: undefined, apartment_number: e.target.value })}
                    placeholder={tr(language, 'e.g. Flat 3B', 'যেমন: ফ্ল্যাট ৩বি')}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block font-medium text-zinc-700 mb-1">
                    {tr(language, 'Floor Number', 'তলা / ফ্লোর নং')}
                  </label>
                  <input
                    type="text"
                    value={address.floor_number}
                    onChange={(e) => setAddress({ ...address, id: undefined, floor_number: e.target.value })}
                    placeholder={tr(language, 'e.g. 3rd Floor', 'যেমন: ৩য় তলা')}
                    className={inputCls}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-medium text-zinc-700 mb-1">
                    {tr(language, 'Full Street / Additional Details', 'সম্পূর্ণ ঠিকানা (বিস্তারিত)')}
                  </label>
                  <input
                    type="text"
                    value={address.street_address}
                    onChange={(e) => setAddress({ ...address, id: undefined, street_address: e.target.value })}
                    placeholder={tr(language, 'Full house/village/lane details', 'বাড়ি, পাড়া ও রাস্তার বিস্তারিত বিবরণ')}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block font-medium text-zinc-700 mb-1">
                    {tr(language, 'Nearby Landmark', 'নিকটস্থ পরিচিত স্থান')}
                  </label>
                  <input
                    type="text"
                    value={address.landmark}
                    onChange={(e) => setAddress({ ...address, id: undefined, landmark: e.target.value })}
                    placeholder={tr(language, 'e.g. Beside Central Mosque / School', 'যেমন: স্কুল বা মসজিদের পাশে')}
                    className={inputCls}
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block font-medium text-zinc-700 mb-1">
                    {tr(language, 'Additional Delivery Instructions', 'ডেলিভারির জন্য বিশেষ নির্দেশনা')}
                  </label>
                  <textarea
                    rows={2}
                    value={address.instructions}
                    onChange={(e) => setAddress({ ...address, id: undefined, instructions: e.target.value })}
                    placeholder={tr(language, 'e.g. Call before arrival, deliver after 4 PM', 'যেমন: পৌঁছানোর আগে কল দিবেন')}
                    className={inputCls}
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-medium text-zinc-700 mb-1">
                    {tr(language, 'State / Province / Region', 'স্টেট / প্রদেশ')}
                  </label>
                  <input
                    type="text"
                    value={address.state_province}
                    onChange={(e) => setAddress({ ...address, id: undefined, state_province: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block font-medium text-zinc-700 mb-1">
                    {tr(language, 'City', 'শহর')}
                  </label>
                  <input
                    type="text"
                    value={address.city}
                    onChange={(e) => setAddress({ ...address, id: undefined, city: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block font-medium text-zinc-700 mb-1">
                    {tr(language, 'District (if applicable)', 'জেলা (যদি থাকে)')}
                  </label>
                  <input
                    type="text"
                    value={address.district}
                    onChange={(e) => setAddress({ ...address, id: undefined, district: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block font-medium text-zinc-700 mb-1">
                    {tr(language, 'Postal / ZIP Code', 'পোস্টাল / জিপ কোড')}
                  </label>
                  <input
                    type="text"
                    value={address.postal_code}
                    onChange={(e) => setAddress({ ...address, id: undefined, postal_code: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-medium text-zinc-700 mb-1">
                    {tr(language, 'Street Address', 'বিস্তারিত সড়ক ঠিকানা')}
                  </label>
                  <input
                    type="text"
                    value={address.street_address}
                    onChange={(e) => setAddress({ ...address, id: undefined, street_address: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block font-medium text-zinc-700 mb-1">
                    {tr(language, 'House / Apartment Number', 'বাড়ি / অ্যাপার্টমেন্ট নং')}
                  </label>
                  <input
                    type="text"
                    value={address.apartment_number}
                    onChange={(e) => setAddress({ ...address, id: undefined, apartment_number: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block font-medium text-zinc-700 mb-1">
                    {tr(language, 'Delivery Instructions', 'ডেলিভারি নির্দেশনা')}
                  </label>
                  <input
                    type="text"
                    value={address.instructions}
                    onChange={(e) => setAddress({ ...address, id: undefined, instructions: e.target.value })}
                    className={inputCls}
                  />
                </div>
              </div>
            )}

            {authToken && !address.id && (
              <label className="flex items-center gap-2 text-xs text-zinc-700 pt-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveAddressToAccount}
                  onChange={(e) => setSaveAddressToAccount(e.target.checked)}
                  className="accent-[#11245C]"
                />
                <span>
                  <BrandWordmark surface="light" text={tr(language, 'Save this delivery address to my SHOPNEXA ROBI HUB account', 'ভবিষ্যতের জন্য এই ঠিকানাটি অ্যাকাউন্টে সংরক্ষণ করুন')} />
                </span>
              </label>
            )}
          </div>

          {/* Payment Method Selection */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 space-y-4 shadow-sm">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="text-sm font-bold text-[#11245C] uppercase tracking-wider">
                {tr(language, '3. Payment Method', '৩. পেমেন্ট মাধ্যম')}
              </h2>
              <span className="text-xs text-zinc-500 flex items-center gap-1">
                <Lock className="w-3.5 h-3.5 text-[#11245C]" />
                <span>{tr(language, 'No PIN or OTP collected', 'কোনো পিন বা ওটিপি নেওয়া হয় না')}</span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {availableGateways.map((gw) => (
                <button
                  key={gw.gateway}
                  type="button"
                  onClick={() => setPaymentMethod(gw.gateway)}
                  className={`p-3.5 rounded-xl border text-left text-xs transition-colors ${
                    paymentMethod === gw.gateway
                      ? 'border-[#11245C] bg-[#11245C] text-white'
                      : 'border-zinc-200 bg-zinc-50 text-zinc-900 hover:border-[#11245C]'
                  }`}
                >
                  <p className="font-semibold">{translatePaymentGatewayName(gw.gateway, gw.display_name, language)}</p>
                  <p className={`text-xs mt-1 ${paymentMethod === gw.gateway ? 'text-blue-100 font-medium' : 'text-zinc-600'}`}>
                    {gw.gateway === 'cod'
                      ? tr(language, 'Pay on delivery', 'পণ্য হাতে পেয়ে টাকা দিন')
                      : gw.env_configured
                      ? tr(language, 'Authorized Gateway API', 'অনুমোদিত গেটওয়ে এপিআই')
                      : tr(language, 'Merchant TrxID Verification', 'মার্চেন্ট ট্রানজেকশন আইডি যাচাই')}
                  </p>
                </button>
              ))}
            </div>

            {selectedGatewayMeta && (
              <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-4 space-y-3 text-[13px]">
                <p className="text-zinc-700 leading-relaxed">
                  {translatePaymentInstructions(
                    selectedGatewayMeta.gateway,
                    selectedGatewayMeta.instructions,
                    selectedGatewayMeta.merchant_number,
                    language
                  )}
                </p>
                {selectedGatewayMeta.merchant_number && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white text-zinc-900 border border-[#11245C]/25 px-4 py-3">
                    <div>
                      <p className="text-xs uppercase tracking-wide text-[#11245C] font-bold">
                        {translatePaymentGatewayName(selectedGatewayMeta.gateway, selectedGatewayMeta.display_name, language)}{' '}
                        {tr(language, 'Number', 'নম্বর')}
                      </p>
                      <p className="font-mono text-base font-bold tracking-wider mt-0.5 text-zinc-950">
                        {selectedGatewayMeta.merchant_number}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(selectedGatewayMeta.merchant_number);
                        setCopiedWallet(true);
                        showToast(tr(language, 'Payment number copied', 'পেমেন্ট নম্বর কপি হয়েছে'), 'success');
                        setTimeout(() => setCopiedWallet(false), 2000);
                      }}
                      className="px-4 py-1.5 rounded-full bg-[#11245C] hover:bg-[#1B3A8A] text-white font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      {copiedWallet ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedWallet ? tr(language, 'Copied', 'কপি হয়েছে') : tr(language, 'Copy Number', 'নম্বর কপি করুন')}</span>
                    </button>
                  </div>
                )}
                {(paymentMethod === 'bkash' || paymentMethod === 'nagad' || paymentMethod === 'international_card') && (
                  <div>
                    <label className="block font-semibold text-zinc-950 mb-1">
                      {tr(language, 'Transaction ID / Payment Reference *', 'ট্রানজেকশন আইডি *')}
                    </label>
                    <input
                      type="text"
                      required
                      value={transactionId}
                      onChange={(e) => setTransactionId(e.target.value)}
                      placeholder={
                        paymentMethod === 'bkash'
                          ? tr(language, 'Enter bKash TrxID (never enter PIN/OTP)', 'বিকাশ ট্রানজেকশন আইডি লিখুন (কখনো পিন/ওটিপি দেবেন না)')
                          : paymentMethod === 'nagad'
                          ? tr(language, 'Enter Nagad Transaction ID (never enter PIN/OTP)', 'নগদ ট্রানজেকশন আইডি লিখুন (কখনো পিন/ওটিপি দেবেন না)')
                          : tr(language, 'Enter Gateway Reference ID', 'পেমেন্ট রেফারেন্স আইডি লিখুন')
                      }
                      className="w-full rounded-lg border border-zinc-300 bg-white text-zinc-950 placeholder:text-zinc-400 px-3 py-2.5 font-mono text-xs focus:border-[#11245C] focus:outline-none"
                    />
                  </div>
                )}
              </div>
            )}

            <div className="text-xs">
              <label className="block font-medium text-zinc-700 mb-1">
                {tr(language, 'Order Notes (Optional)', 'অর্ডার নোট (ঐচ্ছিক)')}
              </label>
              <input
                type="text"
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                placeholder={tr(language, 'Any special request for fulfillment', 'প্যাকিং বা ডেলিভারি নিয়ে কোনো বিশেষ অনুরোধ')}
                className={inputCls}
              />
            </div>
          </div>
        </div>

        {/* Right 5 cols: Complete Order Summary */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 space-y-5 sticky top-24 shadow-sm">
            <h2 className="font-display text-2xl font-bold text-zinc-950">
              {tr(language, 'Order Summary', 'অর্ডার সারাংশ')}
            </h2>

            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {cart.map((item) => {
                const unitPrice = getCartItemUnitPrice(item);
                const localizedTitle = getLocalizedProductContent(item.product, language).name;
                return (
                  <div key={item.id} className="flex gap-3 pb-3 border-b border-zinc-100 text-xs">
                    <div className="w-14 h-14 rounded-lg bg-zinc-50 border border-zinc-200 shrink-0 overflow-hidden">
                      <SmartImage
                        src={item.selected_variation?.image_url || item.selected_color?.images?.[0] || item.product.images[0]}
                        alt={localizedTitle}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-zinc-950 line-clamp-1">{localizedTitle}</p>
                      <p className="text-zinc-500 mt-0.5">
                        {[
                          item.selected_color?.name ? translateColorName(item.selected_color.name, language) : '',
                          item.selected_size?.label,
                          item.selected_variation?.model_name,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                      <p className="font-mono text-zinc-500 mt-0.5">
                        {item.quantity} × {formatPrice(unitPrice, item.product.currency || 'USD')}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums font-bold text-[#11245C]">
                      {formatPrice(unitPrice * item.quantity, item.product.currency || 'USD')}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Coupon */}
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="w-3.5 h-3.5 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  placeholder={tr(language, 'Coupon code', 'কুপন কোড লিখুন')}
                  className="w-full rounded-full bg-zinc-50 border border-zinc-300 text-zinc-950 placeholder:text-zinc-400 pl-9 pr-3 py-2 text-xs focus:bg-white focus:border-[#11245C] focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={(e) => void handleApplyCoupon(e)}
                className="px-4 py-2 rounded-full bg-zinc-100 border border-zinc-300 hover:border-[#11245C] hover:bg-[#11245C] hover:text-white text-zinc-800 text-xs font-semibold transition-colors"
              >
                {tr(language, 'Apply', 'প্রয়োগ করুন')}
              </button>
            </div>

            <div className="space-y-2 text-xs border-t border-zinc-200 pt-4">
              <div className="flex justify-between text-zinc-600">
                <span>{tr(language, 'Subtotal', 'উপমোট')}</span>
                <span className="font-mono tabular-nums font-medium text-zinc-900">{formatPrice(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>
                    {tr(language, 'Discount', 'ছাড়')} ({appliedDiscount?.code})
                  </span>
                  <span className="font-mono tabular-nums">-{formatPrice(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-zinc-600">
                <span>
                  {tr(language, 'Shipping', 'ডেলিভারি চার্জ')} ({translateShippingZoneName(shippingQuote.zone_name, language)})
                </span>
                <span className="font-mono tabular-nums font-medium text-zinc-900">
                  {shippingQuote.shipping_charge === 0
                    ? tr(language, 'Free', 'ফ্রি')
                    : formatPrice(shippingQuote.shipping_charge)}
                </span>
              </div>
              <div className="flex justify-between text-zinc-600">
                <span>{tr(language, 'Tax', 'ট্যাক্স / ভ্যাট')}</span>
                <span className="font-mono tabular-nums">{formatPrice(0)}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-zinc-950 pt-3 border-t border-zinc-200">
                <span>{tr(language, 'Final Total', 'সর্বমোট মূল্য')}</span>
                <span className="font-mono tabular-nums text-[#11245C]">{formatPrice(finalTotal)}</span>
              </div>
              <p className="text-[11px] text-zinc-500">
                {tr(language, 'Estimated Delivery:', 'সম্ভাব্য ডেলিভারি সময়:')} {translateEstimatedDelivery(shippingQuote.estimated_days, language)}
              </p>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-full bg-[#11245C] hover:bg-[#1B3A8A] text-white text-xs font-semibold tracking-wide flex items-center justify-center gap-2 transition-colors shadow-sm"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {submitting
                  ? tr(language, 'Confirming Order...', 'অর্ডার নিশ্চিত হচ্ছে...')
                  : tr(language, 'Confirm & Place Direct Order', 'অর্ডার নিশ্চিত করুন')}
              </span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

