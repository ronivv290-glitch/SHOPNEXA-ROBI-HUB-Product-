import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { tr } from '../i18n.ts';
import type { LanguageCode } from '../i18n.ts';
import orderSceneImg from '../assets/images/hero_story_order_1796034669898.jpg';
import deliverySceneImg from '../assets/images/hero_story_delivery_1796034669865.jpg';
import receivedSceneImg from '../assets/images/hero_story_received_1796034669353.jpg';

interface HeroStoryVideoProps {
  language: LanguageCode;
  brandName?: string;
}

const STORY_STEPS = [
  {
    id: 0,
    startSec: 0,
    img: orderSceneImg,
    enTitle: '01. Order via Mobile',
    bnTitle: '০১. মোবাইলে অর্ডার',
    enSub: 'Browse & place your order seamlessly on SHOPNEXA',
    bnSub: 'সহজেই মোবাইল থেকে SHOPNEXA-তে পছন্দের পণ্য অর্ডার করুন',
  },
  {
    id: 1,
    startSec: 4.0,
    img: deliverySceneImg,
    enTitle: '02. Courier Delivery',
    bnTitle: '০২. দ্রুত ডেলিভারি',
    enSub: 'Verified courier delivers straight to your doorstep',
    bnSub: 'বিশ্বস্ত ডেলিভারি ম্যান পণ্য নিয়ে আপনার দরজায় পৌঁছে দেয়',
  },
  {
    id: 2,
    startSec: 8.0,
    img: receivedSceneImg,
    enTitle: '03. Received in Hand',
    bnTitle: '০৩. হাতে পেলেন',
    enSub: 'Unbox authentic SHOPNEXA products with confidence',
    bnSub: 'নিশ্চিন্তে যাচাইকৃত আসল পণ্য নিজের হাতে বুঝে নিন',
  },
] as const;

export function HeroStoryVideo({ language, brandName = 'SHOPNEXA ROBI HUB' }: HeroStoryVideoProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [activeStep, setActiveStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [useImageFallback, setUseImageFallback] = useState(false);

  useEffect(() => {
    if (!useImageFallback || !isPlaying) return;
    const timer = setInterval(() => {
      setActiveStep((prev) => (prev + 1) % STORY_STEPS.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [useImageFallback, isPlaying]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v || useImageFallback) return;
    v.muted = true;
    const playPromise = v.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        setUseImageFallback(true);
      });
    }
  }, [useImageFallback]);

  const handleTimeUpdate = () => {
    const v = videoRef.current;
    if (!v) return;
    const t = v.currentTime;
    if (t >= 7.8) {
      if (activeStep !== 2) setActiveStep(2);
    } else if (t >= 3.9) {
      if (activeStep !== 1) setActiveStep(1);
    } else if (activeStep !== 0) {
      setActiveStep(0);
    }
  };

  const handleSelectStep = (idx: number) => {
    setActiveStep(idx);
    const v = videoRef.current;
    if (v && !useImageFallback) {
      try {
        v.currentTime = STORY_STEPS[idx].startSec;
        if (isPlaying) {
          void v.play().catch(() => {});
        }
      } catch {
        // ignore seek errors while loading
      }
    }
  };

  const handleTogglePlay = () => {
    const next = !isPlaying;
    setIsPlaying(next);
    const v = videoRef.current;
    if (v && !useImageFallback) {
      if (next) {
        void v.play().catch(() => setUseImageFallback(true));
      } else {
        v.pause();
      }
    }
  };

  const current = STORY_STEPS[activeStep] || STORY_STEPS[0];

  return (
    <div className="relative w-full h-full min-h-[290px] sm:min-h-[390px] bg-zinc-950 overflow-hidden select-none">
      {/* Real Looping Video Story (with seamless image fallback if autoplay is blocked) */}
      {!useImageFallback ? (
        <video
          ref={videoRef}
          src="/shopnexa-order-story.mp4"
          poster={orderSceneImg}
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          onTimeUpdate={handleTimeUpdate}
          onError={() => setUseImageFallback(true)}
          aria-label={tr(
            language,
            `${brandName} ordering to doorstep delivery video`,
            `${brandName} থেকে মোবাইল অর্ডার ও ডেলিভারির ভিডিও`
          )}
          className="w-full h-full min-h-[290px] sm:min-h-[390px] object-cover"
        />
      ) : (
        <div className="relative w-full h-full min-h-[290px] sm:min-h-[390px]">
          {STORY_STEPS.map((step, idx) => (
            <img
              key={step.id}
              src={step.img}
              alt={language === 'bn' ? step.bnTitle : step.enTitle}
              referrerPolicy="no-referrer"
              className={`absolute inset-0 w-full h-full object-cover transition-all duration-700 ease-out ${
                idx === activeStep ? 'opacity-100 scale-105' : 'opacity-0 scale-100'
              }`}
            />
          ))}
        </div>
      )}

      {/* Subtle Top Controls Bar */}
      <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 z-10 pointer-events-none">
        <div className="bg-zinc-950/80 backdrop-blur-sm border border-[#C9A227]/40 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-[#E4C76B]">
          {language === 'bn' ? current.bnTitle : current.enTitle}
        </div>
        <button
          type="button"
          onClick={handleTogglePlay}
          aria-label={
            isPlaying
              ? tr(language, 'Pause story video', 'ভিডিও থামান')
              : tr(language, 'Play story video', 'ভিডিও চালান')
          }
          className="pointer-events-auto p-2 bg-zinc-950/80 hover:bg-[#C9A227] text-white hover:text-black border border-zinc-700 hover:border-[#C9A227] transition-colors"
        >
          {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Measured Bottom Scrim + Story Chapters & Delivery Coverage */}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/75 to-transparent pt-14 pb-3.5 px-4 sm:px-5 space-y-2.5">
        <div>
          <p className="text-[11px] sm:text-xs font-semibold tracking-wider text-[#E4C76B]">
            {tr(language, 'ORDER TO DOORSTEP DELIVERY', 'দেশ ও বিদেশে নিরাপদ ডেলিভারি')}
          </p>
          <p className="text-xs text-zinc-100 mt-0.5 leading-relaxed">
            {language === 'bn' ? current.bnSub : current.enSub}
          </p>
        </div>

        {/* Interactive 3-Scene Step Selector */}
        <div className="grid grid-cols-3 gap-1.5 pt-1">
          {STORY_STEPS.map((step, idx) => {
            const active = idx === activeStep;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => handleSelectStep(idx)}
                className={`text-left px-2 py-1.5 border text-[10px] sm:text-[11px] font-semibold transition-colors truncate ${
                  active
                    ? 'bg-[#C9A227] border-[#C9A227] text-black'
                    : 'bg-zinc-950/80 border-zinc-700/80 text-zinc-200 hover:border-[#C9A227]'
                }`}
              >
                {language === 'bn' ? step.bnTitle : step.enTitle}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
