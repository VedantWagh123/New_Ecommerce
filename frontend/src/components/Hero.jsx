import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Play,
  Shirt,
  Tag,
  Truck,
  RotateCcw,
  ShieldCheck,
  Leaf,
  LayoutGrid,
  Award,
  Star,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { ShopContext } from '../context/ShopContext';
import { assets } from '../assets/assets';
import StoryHighlights from './StoryHighlights';
import VirtualGarmentRack from './VirtualGarmentRack';

const BENEFITS = [
  { icon: Shirt, line1: 'New Arrivals', line2: 'Fresh styles daily' },
  { icon: Tag, line1: 'Easy', line2: 'Returns' },
  { icon: ShieldCheck, line1: 'Secure', line2: 'Payments' },
  { icon: Leaf, line1: 'Sustainable', line2: 'Fashion' },
];

const SIDE_PERKS = [
  { icon: Truck, title: 'Free Shipping', sub: 'Above ₹999' },
  { icon: RotateCcw, title: 'Easy Returns', sub: 'Within 7 Days' },
  { icon: ShieldCheck, title: 'Secure Payment', sub: '100% Safe' },
];

const HERO_CATEGORIES = [
  { id: 'all', label: 'All', filterValue: null, isGrid: true },
  { id: 'men', label: 'Men', filterValue: 'Men', thumb: assets.cat_men, roundThumb: true },
  { id: 'women', label: 'Women', filterValue: 'Women', thumb: assets.cat_women, roundThumb: true },
  { id: 'kids', label: 'Kids', filterValue: 'Kids', thumb: assets.cat_kids, roundThumb: true },
  { id: 'essentials', label: 'Essentials', filterValue: 'Fashion Essentials', thumb: assets.cat_essentials },
  { id: 'footwear', label: 'Footwear', filterValue: 'Footwear', thumb: assets.cat_footwear },
  { id: 'accessories', label: 'Accessories', filterValue: 'Accessories', thumb: assets.cat_accessories },
  { id: 'jewellery', label: 'Jewellery', filterValue: 'Jewellery', thumb: assets.cat_jewellery, roundThumb: true },
  { id: 'winterwear', label: 'Winterwear', filterValue: 'Winterwear', thumb: assets.cat_winterwear, roundThumb: true },
  { id: 'sportswear', label: 'Sportswear', filterValue: 'Sportswear', thumb: assets.cat_sportswear, roundThumb: true },
  { id: 'ethnic', label: 'Ethnic Wear', filterValue: 'Ethnic Wear', thumb: assets.cat_ethnic, roundThumb: true },
];

const TRUST_STATS = [
  { icon: Award, targetNum: 500, suffix: 'K+', value: '500K+', label: 'Happy Customers' },
  { icon: Star, targetNum: 10, suffix: 'K+', value: '10K+', label: 'Premium Styles' },
  { icon: Leaf, targetNum: null, suffix: '', value: 'Sustainable', label: '& Responsible Fashion' },
];

// Synced Linen Casual Shirt variants matching male outfit sequence 0..5
const SPOTLIGHT_SHIRT_VARIANTS = [
  { image: assets.hero_shirt_thumb, shade: 'Deep Teal', swatch: '#0B534B', priceDelta: 0 },
  { image: assets.hero_shirt_thumb_1, shade: 'Terracotta Rust', swatch: '#BC4E33', priceDelta: 50 },
  { image: assets.hero_shirt_thumb_2, shade: 'Deep Navy', swatch: '#16335C', priceDelta: 100 },
  { image: assets.hero_shirt_thumb_3, shade: 'Forest Olive', swatch: '#3C603C', priceDelta: -50 },
  { image: assets.hero_shirt_thumb_4, shade: 'Burgundy Wine', swatch: '#6F2332', priceDelta: 150 },
  { image: assets.hero_shirt_thumb_5, shade: 'Espresso Brown', swatch: '#5C402E', priceDelta: 30 },
];

// Segmented clothing-only overlay layers (index 0 uses original hero_couple.png base)
const MALE_OUTFIT_LAYERS = [
  null,
  assets.hero_male_1,
  assets.hero_male_2,
  assets.hero_male_3,
  assets.hero_male_4,
  assets.hero_male_5,
];

const FEMALE_OUTFIT_LAYERS = [
  null,
  assets.hero_female_1,
  assets.hero_female_2,
  assets.hero_female_3,
  assets.hero_female_4,
  assets.hero_female_5,
];

// Alternating sequence: male cycles through 5 coordinated shirt+pant combos, then female cycles through 5 combos
const OUTFIT_SEQUENCE = [
  { male: 0, female: 0 },
  { male: 1, female: 0 },
  { male: 2, female: 0 },
  { male: 3, female: 0 },
  { male: 4, female: 0 },
  { male: 5, female: 0 },
  { male: 0, female: 1 },
  { male: 0, female: 2 },
  { male: 0, female: 3 },
  { male: 0, female: 4 },
  { male: 0, female: 5 },
];

const INITIAL_OUTFIT_HOLD_MS = 2400;
const OUTFIT_HOLD_MS = 4500;

