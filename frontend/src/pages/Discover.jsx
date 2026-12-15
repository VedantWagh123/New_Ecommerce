import { useState, useEffect, useRef, useContext, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Play,
  ShoppingBag,
  Sparkles,
  Flame,
  Crown,
  ChevronRight,
  Search,
  ArrowRight,
  X,
} from 'lucide-react';
import { ShopContext } from '../context/ShopContext';
import DiscoverVideoPlayer from '../components/DiscoverVideoPlayer';
import Seo from '../components/Seo';
import { assets } from '../assets/assets';
import { buildBreadcrumbSchema, getSiteOrigin } from '../utils/seo';

const STUDIO_TABS = [
  { id: 'for-you', label: 'For You' },
  { id: 'trending', label: 'Trending' },
  { id: 'new', label: 'New' },
];

const FALLBACK_GALLERY = [
  assets.featured_1,
  assets.featured_2,
  assets.featured_3,
  assets.brand_philosophy_v3,
  assets.hero_couple,
];

const Discover = () => {
  const { backendUrl, products, addToCart, navigate } = useContext(ShopContext);
  const shouldReduceMotion = Boolean(useReducedMotion());

  const [videos, setVideos] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('for-you');
  const [activeVideoIndex, setActiveVideoIndex] = useState(0);
  const [showPhoneSearch, setShowPhoneSearch] = useState(false);
  const [phoneQuery, setPhoneQuery] = useState('');

  const observerRef = useRef(null);
  const containerRef = useRef(null);
  const phoneSectionRef = useRef(null);

  const fetchVideos = useCallback(
    async (pageNumber) => {
      if (!backendUrl) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const res = await axios.get(`${backendUrl}/api/discover/feed?page=${pageNumber}&limit=8`);
        if (res.data?.success) {
          const incoming = res.data.videos || [];
          if (incoming.length === 0) {
            setHasMore(false);
          } else {
            setVideos((prev) => (pageNumber === 1 ? incoming : [...prev, ...incoming]));
          }
        } else {
          setHasMore(false);
        }
      } catch {
        setHasMore(false);
      } finally {
        setLoading(false);
      }
    },
    [backendUrl]
  );

  useEffect(() => {
    fetchVideos(1);
  }, [fetchVideos]);

  // Build curated lookbook reels from live products if backend Studio feed has no uploaded videos yet
  const showcaseReels = useMemo(() => {
    if (videos.length > 0) return videos;

    if (products && products.length > 0) {
      return products.slice(0, 10).map((item, idx) => ({
        _id: `showcase-${item._id}`,
        title: item.name,
        description: item.description,
        videoUrl: '',
        thumbnailUrl: item.image?.[0] || FALLBACK_GALLERY[idx % FALLBACK_GALLERY.length],
        isShowcaseFallback: true,
        isTrending: Boolean(item.bestseller || item.isFeatured || idx % 2 === 0),
        metrics: {
          likes: 12400 - idx * 780,
          comments: 324 - idx * 18,
          views: 42000 - idx * 2100,
        },
        productId: item,
      }));
    }

    return FALLBACK_GALLERY.map((imgSrc, idx) => ({
      _id: `editorial-look-${idx}`,
      title: `Forever Signature Look ${idx + 1}`,
      description: 'Curated Forever Fashion seasonal lookbook.',
      videoUrl: '',
      thumbnailUrl: imgSrc,
      isShowcaseFallback: true,
      isTrending: idx < 3,
      metrics: {
        likes: 12400 - idx * 900,
        comments: 324 - idx * 24,
      },
      productId: {
        name: ['Designer Embroidered Collection', 'Tailored Autumn Edit', 'Heritage Evening Ensemble', 'Breathable Linen Set', 'Modern Resort Capsule'][idx],
        price: [2999, 2499, 3499, 1899, 2199][idx],
        storeName: 'Forever Fashion',
        image: [imgSrc],
      },
    }));
  }, [videos, products]);

  // Apply top-tab & quick search filtering smoothly
  const displayReels = useMemo(() => {
    let list = [...showcaseReels];

    if (activeTab === 'trending') {
      const trendingFiltered = list.filter(
        (v) => v.isTrending || v.productId?.bestseller || v.productId?.isFeatured || (v.metrics?.likes || 0) > 5000
      );
      if (trendingFiltered.length > 0) list = trendingFiltered;
    } else if (activeTab === 'new') {
      list = [...list].reverse();
    }

    if (phoneQuery.trim()) {
      const q = phoneQuery.trim().toLowerCase();
      const matched = list.filter(
        (v) =>
          (v.title || '').toLowerCase().includes(q) ||
          (v.productId?.name || '').toLowerCase().includes(q)
      );
      if (matched.length > 0) list = matched;
    }

    return list;
  }, [showcaseReels, activeTab, phoneQuery]);

  // Reset scroll cleanly when tab changes
  const scrollToReel = useCallback((idx) => {
    const container = containerRef.current;
    if (!container) return;
    const bounded = Math.max(0, Math.min(idx, displayReels.length - 1));
    setActiveVideoIndex(bounded);
    const targetChild = container.children[bounded];
    if (targetChild) {
      container.scrollTo({ top: targetChild.offsetTop, behavior: 'smooth' });
    }
  }, [displayReels.length]);

  useEffect(() => {
    setActiveVideoIndex(0);
    if (containerRef.current) {
      containerRef.current.scrollTo({ top: 0 });
    }
  }, [activeTab, phoneQuery]);

  // Intersection Observer for active video detection inside the phone frame
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const index = Number(entry.target.dataset.index);
            if (!Number.isNaN(index)) {
              setActiveVideoIndex(index);
              if (videos.length > 0 && index >= videos.length - 2 && hasMore && !loading) {
                const nextPage = page + 1;
                setPage(nextPage);
                fetchVideos(nextPage);
              }
            }
          }
        });
      },
      { root, rootMargin: '0px', threshold: 0.6 }
    );

    const elements = root.querySelectorAll('.video-container-snap');
    elements.forEach((el) => observer.observe(el));
    observerRef.current = observer;

    return () => observer.disconnect();
  }, [displayReels, videos.length, hasMore, loading, page, fetchVideos]);

  const handleExploreStudio = () => {
    phoneSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    scrollToReel((activeVideoIndex + 1) % displayReels.length);
  };

  const handleRightShopLook = () => {
    const currentReel = displayReels[activeVideoIndex];
    const prod = currentReel?.productId;
    if (prod?._id) {
      const size = prod.sizes && prod.sizes.length > 0 ? prod.sizes[0] : 'M';
      addToCart(prod._id, size);
    } else {
      navigate('/collection');
    }
  };

  const handleRightSwipeUp = () => {
    phoneSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    scrollToReel((activeVideoIndex + 1) % displayReels.length);
  };

  const handleRightTrending = () => {
    setActiveTab('trending');
    phoneSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const dotIndices = displayReels.slice(0, 4);

  return (
    <section
      aria-label="Forever Studio Video Commerce"
      className="relative -mx-2 sm:-mx-[5vw] md:-mx-[7vw] lg:-mx-[9vw] overflow-hidden bg-gradient-to-br from-[#F7F3FF] via-[#FCF9FF] to-[#FFF6EE] py-7 sm:py-9 lg:py-8 xl:py-10 px-4 sm:px-6 lg:px-8 xl:px-12"
    >
      <Seo
        title="Forever Studio — Shoppable Style Reels & Lookbooks | Forever Fashion"
        description="Watch Forever Studio lookbook videos and shop curated outfits directly from interactive fashion reels."
        canonicalPath="/discover"
        structuredData={buildBreadcrumbSchema(
          [
            { name: 'Home', path: '/' },
            { name: 'Forever Studio', path: '/discover' },
          ],
          getSiteOrigin()
        )}
      />

      {/* Ambient Pastel Lavender & Warm Coral Silk Waves */}
      <div aria-hidden="true" className="pointer-events-none select-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-24 -left-24 w-[340px] h-[340px] rounded-full bg-[#DDD6FE]/45 blur-3xl" />
        <div className="absolute top-1/3 left-1/3 w-[420px] h-[420px] rounded-full bg-[#EDE9FE]/55 blur-3xl" />
        <div className="absolute -bottom-24 right-0 w-[360px] h-[360px] rounded-full bg-[#FDBA74]/25 blur-3xl" />

        {/* Subtle Bottom-Left Violet Wave */}
        <svg viewBox="0 0 360 180" fill="none" className="absolute left-0 bottom-0 w-48 sm:w-72 h-auto opacity-80">
          <defs>
            <linearGradient id="studioWaveLeft" x1="0" y1="180" x2="320" y2="30" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#A78BFA" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#DDD6FE" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M0 40C72 95 162 145 360 180H0V40Z" fill="url(#studioWaveLeft)" />
        </svg>

        {/* Bottom-Right Flowing Coral + Lavender Silk Curves */}
        <svg viewBox="0 0 480 220" fill="none" className="absolute right-0 bottom-0 w-56 sm:w-80 lg:w-[400px] h-auto opacity-90">
          <defs>
            <linearGradient id="studioWaveCoral" x1="120" y1="220" x2="480" y2="20" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FDBA74" stopOpacity="0.06" />
              <stop offset="55%" stopColor="#FB923C" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#A855F7" stopOpacity="0.36" />
            </linearGradient>
          </defs>
          <path d="M60 220C185 182 280 120 480 10V220H60Z" fill="url(#studioWaveCoral)" />
        </svg>

        {/* Decorative 4-Point Sparkles */}
        <svg className="hidden lg:block absolute left-[32%] top-[16%] w-5 h-5 text-[#FDBA74] animate-pulse" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 1L14.5 9.5L23 12L14.5 14.5L12 23L9.5 14.5L1 12L9.5 9.5L12 1Z" />
        </svg>
      </div>

      {/* Main Responsive 3-Zone Grid */}
      <div className="max-w-[1280px] mx-auto relative z-10 grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-6 lg:gap-5 xl:gap-8 items-center">
        {/* LEFT ZONE: Studio Branding, 3 Mini Feature Cards & CTAs */}
        <motion.div
          className="md:col-span-12 lg:col-span-4 flex flex-col items-center lg:items-start text-center lg:text-left space-y-4 max-w-md mx-auto lg:max-w-none"
          initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
        >
          {/* Eyebrow Pill */}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FCEFE8] border border-[#F5DACE] shadow-2xs">
            <span className="w-4 h-4 rounded-full bg-[#FF6845] text-white flex items-center justify-center">
              <Play className="w-2.5 h-2.5 fill-current ml-0.5" aria-hidden="true" />
            </span>
            <span className="text-[10.5px] font-bold tracking-[0.2em] uppercase text-[#5A4B45]">
              Forever Studio
            </span>
          </div>

          {/* Stylish Dual-Tone Heading */}
          <div>
            <h1 className="text-[36px] sm:text-[42px] lg:text-[40px] xl:text-[48px] font-extrabold text-[#1E1B2E] leading-[1.03] tracking-tight">
              <span className="block">Forever</span>
              <span className="relative inline-block font-editorial italic font-bold bg-gradient-to-r from-[#6D28D9] via-[#7C3AED] to-[#A855F7] bg-clip-text text-transparent pr-3">
                Studio
                {/* Orange-Lavender Swoosh Accent */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 180 18"
                  fill="none"
                  className="absolute left-0 -bottom-1.5 w-[92%] h-3 pointer-events-none"
                  preserveAspectRatio="none"
                >
                  <path
                    d="M4 13C55 4 125 3 176 9"
                    stroke="#FDBA74"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                </svg>
                {/* Accent Sparkle */}
                <svg
                  aria-hidden="true"
                  className="absolute -right-2 top-1 w-4 h-4 text-[#F59E0B]"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <path d="M12 1L14.4 9.6L23 12L14.4 14.4L12 23L9.6 14.4L1 12L9.6 9.6L12 1Z" />
                </svg>
              </span>
            </h1>

            <p className="text-[13.5px] sm:text-[15px] font-semibold text-[#3C374D] mt-2.5">
              The Future of Fashion Commerce
            </p>
          </div>

          <p className="text-[12.5px] sm:text-[13.5px] text-[#5F5B70] leading-[1.6] max-w-[360px]">
            Watch. Discover. Shop. An immersive video shopping experience to explore the latest
            fashion trends, styles and collections.
          </p>

          {/* 3 Compact Feature Cards */}
          <div className="grid grid-cols-3 gap-2.5 w-full max-w-[360px]">
            <button
              type="button"
              onClick={handleExploreStudio}
              className="bg-white/95 hover:bg-white rounded-2xl p-2.5 border border-[#ECE6F6] shadow-[0_6px_18px_rgba(109,40,217,0.06)] hover:-translate-y-0.5 transition-all flex flex-col items-center text-center cursor-pointer"
            >
              <span className="w-8 h-8 rounded-full bg-[#F3EEFF] text-[#6D28D9] flex items-center justify-center mb-1.5">
                <Play className="w-3.5 h-3.5 fill-current ml-0.5" aria-hidden="true" />
              </span>
              <span className="text-[10.5px] font-bold text-[#1E1B2E] leading-tight">
                Watch
                <br />
                &amp; Explore
              </span>
            </button>

            <button
              type="button"
              onClick={handleRightShopLook}
              className="bg-white/95 hover:bg-white rounded-2xl p-2.5 border border-[#ECE6F6] shadow-[0_6px_18px_rgba(109,40,217,0.06)] hover:-translate-y-0.5 transition-all flex flex-col items-center text-center cursor-pointer"
            >
              <span className="w-8 h-8 rounded-full bg-[#FFF1E8] text-[#FF6845] flex items-center justify-center mb-1.5">
                <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              <span className="text-[10.5px] font-bold text-[#1E1B2E] leading-tight">
                Add to
                <br />
                Cart Instantly
              </span>
            </button>

            <Link
              to="/collection"
              className="bg-white/95 hover:bg-white rounded-2xl p-2.5 border border-[#ECE6F6] shadow-[0_6px_18px_rgba(109,40,217,0.06)] hover:-translate-y-0.5 transition-all flex flex-col items-center text-center cursor-pointer"
            >
              <span className="w-8 h-8 rounded-full bg-[#F3EEFF] text-[#7C3AED] flex items-center justify-center mb-1.5">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              <span className="text-[10.5px] font-bold text-[#1E1B2E] leading-tight">
                Shop the
                <br />
                Look
              </span>
            </Link>
          </div>

          {/* Primary + Secondary CTAs */}
          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-1">
            <button
              type="button"
              onClick={handleExploreStudio}
              className="group bg-[#6D28D9] hover:bg-[#5B21B6] active:scale-[0.98] text-white rounded-full px-5 py-2.5 text-[12.5px] font-semibold inline-flex items-center gap-2 shadow-[0_10px_24px_rgba(109,40,217,0.28)] hover:shadow-[0_14px_28px_rgba(109,40,217,0.36)] transition-all cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              <span>Explore Studio</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </button>

            <Link
              to="/about"
              className="bg-white/90 hover:bg-white text-[#1E1B2E] border border-[#D7CFE6] hover:border-[#6D28D9] rounded-full px-5 py-2.5 text-[12.5px] font-semibold transition-all"
            >
              Learn More
            </Link>
          </div>

          {/* Reel Progress Dots */}
          <div className="flex items-center gap-1.5 pt-1">
            {dotIndices.map((reel, idx) => {
              const isCurrent = idx === activeVideoIndex % Math.max(1, dotIndices.length);
              return (
                <button
                  key={`${reel._id}-dot`}
                  type="button"
                  onClick={() => scrollToReel(idx)}
                  aria-label={`Jump to studio reel ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                    isCurrent ? 'w-5 bg-[#6D28D9]' : 'w-1.5 bg-[#D4CBE6] hover:bg-[#A78BFA]'
                  }`}
                />
              );
            })}
          </div>
        </motion.div>

        {/* CENTER ZONE: Sleek Device-Proportioned Smartphone Frame */}
        <motion.div
          ref={phoneSectionRef}
          className="md:col-span-6 lg:col-span-4 flex flex-col items-center justify-center relative"
          initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.08 }}
        >
          {/* Compact Proportioned Smartphone Chassis */}
          <div className="relative w-[min(86vw,292px)] sm:w-[288px] lg:w-[266px] xl:w-[292px] h-[min(70dvh,535px)] sm:h-[550px] lg:h-[515px] xl:h-[565px] max-h-[76dvh] rounded-[38px] sm:rounded-[42px] bg-[#18161E] p-[6px] sm:p-[7px] shadow-[0_28px_65px_-14px_rgba(91,33,182,0.34)] ring-1 ring-white/40">
            {/* Subtle Physical Side Buttons (Desktop/Tablet Polish) */}
            <span aria-hidden="true" className="hidden sm:block absolute -left-[2.5px] top-24 w-[2.5px] h-8 bg-[#2E2B38] rounded-l-sm" />
            <span aria-hidden="true" className="hidden sm:block absolute -left-[2.5px] top-36 w-[2.5px] h-11 bg-[#2E2B38] rounded-l-sm" />
            <span aria-hidden="true" className="hidden sm:block absolute -right-[2.5px] top-28 w-[2.5px] h-12 bg-[#2E2B38] rounded-r-sm" />

            {/* Phone Inner Screen */}
            <div className="relative w-full h-full rounded-[32px] sm:rounded-[35px] overflow-hidden bg-black">
              {/* iOS-Style Status Bar + Dynamic Island */}
              <div className="pointer-events-none absolute inset-x-0 top-0 pt-2.5 px-5 flex items-center justify-between text-[10px] font-semibold text-white z-30">
                <span>9:41</span>
                {/* Dynamic Island */}
                <span className="w-[74px] h-[19px] bg-black rounded-full border border-white/10 shadow-inner" />
                <span className="flex items-center gap-1">
                  <span className="w-3 h-2 border border-white/80 rounded-[2px] flex items-center p-[1px]">
                    <span className="w-full h-full bg-white rounded-[1px]" />
                  </span>
                </span>
              </div>

              {/* In-Phone Navigation Tabs (For You / Trending / New + Search) */}
              <div className="absolute inset-x-0 top-9 px-3 flex items-center justify-between gap-1.5 z-30">
                <div className="flex items-center gap-1">
                  {STUDIO_TABS.map((tab) => {
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition-all cursor-pointer ${
                          active
                            ? 'bg-white text-[#171717] shadow-sm'
                            : 'text-white/85 hover:text-white bg-black/25 backdrop-blur-xs'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setShowPhoneSearch((prev) => !prev)}
                  aria-label="Search studio looks"
                  className="w-7 h-7 rounded-full bg-black/35 backdrop-blur-md border border-white/20 text-white flex items-center justify-center hover:bg-black/55 transition cursor-pointer"
                >
                  {showPhoneSearch ? (
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Search className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>

              {/* Quick In-Phone Search Input */}
              {showPhoneSearch && (
                <div className="absolute inset-x-3 top-[70px] z-30">
                  <input
                    type="text"
                    value={phoneQuery}
                    onChange={(e) => setPhoneQuery(e.target.value)}
                    placeholder="Filter studio looks..."
                    className="w-full px-3 py-1.5 rounded-full bg-black/75 backdrop-blur-md border border-white/25 text-white placeholder:text-white/60 text-[11px] outline-none focus:border-white"
                  />
                </div>
              )}

              {/* Snap-Scrolling Vertical Reels Container */}
              <div
                ref={containerRef}
                className="w-full h-full overflow-y-scroll snap-y snap-mandatory scrollbar-hide"
              >
                {displayReels.map((video, index) => (
                  <div
                    key={`${video._id}-${index}`}
                    data-index={index}
                    className="video-container-snap w-full h-full snap-start relative shrink-0 overflow-hidden"
                  >
                    <DiscoverVideoPlayer
                      video={video}
                      isActive={activeVideoIndex === index}
                      reels={displayReels}
                      activeIndex={activeVideoIndex}
                      onSelectReel={scrollToReel}
                    />
                  </div>
                ))}

                {loading && videos.length > 0 && (
                  <div className="w-full h-16 flex items-center justify-center bg-black">
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Soft Lavender Ground Glow Under Phone */}
          <div
            aria-hidden="true"
            className="mt-2 w-48 sm:w-56 h-4 rounded-full bg-[#A78BFA]/35 blur-lg pointer-events-none"
          />
        </motion.div>

        {/* RIGHT ZONE: 3 Stacked Interactive Highlight Cards */}
        <motion.div
          className="md:col-span-6 lg:col-span-4 flex flex-col gap-3.5 sm:gap-4 max-w-md mx-auto md:mx-0 lg:max-w-none w-full"
          initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.14 }}
        >
          {/* Card 1: Shop the Look */}
          <button
            type="button"
            onClick={handleRightShopLook}
            className="group w-full text-left bg-white/95 hover:bg-white rounded-[20px] p-4 border border-[#EDE8F6] shadow-[0_10px_28px_rgba(30,27,46,0.05)] hover:shadow-[0_14px_32px_rgba(109,40,217,0.10)] hover:-translate-y-0.5 transition-all duration-300 flex items-center gap-3.5 cursor-pointer"
          >
            <span className="w-10 h-10 rounded-full bg-[#F3EEFF] text-[#6D28D9] flex items-center justify-center shrink-0">
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="flex-1 min-w-0">
              <h2 className="text-[14px] font-bold text-[#1E1B2E]">Shop the Look</h2>
              <p className="text-[11.5px] text-[#5F5B70] leading-snug mt-0.5">
                See something you like? Tap <strong className="text-[#1E1B2E]">&ldquo;Add to Cart&rdquo;</strong> directly on the video.
              </p>
            </div>
            <span
              aria-hidden="true"
              className="w-7 h-7 rounded-full border border-[#E6E0F2] text-[#1E1B2E] group-hover:border-[#6D28D9] group-hover:text-[#6D28D9] flex items-center justify-center shrink-0 transition-colors"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </span>
          </button>

          {/* Card 2: Swipe Up (Signature Lavender-Violet Gradient Highlight Card) */}
          <button
            type="button"
            onClick={handleRightSwipeUp}
            className="group w-full text-left bg-gradient-to-r from-[#F4EEFF] via-[#E5D8FD] to-[#C8B1FA] rounded-[20px] p-4 border border-[#C7B4F8] shadow-[0_14px_32px_rgba(109,40,217,0.14)] hover:shadow-[0_18px_36px_rgba(109,40,217,0.22)] hover:-translate-y-0.5 transition-all duration-300 flex items-center gap-3.5 cursor-pointer"
          >
            <span className="w-10 h-10 rounded-full bg-white text-[#FF6845] shadow-sm flex items-center justify-center shrink-0">
              <Flame className="w-4 h-4 fill-current" aria-hidden="true" />
            </span>
            <div className="flex-1 min-w-0">
              <h2 className="text-[14px] font-bold text-[#1E1B2E]">Swipe Up</h2>
              <p className="text-[11.5px] text-[#4C4366] leading-snug mt-0.5">
                Scroll vertically to discover endless fashion inspiration.
              </p>
            </div>
            <span
              aria-hidden="true"
              className="w-7 h-7 rounded-full bg-white/90 text-[#1E1B2E] group-hover:translate-x-0.5 flex items-center justify-center shrink-0 shadow-xs transition-transform"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </span>
          </button>

          {/* Card 3: Trending Now */}
          <button
            type="button"
            onClick={handleRightTrending}
            className="group w-full text-left bg-white/95 hover:bg-white rounded-[20px] p-4 border border-[#EDE8F6] shadow-[0_10px_28px_rgba(30,27,46,0.05)] hover:shadow-[0_14px_32px_rgba(109,40,217,0.10)] hover:-translate-y-0.5 transition-all duration-300 flex items-center gap-3.5 cursor-pointer"
          >
            <span className="w-10 h-10 rounded-full bg-[#FFF3E6] text-[#F59E0B] flex items-center justify-center shrink-0">
              <Crown className="w-4 h-4 fill-current" aria-hidden="true" />
            </span>
            <div className="flex-1 min-w-0">
              <h2 className="text-[14px] font-bold text-[#1E1B2E]">Trending Now</h2>
              <p className="text-[11.5px] text-[#5F5B70] leading-snug mt-0.5">
                Explore what&apos;s viral in fashion right now.
              </p>
            </div>
            <span
              aria-hidden="true"
              className="w-7 h-7 rounded-full border border-[#E6E0F2] text-[#1E1B2E] group-hover:border-[#F59E0B] group-hover:text-[#D97706] flex items-center justify-center shrink-0 transition-colors"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </span>
          </button>
        </motion.div>
      </div>
    </section>
  );
};

export default Discover;