const Hero = () => {
  const navigate = useNavigate();
  const { products, currency } = useContext(ShopContext);
  const shouldReduceMotion = Boolean(useReducedMotion());
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [sequenceIndex, setSequenceIndex] = useState(0);
  const [statCounts, setStatCounts] = useState({ customers: 0, styles: 0 });
  const [statsStarted, setStatsStarted] = useState(false);
  const [typedPrice, setTypedPrice] = useState('');
  const [isTypingPrice, setIsTypingPrice] = useState(false);
  const [isRackOpen, setIsRackOpen] = useState(false);
  const trustBandRef = useRef(null);

  // Smooth sub-pixel right-to-left category marquee state (refs avoid React re-renders per frame)
  const marqueeTrackRef = useRef(null);
  const isHoveredRef = useRef(false);
  const isDraggingRef = useRef(false);
  const dragMovedRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragStartOffsetRef = useRef(0);
  const offsetRef = useRef(0);
  const halfWidthRef = useRef(0);
  const velocityFactorRef = useRef(1);

  // Measure half track width & run silky GPU-composited right-to-left marquee continuously
  useEffect(() => {
    const track = marqueeTrackRef.current;
    if (!track) return undefined;

    const updateHalfWidth = () => {
      if (track) halfWidthRef.current = track.scrollWidth / 2;
    };
    updateHalfWidth();
    window.addEventListener('load', updateHalfWidth);
    document.fonts?.ready?.then?.(updateHalfWidth);

    let resizeObserver;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(updateHalfWidth);
      resizeObserver.observe(track);
    }

    let rafId;
    let lastTime = performance.now();
    const SPEED_PX_PER_SEC = 42; // Smooth, clearly visible editorial luxury right-to-left glide

    const tick = (now) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (halfWidthRef.current === 0) {
        updateHalfWidth();
      }

      if (!document.hidden && !isDraggingRef.current && halfWidthRef.current > 0) {
        const targetFactor = isHoveredRef.current ? 0 : 1;
        velocityFactorRef.current += (targetFactor - velocityFactorRef.current) * Math.min(1, dt * 8);

        if (velocityFactorRef.current > 0.002) {
          offsetRef.current -= SPEED_PX_PER_SEC * velocityFactorRef.current * dt;
          if (offsetRef.current <= -halfWidthRef.current) {
            offsetRef.current += halfWidthRef.current;
          }
          track.style.transform = `translate3d(${offsetRef.current}px, 0, 0)`;
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('load', updateHalfWidth);
      resizeObserver?.disconnect();
    };
  }, []);

  const wrapOffset = (val) => {
    const hw = halfWidthRef.current;
    if (hw <= 0) return val;
    let wrapped = val % hw;
    if (wrapped > 0) wrapped -= hw;
    return wrapped;
  };

  const nudgeMarquee = (deltaPx) => {
    const track = marqueeTrackRef.current;
    if (!track) return;
    if (halfWidthRef.current === 0) {
      halfWidthRef.current = track.scrollWidth / 2;
    }
    offsetRef.current = wrapOffset(offsetRef.current + deltaPx);
    track.style.transform = `translate3d(${offsetRef.current}px, 0, 0)`;
  };

  const handleMarqueePointerDown = (e) => {
    if (e.button > 0) return;
    isDraggingRef.current = true;
    dragMovedRef.current = false;
    dragStartXRef.current = e.clientX;
    dragStartOffsetRef.current = offsetRef.current;
  };

  const handleMarqueePointerMove = (e) => {
    if (!isDraggingRef.current || !marqueeTrackRef.current) return;
    const dx = e.clientX - dragStartXRef.current;
    if (Math.abs(dx) > 5) dragMovedRef.current = true;
    offsetRef.current = wrapOffset(dragStartOffsetRef.current + dx);
    marqueeTrackRef.current.style.transform = `translate3d(${offsetRef.current}px, 0, 0)`;
  };

  const handleMarqueePointerEnd = () => {
    isDraggingRef.current = false;
  };

  const handleMarqueeWheel = (e) => {
    if (!marqueeTrackRef.current) return;
    const rawDelta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (rawDelta !== 0) {
      e.preventDefault();
      offsetRef.current = wrapOffset(offsetRef.current - rawDelta);
      marqueeTrackRef.current.style.transform = `translate3d(${offsetRef.current}px, 0, 0)`;
    }
  };

  // Staggered post-load preloading of outfit overlays + spotlight shirt variants (zero initial load contention)
  useEffect(() => {
    const preloadQueue = [
      MALE_OUTFIT_LAYERS[1],
      SPOTLIGHT_SHIRT_VARIANTS[1]?.image,
      MALE_OUTFIT_LAYERS[2],
      SPOTLIGHT_SHIRT_VARIANTS[2]?.image,
      MALE_OUTFIT_LAYERS[3],
      SPOTLIGHT_SHIRT_VARIANTS[3]?.image,
      MALE_OUTFIT_LAYERS[4],
      SPOTLIGHT_SHIRT_VARIANTS[4]?.image,
      MALE_OUTFIT_LAYERS[5],
      SPOTLIGHT_SHIRT_VARIANTS[5]?.image,
      ...FEMALE_OUTFIT_LAYERS.slice(1),
    ].filter(Boolean);

    const timerIds = [];
    const scheduleStaggeredPreload = () => {
      preloadQueue.forEach((src, i) => {
        const tid = window.setTimeout(() => {
          if (document.hidden) return;
          const img = new window.Image();
          img.decoding = 'async';
          img.src = src;
        }, i * 320);
        timerIds.push(tid);
      });
    };

    const onWindowLoad = () => {
      const kickId = window.setTimeout(scheduleStaggeredPreload, 250);
      timerIds.push(kickId);
    };

    if (document.readyState === 'complete') {
      onWindowLoad();
    } else {
      window.addEventListener('load', onWindowLoad, { once: true });
    }

    let intervalId;
    const startDelayId = window.setTimeout(() => {
      if (!document.hidden) {
        setSequenceIndex((prev) => (prev + 1) % OUTFIT_SEQUENCE.length);
      }
      intervalId = window.setInterval(() => {
        if (document.hidden) return;
        setSequenceIndex((prev) => (prev + 1) % OUTFIT_SEQUENCE.length);
      }, OUTFIT_HOLD_MS);
    }, INITIAL_OUTFIT_HOLD_MS);

    return () => {
      window.removeEventListener('load', onWindowLoad);
      timerIds.forEach((tid) => window.clearTimeout(tid));
      window.clearTimeout(startDelayId);
      if (intervalId) window.clearInterval(intervalId);
    };
  }, []);

  const activeLooks = OUTFIT_SEQUENCE[sequenceIndex];
  const prevLooks = OUTFIT_SEQUENCE[(sequenceIndex - 1 + OUTFIT_SEQUENCE.length) % OUTFIT_SEQUENCE.length];
  const nextLooks = OUTFIT_SEQUENCE[(sequenceIndex + 1) % OUTFIT_SEQUENCE.length];
  const mountedMaleLayers = new Set([activeLooks.male, prevLooks.male, nextLooks.male]);
  const mountedFemaleLayers = new Set([activeLooks.female, prevLooks.female, nextLooks.female]);

  // Connect Floating Product Spotlight to real catalog product data & navigation
  const spotlight = useMemo(() => {
    const linenMatch = products.find((p) => /linen/i.test(p?.name || ''));
    const shirtMatch = products.find(
      (p) => /shirt/i.test(p?.name || '') || (p?.subCategory === 'Topwear' && p?.category?.includes?.('Men'))
    );
    const bestsellerMatch = products.find((p) => p?.bestseller);
    const actionTarget = linenMatch || shirtMatch || bestsellerMatch || products[0] || null;
    const variant = SPOTLIGHT_SHIRT_VARIANTS[activeLooks.male] || SPOTLIGHT_SHIRT_VARIANTS[0];

    const basePriceNum = linenMatch ? Number(linenMatch.price) || 1399 : 1399;
    const discountPct = linenMatch ? Number(linenMatch.discount) || 0 : 0;
    const activePriceNum = Math.max(499, basePriceNum + variant.priceDelta);
    const activeOriginalNum =
      discountPct > 0
        ? Math.round(activePriceNum / (1 - discountPct / 100))
        : Math.round(activePriceNum * 1.43);

    return {
      productId: (linenMatch || actionTarget)?._id || null,
      badge: linenMatch ? (linenMatch.bestseller ? 'Bestseller' : 'Featured') : 'Bestseller',
      name: linenMatch ? linenMatch.name : 'Linen Casual Shirt',
      shade: variant.shade,
      swatch: variant.swatch,
      activeShirtIdx: activeLooks.male,
      price: `${currency || '₹'}${activePriceNum.toLocaleString('en-IN')}`,
      originalPrice: `${currency || '₹'}${activeOriginalNum.toLocaleString('en-IN')}`,
    };
  }, [products, currency, activeLooks.male]);

  // Smooth Typewriter animation on Spotlight price whenever the shirt variant changes
  useEffect(() => {
    const targetPrice = spotlight.price || '₹1,399';
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) {
      setTypedPrice(targetPrice);
      setIsTypingPrice(false);
      return undefined;
    }

    setTypedPrice(targetPrice.slice(0, 1));
    setIsTypingPrice(true);
    let charIdx = 1;
    const typeInterval = window.setInterval(() => {
      charIdx += 1;
      setTypedPrice(targetPrice.slice(0, charIdx));
      if (charIdx >= targetPrice.length) {
        window.clearInterval(typeInterval);
        setIsTypingPrice(false);
      }
    }, 68);

    return () => window.clearInterval(typeInterval);
  }, [spotlight.price, spotlight.activeShirtIdx]);

  // Trigger smooth number count-up on Hero Deep Teal trust stats when visible in viewport
  useEffect(() => {
    const el = trustBandRef.current;
    if (!el || statsStarted) return undefined;

    if (typeof IntersectionObserver === 'undefined') {
      setStatsStarted(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setStatsStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [statsStarted]);

  useEffect(() => {
    if (!statsStarted) return undefined;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) {
      setStatCounts({ customers: 500, styles: 10 });
      return undefined;
    }

    let rafId;
    const startTime = performance.now();
    const DURATION_MS = 1750;

    const animateCounters = (now) => {
      const progress = Math.min(1, (now - startTime) / DURATION_MS);
      const eased = 1 - Math.pow(1 - progress, 4); // Silky easeOutQuart curve
      setStatCounts({
        customers: Math.round(500 * eased),
        styles: Math.round(10 * eased),
      });
      if (progress < 1) {
        rafId = window.requestAnimationFrame(animateCounters);
      }
    };

    rafId = window.requestAnimationFrame(animateCounters);
    return () => window.cancelAnimationFrame(rafId);
  }, [statsStarted]);

  const handleSpotlightClick = () => {
    if (spotlight.productId) {
      navigate(`/product/${spotlight.productId}`);
    } else {
      navigate('/collection', { state: { category: 'Men' } });
    }
  };

  const handleCategoryClick = (cat) => {
    setSelectedCategory(cat.id);
    if (cat.filterValue) {
      navigate('/collection', { state: { category: cat.filterValue } });
    } else {
      navigate('/collection', { state: { reset: Date.now() } });
    }
  };

  return (
    <section
      aria-label="Forever Fashion Hero"
      className="relative -mx-2 sm:-mx-[5vw] md:-mx-[7vw] lg:-mx-[9vw] bg-gradient-to-br from-[#FFFDF9] via-[#FFF7ED] to-[#FCEEE0] overflow-hidden"
    >
      {/* Subtle Ambient Left Glow & Soft Wall Lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -top-24 -left-24 w-[420px] h-[420px] rounded-full bg-white/75 blur-3xl" />
        <div className="absolute top-12 right-[10%] w-[380px] h-[380px] rounded-full bg-[#FFEAD6]/60 blur-3xl" />

        {/* Subtle Left Edge Botanical Silhouette */}
        <svg
          className="hidden xl:block absolute -left-8 top-[42%] w-24 h-44 text-[#5D6B58]/15 blur-[2px]"
          viewBox="0 0 100 180"
          fill="currentColor"
        >
          <path d="M5 10C40 28 72 52 84 82C48 76 18 58 2 32Z" />
          <path d="M0 78C38 86 68 106 78 134C42 132 14 118 0 98Z" />
          <path d="M8 136C34 142 54 156 62 174C36 174 16 164 4 148Z" />
        </svg>

        {/* Top-Right Bougainvillea Branch & Soft Cast Wall Shadow */}
        <svg
          className="hidden sm:block absolute -top-2 -right-2 w-40 sm:w-52 lg:w-64 h-auto opacity-95"
          viewBox="0 0 260 220"
          fill="none"
        >
          <g opacity="0.06" fill="#2A1E17">
            <ellipse cx="145" cy="112" rx="18" ry="8" transform="rotate(-32 145 112)" />
            <ellipse cx="176" cy="148" rx="16" ry="7" transform="rotate(-18 176 148)" />
            <ellipse cx="215" cy="168" rx="20" ry="8" transform="rotate(-40 215 168)" />
          </g>
          <path
            d="M260 10C226 32 188 46 135 58M218 35C228 62 242 84 256 105M178 48C164 70 154 88 140 100"
            stroke="#594132"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <ellipse cx="195" cy="40" rx="15" ry="7" transform="rotate(-24 195 40)" fill="#3F6649" />
          <ellipse cx="170" cy="64" rx="13" ry="6" transform="rotate(28 170 64)" fill="#2F5239" />
          <ellipse cx="222" cy="60" rx="14" ry="6.5" transform="rotate(-45 222 60)" fill="#487353" />
          <ellipse cx="238" cy="128" rx="12" ry="5.5" transform="rotate(35 238 128)" fill="#365C41" />
          <g fill="#FF6845">
            <circle cx="152" cy="66" r="8" opacity="0.92" />
            <circle cx="142" cy="75" r="7" fill="#FF8566" />
            <circle cx="161" cy="77" r="6.5" fill="#E95432" />
            <circle cx="182" cy="52" r="8.5" opacity="0.9" />
            <circle cx="174" cy="44" r="6.5" fill="#FF8B6E" />
            <circle cx="192" cy="48" r="7" fill="#FF734F" />
            <circle cx="242" cy="96" r="8" opacity="0.92" />
            <circle cx="251" cy="108" r="7.5" fill="#FF8566" />
            <circle cx="233" cy="108" r="6.5" fill="#E95432" />
            <circle cx="238" cy="146" r="7.5" opacity="0.9" />
            <circle cx="248" cy="154" r="6.5" fill="#FF876A" />
          </g>
        </svg>

        {/* Bottom Left & Right Muted Sage Botanical Corner Leaves */}
        <svg
          className="hidden lg:block absolute bottom-24 -left-4 w-56 h-32 text-[#8DA396]/25"
          viewBox="0 0 220 120"
          fill="currentColor"
        >
          <path d="M0 120C32 68 88 46 155 72C108 82 62 96 0 120Z" />
          <path d="M10 120C58 92 128 84 210 118H0Z" opacity="0.55" />
        </svg>
        <svg
          className="hidden lg:block absolute bottom-20 -right-2 w-60 h-32 text-[#8DA396]/22"
          viewBox="0 0 240 120"
          fill="currentColor"
        >
          <path d="M240 120C196 66 136 52 72 80C122 86 176 98 240 120Z" />
          <path d="M40 120C106 86 172 86 240 116V120H40Z" opacity="0.5" />
        </svg>
      </div>

      {/* Far-Left Floating Editorial Season Sale & Trust Card (xl+) */}
      <motion.aside
        aria-label="Seasonal offer and shopping benefits"
        initial={shouldReduceMotion ? false : { opacity: 0, x: -22, y: 14 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
        className="hidden xl:flex flex-col absolute left-3 2xl:left-6 top-[132px] 2xl:top-[152px] w-[186px] 2xl:w-[212px] z-20"
      >
        <div className="animate-hero-float rounded-[22px] bg-white/90 backdrop-blur-md border border-[#EDE2D4] shadow-[0_16px_42px_rgba(23,23,23,0.08)] hover:shadow-[0_22px_50px_rgba(6,78,69,0.12)] transition-shadow duration-500 overflow-visible">
          {/* Upper Blush-Peach Promotional Header */}
          <button
            type="button"
            onClick={() => navigate('/collection')}
            className="w-full text-left rounded-t-[21px] rounded-b-[15px] bg-gradient-to-br from-[#FDEFE6] via-[#FBF1EA] to-[#F6E9DF] px-4 2xl:px-5 pt-4 2xl:pt-4.5 pb-3.5 relative group hover:from-[#FCE6D8] transition-colors duration-300 cursor-pointer"
          >
            <span className="block text-[13px] 2xl:text-[14.5px] font-bold text-[#064E45] tracking-tight">
              Season Sale
            </span>
            <span className="block text-[11px] 2xl:text-[12px] font-semibold text-[#FF6845] mt-1">
              Up to
            </span>
            <span className="block text-[25px] 2xl:text-[29px] font-extrabold text-[#FF6845] leading-none tracking-tight mt-0.5 group-hover:translate-x-0.5 transition-transform duration-300">
              50% Off
            </span>

            {/* Decorative Botanical Twig on Card Corner */}
            <svg
              aria-hidden="true"
              viewBox="0 0 36 44"
              fill="none"
              className="pointer-events-none absolute -left-2.5 -bottom-3 w-7 h-9 text-[#C8B8A2]"
            >
              <path d="M18 42C18 28 14 14 8 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              <ellipse cx="10" cy="14" rx="5.5" ry="2.8" transform="rotate(-35 10 14)" fill="currentColor" opacity="0.85" />
              <ellipse cx="21" cy="22" rx="5" ry="2.6" transform="rotate(32 21 22)" fill="currentColor" opacity="0.7" />
              <ellipse cx="11" cy="30" rx="5" ry="2.5" transform="rotate(-25 11 30)" fill="currentColor" opacity="0.75" />
            </svg>
          </button>

          {/* Compact Trust Perks Stack */}
          <ul className="px-4 2xl:px-5 py-2.5 divide-y divide-[#EFE5D8]">
            {SIDE_PERKS.map(({ icon: PerkIcon, title, sub }) => (
              <li key={title} className="group/perk flex items-center gap-3 py-3">
                <PerkIcon
                  className="w-[18px] h-[18px] text-[#171717]/80 group-hover/perk:text-[#064E45] group-hover/perk:scale-110 transition-all duration-300 shrink-0"
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
                <div className="min-w-0 leading-tight">
                  <p className="text-[11.5px] 2xl:text-[12.5px] font-semibold text-[#171717] truncate">
                    {title}
                  </p>
                  <p className="text-[10px] 2xl:text-[11px] text-[#686868] truncate mt-0.5">
                    {sub}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </motion.aside>

      {/* Far-Right Floating Editorial Moodboard Collage (xl+) */}
      <motion.aside
        aria-label="Editorial fashion moodboard"
        initial={shouldReduceMotion ? false : { opacity: 0, x: 22, y: 14 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ duration: 0.8, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
        className="hidden xl:block absolute right-3 2xl:right-7 top-[96px] 2xl:top-[108px] w-[172px] 2xl:w-[204px] z-20"
      >
        <div
          role="button"
          tabIndex={0}
          onClick={() => setIsRackOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setIsRackOpen(true);
            }
          }}
          aria-label="Open interactive garment showroom rack"
          className="group cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FF6845] rounded-xl"
        >
          {/* Tilted Apparel Rack Polaroid Pinned With Coral Washi Tape */}
          <div className="relative animate-hero-tilt-left transition-transform duration-500 group-hover:-translate-y-1.5">
            <div
              aria-hidden="true"
              className="w-14 2xl:w-16 h-4 bg-[#FF8264]/85 -rotate-[7deg] mx-auto -mb-2.5 relative z-20 rounded-[2px] shadow-[0_3px_8px_rgba(255,104,69,0.24)]"
            />
            <div className="relative bg-white p-2 pb-2.5 rounded-[10px] shadow-[0_14px_32px_rgba(23,23,23,0.11)] border border-[#EDE2D4] group-hover:shadow-[0_20px_42px_rgba(6,78,69,0.18)] group-hover:border-[#FF6845]/45 transition-all duration-500">
              <img
                src={assets.hero_mood_rack}
                alt="Curated linen and organic cotton garment rack — click to browse"
                className="w-full aspect-[10/9] object-cover rounded-[6px]"
              />
              <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-all duration-300 translate-y-1 group-hover:translate-y-0 absolute inset-x-3 bottom-3.5 py-1 px-2 rounded-full bg-[#064E45]/90 backdrop-blur-xs text-white text-[10px] font-semibold text-center shadow-md">
                Open Garment Rack
              </span>
            </div>
          </div>

          {/* Overlapping Olive-Moss Woven Fabric Swatch */}
          <div className="relative -mt-7 ml-5 2xl:ml-7 z-10 animate-hero-tilt-right transition-transform duration-500 group-hover:translate-x-0.5">
            <div className="bg-white p-2 rounded-[10px] shadow-[0_16px_34px_rgba(23,23,23,0.13)] border border-[#EDE2D4]">
              <img
                src={assets.hero_mood_fabric}
                alt="Woven natural moss linen fabric texture"
                className="w-full aspect-square object-cover rounded-[6px]"
              />
            </div>
          </div>

          {/* Hanging Kraft Eco Friendly Fashion Hangtag */}
          <div className="relative -mt-9 -ml-1 2xl:ml-1 z-20 w-[86px] 2xl:w-[98px] flex flex-col items-center animate-hero-tag transition-transform duration-500 group-hover:translate-y-0.5">
            <span
              aria-hidden="true"
              className="w-[1.5px] h-5 bg-[#4B443C]/70 rounded-full"
            />
            <span
              aria-hidden="true"
              className="w-2.5 h-2.5 -mt-1 -mb-1.5 rounded-full border-[1.5px] border-[#8F7F6C] bg-[#FFF7ED] z-10"
            />
            <div className="w-full pt-3 pb-3 px-2.5 rounded-[8px] bg-gradient-to-b from-[#EFE3D2] to-[#E0D0BA] border border-[#D1BEA3] shadow-[0_12px_26px_rgba(23,23,23,0.13)] text-center group-hover:border-[#064E45]/45 transition-colors duration-300">
              <Leaf
                className="w-4 h-4 mx-auto text-[#064E45]/85 mb-1"
                strokeWidth={1.65}
                aria-hidden="true"
              />
              <span className="block text-[10.5px] 2xl:text-[11.5px] font-semibold text-[#3B3126] leading-[1.2]">
                Eco
                <br />
                Friendly
                <br />
                Fashion
              </span>
            </div>
          </div>
        </div>
      </motion.aside>

      {/* Main Content Container */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-[5vw] md:px-[7vw] lg:px-[9vw] xl:px-[214px] 2xl:px-[240px] relative z-10 pt-4 sm:pt-6 lg:pt-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-end gap-8 lg:gap-4">
          {/* LEFT CONTENT COLUMN */}
          <div className="lg:col-span-6 pb-2 sm:pb-6 lg:pb-24 text-center lg:text-left z-20">
            {/* Eyebrow + Compact Season Sale Badge on <xl screens */}
            <div className="inline-flex flex-wrap items-center justify-center lg:justify-start gap-2.5 mb-3 sm:mb-4">
              <svg
                className="w-3.5 h-3.5 text-[#FF6845] shrink-0"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M12 1L14.6 9.4L23 12L14.6 14.6L12 23L9.4 14.6L1 12L9.4 9.4L12 1Z" />
              </svg>
              <span className="text-xs sm:text-[13px] tracking-[0.06em] font-medium text-[#5A524A]">
                New Collection 2026
              </span>
              <span className="w-10 sm:w-16 h-[1.5px] bg-[#FF6845]/50 rounded-full" aria-hidden="true" />
              <button
                type="button"
                onClick={() => navigate('/collection')}
                className="xl:hidden inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FCEFE6] border border-[#FF6845]/30 text-[10.5px] font-semibold text-[#FF6845] hover:bg-[#FF6845] hover:text-white transition-colors cursor-pointer"
              >
                <span>Season Sale</span>
                <span className="opacity-70">•</span>
                <span>Up to 50% Off</span>
              </button>
              <button
                type="button"
                onClick={() => setIsRackOpen(true)}
                className="xl:hidden inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#064E45]/10 border border-[#064E45]/25 text-[10.5px] font-semibold text-[#064E45] hover:bg-[#064E45] hover:text-white transition-colors cursor-pointer"
              >
                <Shirt className="w-3 h-3" />
                <span>Garment Rack</span>
              </button>
            </div>

            {/* Editorial Display Heading */}
            <h1 className="font-editorial italic font-medium text-[#171717] text-[40px] sm:text-[54px] lg:text-[60px] xl:text-[58px] 2xl:text-[70px] leading-[1.05] tracking-[-0.015em]">
              <span className="block">Light Fashion</span>
              <span className="block mt-0.5 sm:mt-1">
                for{' '}
                <span className="relative inline-block text-[#FF6845] pr-1">
                  Modern Life
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 240 16"
                    fill="none"
                    className="absolute left-0 -bottom-1.5 sm:-bottom-2 w-full h-3 sm:h-3.5 pointer-events-none"
                    preserveAspectRatio="none"
                  >
                    <path
                      d="M4 11.5C68 3.5 162 2.5 236 7.5"
                      stroke="#FF6845"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </span>
            </h1>

            {/* Supporting Copy */}
            <p className="text-[#686868] text-sm sm:text-[16px] lg:text-[17px] leading-[1.6] max-w-[420px] mx-auto lg:mx-0 mt-5 sm:mt-6 font-normal">
              Breezy styles, timeless designs and everyday comfort — made for your unique vibe.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="mt-6 sm:mt-8 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3.5 sm:gap-4">
              <button
                type="button"
                onClick={() => navigate('/collection')}
                className="group w-full sm:w-auto px-6 sm:px-7 py-3.5 bg-[#064E45] hover:bg-[#043B34] active:scale-[0.98] text-white rounded-full text-sm font-medium inline-flex items-center justify-center gap-2.5 shadow-[0_10px_24px_rgba(6,78,69,0.22)] hover:shadow-[0_14px_28px_rgba(6,78,69,0.3)] hover:-translate-y-0.5 transition-all duration-300 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#064E45]"
              >
                <span>Explore Collection</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5" />
              </button>

              <button
                type="button"
                onClick={() => navigate('/discover')}
                className="group w-full sm:w-auto px-5 sm:px-6 py-3.5 bg-[#FFFBF5]/85 hover:bg-white active:scale-[0.98] text-[#171717] border border-[#C9BEB2] hover:border-[#FF6845] rounded-full text-sm font-medium inline-flex items-center justify-center gap-2.5 transition-all duration-300 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF6845]"
              >
                <span className="w-5 h-5 rounded-full border border-[#171717]/70 group-hover:border-[#FF6845] group-hover:text-[#FF6845] inline-flex items-center justify-center transition-colors">
                  <Play className="w-2.5 h-2.5 fill-current ml-0.5" />
                </span>
                <span>Watch Lookbook</span>
              </button>
            </div>

            {/* Compact 4-Benefit Row */}
            <div className="mt-7 sm:mt-9 grid grid-cols-2 sm:grid-cols-4 gap-y-4 sm:gap-y-0 max-w-[490px] mx-auto lg:mx-0 sm:divide-x sm:divide-[#E5D8C9]">
              {BENEFITS.map(({ icon: Icon, line1, line2 }, idx) => (
                <div
                  key={line1}
                  className="flex flex-col items-center text-center px-2.5 sm:px-3"
                >
                  <span
                    className="hero-benefit-badge w-9 h-9 rounded-full inline-flex items-center justify-center mb-1.5"
                    style={{ '--benefit-idx': idx }}
                    aria-hidden="true"
                  >
                    <Icon
                      className="hero-benefit-icon w-5 h-5 text-[#FF6845]"
                      style={{ '--benefit-idx': idx }}
                      strokeWidth={1.7}
                    />
                  </span>
                  <span className="text-[11px] sm:text-[11.5px] font-semibold text-[#171717] leading-tight">
                    {line1}
                  </span>
                  <span className="text-[10.5px] sm:text-[11px] text-[#686868] leading-tight mt-0.5">
                    {line2}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* RIGHT HERO IMAGE COMPOSITION & FLOATING SPOTLIGHT */}
          <div className="lg:col-span-6 relative flex flex-col items-center lg:items-end justify-end self-end">
            {/* Shared Unified Stage so Arches & Models Align Seamlessly Without Clipped Borders */}
            <div className="relative w-full max-w-[520px] sm:max-w-[550px] lg:max-w-[580px] aspect-[560/580] mx-auto lg:ml-auto flex items-end justify-center">
              {/* Layered Architectural Arches (Softly Faded Bottoms -> Zero Cut Borders) */}
              <div
                aria-hidden="true"
                className="pointer-events-none select-none absolute inset-0"
              >
                {/* Left Recessed Warm Ivory Arch */}
                <div
                  className="absolute left-[1%] bottom-0 w-[50%] h-[78%] rounded-t-full p-[6px] bg-gradient-to-b from-[#F0DEC8]/90 via-[#F4E6D6]/75 to-transparent"
                  style={{
                    maskImage: 'linear-gradient(to bottom, black 76%, transparent 100%)',
                    WebkitMaskImage: 'linear-gradient(to bottom, black 76%, transparent 100%)',
                  }}
                >
                  <div className="w-full h-full rounded-t-full bg-gradient-to-b from-[#FAF0E3] via-[#FBF3E8]/90 to-[#FFF7ED]" />
                </div>

                {/* Main Right Wide Deep Teal Architectural Arch + Sculpted Ivory Niche Rim */}
                <div
                  className="absolute right-[1%] bottom-0 w-[68%] h-[93%] rounded-t-full p-[9px] sm:p-[11px] bg-gradient-to-b from-[#F2E2CF] via-[#F6E9DA]/90 to-transparent shadow-[0_8px_30px_rgba(6,78,69,0.06)]"
                  style={{
                    maskImage: 'linear-gradient(to bottom, black 82%, transparent 100%)',
                    WebkitMaskImage: 'linear-gradient(to bottom, black 82%, transparent 100%)',
                  }}
                >
                  <div className="w-full h-full rounded-t-full bg-gradient-to-b from-[#096458] via-[#064E45] to-[#043932] shadow-[inset_0_22px_52px_rgba(0,0,0,0.22)] relative overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-tr from-black/15 via-transparent to-white/10" />
                  </div>
                </div>
              </div>

              {/* Extracted Fashion Couple Cutout + Active/Prev/Next WebP Overlay Layers */}
              <div className="relative z-10 w-[92%] sm:w-[90%] lg:w-[94%] aspect-[935/1024] select-none">
                {/* Base Layer: Clean Decontaminated Couple (High-Priority LCP) */}
                <img
                  src={assets.hero_couple}
                  alt="Couple wearing Forever Fashion linen shirt and coral floral resort attire"
                  fetchPriority="high"
                  decoding="async"
                  className="block w-full h-full object-contain object-bottom drop-shadow-[0_14px_26px_rgba(23,23,23,0.12)]"
                />

                {/* Male Clothing-Only Color Overlay Layers (Mounts only Active, Previous Fade-Out & Next Pre-Decode) */}
                {MALE_OUTFIT_LAYERS.map((src, idx) =>
                  src && mountedMaleLayers.has(idx) ? (
                    <img
                      key={`male-look-${idx}`}
                      src={src}
                      alt=""
                      aria-hidden="true"
                      decoding="async"
                      style={{
                        transition: 'opacity 1400ms cubic-bezier(0.4, 0, 0.2, 1)',
                        willChange: 'opacity',
                      }}
                      className={`pointer-events-none absolute inset-0 w-full h-full object-contain object-bottom ${
                        activeLooks.male === idx ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                  ) : null
                )}

                {/* Female Clothing-Only Color Overlay Layers (Mounts only Active, Previous Fade-Out & Next Pre-Decode) */}
                {FEMALE_OUTFIT_LAYERS.map((src, idx) =>
                  src && mountedFemaleLayers.has(idx) ? (
                    <img
                      key={`female-look-${idx}`}
                      src={src}
                      alt=""
                      aria-hidden="true"
                      decoding="async"
                      style={{
                        transition: 'opacity 1400ms cubic-bezier(0.4, 0, 0.2, 1)',
                        willChange: 'opacity',
                      }}
                      className={`pointer-events-none absolute inset-0 w-full h-full object-contain object-bottom ${
                        activeLooks.female === idx ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                  ) : null
                )}
              </div>
            </div>

            {/* Floating Product Spotlight Card */}
            <div
              onClick={handleSpotlightClick}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSpotlightClick();
                }
              }}
              aria-label={`View ${spotlight.name} details`}
              className="relative sm:absolute sm:right-2 lg:right-0 xl:-right-1 2xl:-right-3 sm:bottom-16 lg:bottom-[96px] z-30 -mt-10 sm:mt-0 mb-2 sm:mb-0 bg-white/95 backdrop-blur-md rounded-2xl p-2.5 sm:p-3 shadow-[0_18px_42px_rgba(23,23,23,0.12)] border border-[#F2E7DB] flex items-center gap-3 w-[92%] max-w-[295px] sm:w-[275px] lg:w-[285px] hover:shadow-[0_22px_48px_rgba(6,78,69,0.16)] hover:-translate-y-0.5 transition-all duration-300 cursor-pointer group"
            >
              {/* Synced Crossfading Shirt Thumbnail (matches live model shirt color) */}
              <div className="relative w-14 h-16 sm:w-[60px] sm:h-[68px] rounded-xl bg-[#F8F3ED] border border-[#EFE5D9] p-1 flex items-center justify-center shrink-0 overflow-hidden">
                {SPOTLIGHT_SHIRT_VARIANTS.map((variant, idx) => (
                  <img
                    key={`spotlight-shirt-${variant.shade}`}
                    src={variant.image}
                    alt={spotlight.activeShirtIdx === idx ? `${spotlight.name} (${variant.shade})` : ''}
                    aria-hidden={spotlight.activeShirtIdx !== idx}
                    style={{
                      transition: 'opacity 1400ms cubic-bezier(0.4, 0, 0.2, 1), transform 1400ms cubic-bezier(0.4, 0, 0.2, 1)',
                      willChange: 'opacity, transform',
                    }}
                    className={`absolute inset-1 w-[calc(100%-8px)] h-[calc(100%-8px)] object-contain group-hover:scale-105 ${
                      spotlight.activeShirtIdx === idx
                        ? 'opacity-100 scale-100'
                        : 'opacity-0 scale-95 pointer-events-none'
                    }`}
                  />
                ))}
              </div>

              {/* Product Details + Color Swatch Indicator + Typewriter Price */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="inline-block bg-[#FF6845]/90 text-white text-[10px] font-semibold px-2.5 py-0.5 rounded-full leading-tight">
                    {spotlight.badge}
                  </span>
                  <span
                    className="inline-flex items-center gap-1 text-[9.5px] font-medium text-[#686868] truncate transition-colors duration-500"
                    title={`Color: ${spotlight.shade}`}
                  >
                    <span
                      className="w-2 h-2 rounded-full border border-black/15 shrink-0 transition-colors duration-700"
                      style={{ backgroundColor: spotlight.swatch }}
                    />
                    <span className="truncate hidden sm:inline">{spotlight.shade}</span>
                  </span>
                </div>
                <p className="text-[13px] font-semibold text-[#171717] truncate mt-1">
                  {spotlight.name}
                </p>
                <div className="flex items-baseline gap-1.5 mt-0.5 tabular-nums min-h-[20px]">
                  <span className="text-sm font-bold text-[#171717] inline-flex items-center">
                    <span>{typedPrice}</span>
                    {isTypingPrice && (
                      <span
                        aria-hidden="true"
                        className="inline-block w-[1.5px] h-3.5 bg-[#FF6845] ml-0.5 animate-pulse"
                      />
                    )}
                  </span>
                  <span className="text-[11px] text-[#9A9A9A] line-through transition-opacity duration-500">
                    {spotlight.originalPrice}
                  </span>
                </div>
              </div>

              {/* Coral Circular Arrow Button */}
              <span
                className="w-9 h-9 rounded-full bg-[#FF6845] group-hover:bg-[#E85432] text-white flex items-center justify-center shrink-0 shadow-[0_6px_14px_rgba(255,104,69,0.35)] transition-all duration-300 group-hover:translate-x-0.5"
                aria-hidden="true"
              >
                <ArrowRight className="w-4 h-4" />
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Smooth Right-to-Left Infinite Scrollable Category Strip */}
      <div className="relative z-30 max-w-[1440px] mx-auto px-4 sm:px-[5vw] md:px-[7vw] lg:px-[9vw] xl:px-[188px] 2xl:px-[225px] -mt-2 sm:-mt-8 lg:-mt-14 pb-3 sm:pb-4 flex justify-center">
        <div
          role="navigation"
          aria-label="Hero category filter strip"
          className="bg-[#FFFDF9]/95 backdrop-blur-md rounded-full shadow-[0_14px_38px_rgba(6,78,69,0.10)] border border-[#EDE2D4] px-2 sm:px-2.5 py-1.5 sm:py-2 w-full max-w-[1060px] flex items-center gap-1.5 select-none"
        >
          {/* Left Horizontal Scroll Button */}
          <button
            type="button"
            onClick={() => nudgeMarquee(180)}
            aria-label="Scroll categories left"
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#FFF7ED] hover:bg-[#064E45] text-[#064E45] hover:text-white border border-[#EDE2D4] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {/* Marquee Viewport */}
          <div
            onPointerEnter={(e) => { if (e.pointerType === 'mouse') isHoveredRef.current = true; }}
            onPointerLeave={(e) => {
              if (e.pointerType === 'mouse') isHoveredRef.current = false;
              handleMarqueePointerEnd();
            }}
            onPointerDown={handleMarqueePointerDown}
            onPointerMove={handleMarqueePointerMove}
            onPointerUp={handleMarqueePointerEnd}
            onPointerCancel={handleMarqueePointerEnd}
            onWheel={handleMarqueeWheel}
            style={{
              maskImage: 'linear-gradient(to right, transparent 0%, black 3.5%, black 96.5%, transparent 100%)',
              WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 3.5%, black 96.5%, transparent 100%)',
            }}
            className="flex-1 overflow-hidden cursor-grab active:cursor-grabbing touch-pan-y"
          >
            <div
              ref={marqueeTrackRef}
              className="flex items-center w-max will-change-transform"
            >
              {[HERO_CATEGORIES, HERO_CATEGORIES].map(
                (group, groupIdx) => (
                  <div
                    key={`cat-group-${groupIdx}`}
                    aria-hidden={groupIdx === 1}
                    className="flex items-center gap-1 sm:gap-2 pr-1 sm:pr-2 shrink-0"
                  >
                    {group.map((cat) => {
                      const isActive = selectedCategory === cat.id;
                      return (
                        <React.Fragment key={`${groupIdx}-${cat.id}`}>
                          <button
                            type="button"
                            tabIndex={groupIdx === 1 ? -1 : 0}
                            onClick={() => {
                              if (dragMovedRef.current) {
                                dragMovedRef.current = false;
                                return;
                              }
                              handleCategoryClick(cat);
                            }}
                            className={`flex items-center gap-2 px-3.5 sm:px-4 py-1.5 rounded-full text-xs sm:text-[13px] font-medium transition-all duration-200 cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#064E45] ${
                              isActive
                                ? 'bg-[#064E45] text-white shadow-sm'
                                : 'text-[#171717] hover:bg-[#FFF3E6] hover:text-[#064E45]'
                            }`}
                          >
                            {cat.isGrid ? (
                              <LayoutGrid
                                className={`w-4 h-4 ${isActive ? 'text-white' : 'text-[#064E45]'}`}
                                strokeWidth={1.8}
                              />
                            ) : (
                              <span
                                className={`w-7 h-7 sm:w-8 sm:h-8 overflow-hidden flex items-center justify-center shrink-0 ${
                                  cat.roundThumb ? 'rounded-full bg-[#F5EBE0]' : 'rounded-lg bg-transparent'
                                }`}
                              >
                                <img
                                  src={cat.thumb}
                                  alt={groupIdx === 0 ? cat.label : ''}
                                  draggable={false}
                                  className={`w-full h-full pointer-events-none ${
                                    cat.roundThumb ? 'object-cover object-top' : 'object-contain'
                                  }`}
                                />
                              </span>
                            )}
                            <span>{cat.label}</span>
                          </button>
                          <span
                            aria-hidden="true"
                            className="h-6 w-px bg-[#EAE0D3] shrink-0"
                          />
                        </React.Fragment>
                      );
                    })}
                  </div>
                )
              )}
            </div>
          </div>

          {/* Right Horizontal Scroll Button */}
          <button
            type="button"
            onClick={() => nudgeMarquee(-180)}
            aria-label="Scroll categories right"
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#FFF7ED] hover:bg-[#064E45] text-[#064E45] hover:text-white border border-[#EDE2D4] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Hero-Integrated Studio Stories Strip */}
      <div className="relative z-30 max-w-[1440px] mx-auto px-4 sm:px-[5vw] md:px-[7vw] lg:px-[9vw] xl:px-[188px] 2xl:px-[225px] pb-2 sm:pb-3 flex justify-center">
        <StoryHighlights />
      </div>

      {/* Sculpted Organic Deep Teal Transition Band + Trust Stats + Flowing Coral Ribbon */}
      <div className="relative z-20 pt-1">
        {/* Flowing Coral Chiffon Ribbon (Bottom Left) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 360 190"
          fill="none"
          className="pointer-events-none select-none absolute -left-4 bottom-2 sm:bottom-4 w-40 sm:w-60 lg:w-72 h-auto z-30 opacity-90"
        >
          <defs>
            <linearGradient id="coralRibbonA" x1="0" y1="0" x2="320" y2="175" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FF8B6B" stopOpacity="0.62" />
              <stop offset="45%" stopColor="#FF6845" stopOpacity="0.78" />
              <stop offset="100%" stopColor="#DF4A27" stopOpacity="0.88" />
            </linearGradient>
            <linearGradient id="coralRibbonB" x1="15" y1="30" x2="290" y2="180" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFA78E" stopOpacity="0.48" />
              <stop offset="60%" stopColor="#FF6845" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#C93F1E" stopOpacity="0.78" />
            </linearGradient>
          </defs>
          <path
            d="M-20 8C48 16 78 58 118 112C155 162 222 184 345 188C252 190 165 188 106 168C48 148 22 92 -20 56Z"
            fill="url(#coralRibbonA)"
          />
          <path
            d="M-15 34C38 56 64 114 115 150C160 182 232 186 320 188C236 188 148 184 86 154C32 128 12 80 -15 62Z"
            fill="url(#coralRibbonB)"
          />
          <path
            d="M-10 18C42 36 72 86 116 134C152 172 218 182 295 185"
            stroke="#FFD0C2"
            strokeOpacity="0.45"
            strokeWidth="1.5"
          />
        </svg>

        {/* Bottom-Right Subtle Green Botanical Leaf */}
        <svg
          aria-hidden="true"
          viewBox="0 0 130 90"
          fill="none"
          className="hidden sm:block pointer-events-none select-none absolute right-0 bottom-3 lg:bottom-5 w-24 lg:w-28 h-auto z-30"
        >
          <defs>
            <linearGradient id="heroRightLeaf" x1="15" y1="78" x2="125" y2="10" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#26402F" />
              <stop offset="100%" stopColor="#4F7054" />
            </linearGradient>
          </defs>
          <path d="M22 90C44 48 82 18 130 4C116 42 86 72 48 90Z" fill="url(#heroRightLeaf)" />
          <path d="M34 86C62 56 92 28 126 8" stroke="#6E9273" strokeWidth="1.4" strokeOpacity="0.65" />
        </svg>

        {/* Upper Organic Wave (Warm Ivory -> Deep Teal with Subtle Coral-Sand Thread) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 72"
          fill="none"
          preserveAspectRatio="none"
          className="block w-full h-9 sm:h-12 lg:h-14 -mb-px"
        >
          {/* Soft layered sage-ivory halo curve */}
          <path
            d="M0 44C215 10 420 2 655 18C890 34 1140 38 1440 12V72H0V44Z"
            fill="#064E45"
            fillOpacity="0.10"
          />
          {/* Subtle coral contour accent connecting Warm Ivory to Teal */}
          <path
            d="M0 50C240 18 465 10 705 24C945 38 1190 36 1440 18"
            stroke="#FF6845"
            strokeOpacity="0.28"
            strokeWidth="1.8"
          />
          {/* Main Deep Teal Sculpted Curve */}
          <path
            d="M0 54C235 20 455 12 695 26C935 40 1185 38 1440 18V72H0V54Z"
            fill="#064E45"
          />
        </svg>

        {/* Trust Metrics Strip Inside Deep Teal Band (Smooth Viewport Count-Up) */}
        <div
          ref={trustBandRef}
          className="bg-[#064E45] text-white py-3.5 sm:py-4 px-4 sm:px-[5vw] md:px-[7vw] lg:px-[9vw]"
        >
          <div className="max-w-[1000px] mx-auto grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-0 sm:divide-x sm:divide-white/15">
            {TRUST_STATS.map(({ icon: Icon, targetNum, suffix, value, label }, statIdx) => {
              const displayValue =
                targetNum !== null
                  ? `${statIdx === 0 ? statCounts.customers : statCounts.styles}${suffix}`
                  : value;

              return (
                <div
                  key={value}
                  className="flex items-center justify-center gap-3 px-4"
                >
                  <span className="w-8 h-8 rounded-full border border-[#FF6845]/55 bg-[#FF6845]/10 text-[#FF6845] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
                  </span>
                  <div className="text-left leading-tight">
                    <p className="text-sm sm:text-[15px] font-semibold text-white tabular-nums">
                      {displayValue}
                    </p>
                    <p className="text-[11px] sm:text-xs text-white/80 font-light">{label}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Lower Organic Wave (Seamless Deep Teal -> Warm Ivory Boundary) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 48"
          fill="none"
          preserveAspectRatio="none"
          className="block w-full h-6 sm:h-8 lg:h-9 bg-[#FFF7ED] -mt-px"
        >
          <path
            d="M0 0H1440V14C1185 38 920 42 675 22C430 2 205 8 0 28V0Z"
            fill="#064E45"
          />
          <path
            d="M0 28C205 8 430 2 675 22C920 42 1185 38 1440 14"
            stroke="#EDE2D4"
            strokeWidth="1.5"
          />
        </svg>
      </div>

      {/* Interactive Virtual Garment Rack Showroom Modal */}
      <VirtualGarmentRack isOpen={isRackOpen} onClose={() => setIsRackOpen(false)} />
    </section>
  );
};

export default Hero;
