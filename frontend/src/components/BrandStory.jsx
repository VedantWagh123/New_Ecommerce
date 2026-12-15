import { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, useInView, useReducedMotion } from 'framer-motion';
import {
  Shirt,
  Leaf,
  ArrowRight,
  Calendar,
  Gem,
  Scissors,
  Infinity as InfinityIcon,
  Play,
  Pause,
  MapPin,
  Users,
  X,
  ChevronLeft,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import { assets } from '../assets/assets';

const HEADING_PREFIX = 'Crafted for Timeless ';
const TYPEWRITER_WORDS = ['Elegance', 'Comfort', 'Poise', 'Grace'];

const MATERIAL_TILES = [
  {
    id: 'knit',
    src: assets.philosophy_knit,
    alt: 'Soft brushed oatmeal knit and linen fabric weave',
    label: 'Breathable Weaves',
    chapterIndex: 0,
  },
  {
    id: 'button',
    src: assets.philosophy_button,
    alt: 'Natural horn button stitched neatly on woven linen',
    label: 'Signature Finishes',
    chapterIndex: 1,
  },
  {
    id: 'cotton',
    src: assets.philosophy_cotton,
    alt: 'Raw organic white cotton bolls on natural linen',
    label: 'Organic Cotton',
    chapterIndex: 2,
  },
];

const PHILOSOPHY_PILLARS = [
  {
    id: 'sustainable',
    icon: Leaf,
    line1: 'Sustainable',
    line2: 'Choices',
  },
  {
    id: 'materials',
    icon: Gem,
    line1: 'Premium',
    line2: 'Materials',
  },
  {
    id: 'craftsmanship',
    icon: Scissors,
    line1: 'Thoughtful',
    line2: 'Craftsmanship',
  },
  {
    id: 'longevity',
    icon: InfinityIcon,
    line1: 'Long-Lasting',
    line2: 'Style',
  },
];

const HERITAGE_METRICS = [
  {
    id: 'established',
    icon: Calendar,
    text: 'Established in 2024',
  },
  {
    id: 'quality',
    icon: MapPin,
    text: 'Handcrafted Quality',
  },
  {
    id: 'customers',
    icon: Users,
    text: 'Trusted by 10K+ Customers',
  },
];

const STORY_CHAPTERS = [
  {
    id: 'weaves',
    step: '01 / 03',
    eyebrow: 'Pure Materials',
    title: 'Airy Linen & Breathable Knits',
    image: assets.philosophy_knit,
    description:
      'Every Forever garment begins with long-staple natural fibers loomed for effortless drape, year-round breathability, and softness that deepens with every wear.',
    highlight: 'OEKO-TEX Certified Natural Yarns',
  },
  {
    id: 'tailoring',
    step: '02 / 03',
    eyebrow: 'Atelier Precision',
    title: 'Thoughtful Details & Horn Buttons',
    image: assets.philosophy_button,
    description:
      'From reinforced French seams to carved natural buttons and balanced collars, our artisans inspect every stitch so silhouettes hold their structure season after season.',
    highlight: 'Small-Batch Quality Control',
  },
  {
    id: 'origins',
    step: '03 / 03',
    eyebrow: 'Conscious Roots',
    title: 'Grown Responsibly, Designed to Last',
    image: assets.philosophy_cotton,
    description:
      'We partner with responsible cotton growers and dye houses using low-impact water stewardship—replacing fleeting fast fashion with timeless wardrobe staples.',
    highlight: 'Trusted by 10K+ Mindful Wardrobes',
  },
];

function useHeadingTypewriter(prefix, words, started) {
  const [phase, setPhase] = useState('prefix');
  const [prefixCount, setPrefixCount] = useState(0);
  const [wordIndex, setWordIndex] = useState(0);
  const [suffixCount, setSuffixCount] = useState(0);

  useEffect(() => {
    if (!started) return undefined;

    if (phase === 'prefix') {
      if (prefixCount < prefix.length) {
        const timer = setTimeout(() => setPrefixCount((prev) => prev + 1), prefixCount === 0 ? 120 : 48);
        return () => clearTimeout(timer);
      }
      const timer = setTimeout(() => setPhase('typing'), 80);
      return () => clearTimeout(timer);
    }

    const currentWord = words[wordIndex];

    if (phase === 'typing') {
      if (suffixCount < currentWord.length) {
        const timer = setTimeout(() => setSuffixCount((prev) => prev + 1), 78);
        return () => clearTimeout(timer);
      }
      const pauseTimer = setTimeout(() => setPhase('deleting'), 1550);
      return () => clearTimeout(pauseTimer);
    }

    if (phase === 'deleting') {
      if (suffixCount > 0) {
        const timer = setTimeout(() => setSuffixCount((prev) => prev - 1), 42);
        return () => clearTimeout(timer);
      }
      const nextTimer = setTimeout(() => {
        setWordIndex((prev) => (prev + 1) % words.length);
        setPhase('typing');
      }, 220);
      return () => clearTimeout(nextTimer);
    }

    return undefined;
  }, [prefix, words, started, phase, prefixCount, wordIndex, suffixCount]);

  return {
    typedPrefix: prefix.slice(0, prefixCount),
    typedWord: words[wordIndex].slice(0, suffixCount),
    isTypingPrefix: phase === 'prefix' && prefixCount < prefix.length,
  };
}

const BrandStory = () => {
  const navigate = useNavigate();
  const sectionRef = useRef(null);
  const isInView = useInView(sectionRef, { once: true, amount: 0.08 });
  const shouldReduceMotion = Boolean(useReducedMotion());
  const [typewriterStarted, setTypewriterStarted] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setTypewriterStarted(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setTypewriterStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.05 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const { typedPrefix, typedWord, isTypingPrefix } = useHeadingTypewriter(
    HEADING_PREFIX,
    TYPEWRITER_WORDS,
    typewriterStarted
  );

  const [storyOpen, setStoryOpen] = useState(false);
  const [activeChapter, setActiveChapter] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0);

  const openStoryAt = useCallback((chapterIndex = 0) => {
    setActiveChapter(chapterIndex);
    setProgress(0);
    setIsPlaying(true);
    setStoryOpen(true);
  }, []);

  const closeStory = useCallback(() => {
    setStoryOpen(false);
    setIsPlaying(false);
  }, []);

  const handlePrevChapter = useCallback(() => {
    setActiveChapter((prev) => (prev === 0 ? STORY_CHAPTERS.length - 1 : prev - 1));
    setProgress(0);
  }, []);

  const handleNextChapter = useCallback(() => {
    setActiveChapter((prev) => (prev + 1) % STORY_CHAPTERS.length);
    setProgress(0);
  }, []);

  useEffect(() => {
    if (!storyOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeStory();
      } else if (e.key === 'ArrowRight') {
        handleNextChapter();
      } else if (e.key === 'ArrowLeft') {
        handlePrevChapter();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [storyOpen, closeStory, handleNextChapter, handlePrevChapter]);

  useEffect(() => {
    if (!storyOpen || !isPlaying) return undefined;

    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          setActiveChapter((chap) => (chap + 1) % STORY_CHAPTERS.length);
          return 0;
        }
        return prev + 1.25;
      });
    }, 65);

    return () => clearInterval(interval);
  }, [storyOpen, isPlaying]);

  const fadeUp = {
    hidden: shouldReduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 },
    visible: (delay = 0) => ({
      opacity: 1,
      y: 0,
      transition: shouldReduceMotion
        ? { duration: 0 }
        : { duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] },
    }),
  };

  const currentChapter = STORY_CHAPTERS[activeChapter];

  return (
    <section
      ref={sectionRef}
      aria-label="Our Brand Philosophy"
      className="relative my-6 sm:my-8 bg-gradient-to-br from-[#FCF9F4] via-[#FFF9F2] to-[#FDF4EB] rounded-[24px] sm:rounded-[30px] border border-[#EDE2D4]/90 py-7 sm:py-9 lg:py-10 px-4 sm:px-7 lg:px-8 xl:px-10 overflow-hidden shadow-[0_14px_40px_rgba(23,23,23,0.04)]"
    >
      {/* Ambient Bottom-Left Translucent Sage-Emerald Silk Sweep */}
      <svg
        aria-hidden="true"
        viewBox="0 0 420 260"
        fill="none"
        className="pointer-events-none select-none absolute left-0 bottom-0 w-52 sm:w-80 lg:w-96 h-auto"
      >
        <defs>
          <linearGradient id="brandLeftSageWashA" x1="0" y1="260" x2="340" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0D5C3E" stopOpacity="0.24" />
            <stop offset="50%" stopColor="#77AE90" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#0D5C3E" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="brandLeftSageWashB" x1="20" y1="260" x2="290" y2="110" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#8BBAA0" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#0D5C3E" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0 18C52 96 136 168 355 260H0V18Z"
          fill="url(#brandLeftSageWashA)"
        />
        <path
          d="M0 108C74 164 162 212 310 260H0V108Z"
          fill="url(#brandLeftSageWashB)"
        />
      </svg>

      {/* Flowing Translucent Coral + Sage Silk Waves (Bottom-Right Corner) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 580 320"
        fill="none"
        className="animate-silk-breathe pointer-events-none select-none absolute right-0 bottom-0 w-56 sm:w-[370px] lg:w-[450px] h-auto"
      >
        <defs>
          <linearGradient id="brandCoralSilk" x1="170" y1="310" x2="575" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F5A17D" stopOpacity="0.02" />
            <stop offset="45%" stopColor="#F2946C" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#E66A2C" stopOpacity="0.34" />
          </linearGradient>
          <linearGradient id="brandSageSilk" x1="130" y1="320" x2="580" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0D5C3E" stopOpacity="0.02" />
            <stop offset="55%" stopColor="#85B399" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#0D5C3E" stopOpacity="0.24" />
          </linearGradient>
        </defs>
        <path
          d="M110 320C235 270 336 196 446 108C504 62 546 24 580 0V320H110Z"
          fill="url(#brandCoralSilk)"
        />
        <path
          d="M190 320C298 282 384 234 480 182C528 156 556 136 580 112V320H190Z"
          fill="url(#brandSageSilk)"
        />
        <path
          d="M150 320C274 264 374 196 476 116C520 82 552 50 580 22"
          stroke="#E66A2C"
          strokeOpacity="0.16"
          strokeWidth="1.1"
        />
      </svg>

      {/* Delicate Atelier Dressmaker Mannequin, Thread Spool & Flowing Stitch (Far Right xl+) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 210 320"
        fill="none"
        className="hidden xl:block pointer-events-none select-none absolute right-4 2xl:right-7 top-4 bottom-4 w-[132px] 2xl:w-[148px] h-[calc(100%-32px)] text-[#6F655D]"
      >
        {/* Neck Cap */}
        <motion.path
          d="M120 18C120 15 134 15 134 18V27C134 29.5 120 29.5 120 27V18Z"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeOpacity="0.72"
          initial={shouldReduceMotion ? false : { pathLength: 0, opacity: 0 }}
          animate={isInView ? { pathLength: 1, opacity: 1 } : undefined}
          transition={{ duration: 0.7, delay: 0.15, ease: 'easeOut' }}
        />
        {/* Sculpted Dress Form Silhouette */}
        <motion.path
          d="M118 30C99 36 82 47 80 62C78 81 94 103 96 122C98 138 85 166 83 191C104 198 150 198 171 191C169 166 156 138 158 122C160 103 176 81 174 62C172 47 155 36 136 30"
          stroke="currentColor"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeOpacity="0.68"
          initial={shouldReduceMotion ? false : { pathLength: 0, opacity: 0 }}
          animate={isInView ? { pathLength: 1, opacity: 1 } : undefined}
          transition={{ duration: 1.25, delay: 0.25, ease: 'easeInOut' }}
        />
        {/* Princess Seams, Collar & Waistline Detail */}
        <motion.path
          d="M127 30V196M109 34C104 72 108 126 104 194M145 34C150 72 146 126 150 194M96 122C112 128 142 128 158 122M88 68C108 77 146 77 166 68"
          stroke="currentColor"
          strokeWidth="0.9"
          strokeOpacity="0.42"
          initial={shouldReduceMotion ? false : { pathLength: 0, opacity: 0 }}
          animate={isInView ? { pathLength: 1, opacity: 1 } : undefined}
          transition={{ duration: 1.1, delay: 0.45, ease: 'easeOut' }}
        />
        {/* Central Stand Pole & Tripod Base */}
        <motion.path
          d="M127 197V266M119 203H135M127 254L104 275M127 254L150 275M127 265V279"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeOpacity="0.58"
          initial={shouldReduceMotion ? false : { pathLength: 0, opacity: 0 }}
          animate={isInView ? { pathLength: 1, opacity: 1 } : undefined}
          transition={{ duration: 0.85, delay: 0.7, ease: 'easeOut' }}
        />
        {/* Thread Spool */}
        <motion.path
          d="M34 226C34 222 64 222 64 226C64 230 34 230 34 226ZM34 268C34 272 64 272 64 268M38 229V266M60 229V266M38 236C45 238 53 238 60 236M38 243C45 245 53 245 60 243M38 250C45 252 53 252 60 250M38 257C45 259 53 259 60 257"
          stroke="currentColor"
          strokeWidth="1.05"
          strokeLinecap="round"
          strokeOpacity="0.58"
          initial={shouldReduceMotion ? false : { pathLength: 0, opacity: 0 }}
          animate={isInView ? { pathLength: 1, opacity: 1 } : undefined}
          transition={{ duration: 0.95, delay: 0.8, ease: 'easeOut' }}
        />
        {/* Flowing Thread Line */}
        <motion.path
          d="M60 261C88 278 118 296 150 282C172 272 186 244 206 232"
          stroke="currentColor"
          strokeWidth="1"
          strokeLinecap="round"
          strokeOpacity="0.46"
          initial={shouldReduceMotion ? false : { pathLength: 0, opacity: 0 }}
          animate={isInView ? { pathLength: 1, opacity: 1 } : undefined}
          transition={{ duration: 1.0, delay: 0.95, ease: 'easeOut' }}
        />
      </svg>

      {/* Main Content Container */}
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-[330px_1fr] xl:grid-cols-[365px_1fr] 2xl:grid-cols-[395px_1fr] gap-8 lg:gap-9 xl:gap-11 items-center relative z-10">
        {/* LEFT COLUMN: Editorial Portrait + Emerald Bar + Floating Badges + 3 Stacked Material Squares */}
        <motion.div
          className="flex items-center justify-center"
          variants={fadeUp}
          initial="hidden"
          animate={isInView ? 'visible' : 'hidden'}
          custom={0.05}
        >
          <div className="relative w-full max-w-[345px] sm:max-w-[390px] lg:max-w-none mx-auto px-2 sm:px-3 lg:px-1">
            <div className="grid grid-cols-[1fr_72px] sm:grid-cols-[1fr_84px] lg:grid-cols-[1fr_78px] xl:grid-cols-[1fr_86px] gap-2.5 sm:gap-3 items-center">
              {/* Portrait Frame Wrapper */}
              <div className="relative group">
                {/* Sleek Dark Emerald Accent Strip Along Left Edge */}
                <div
                  aria-hidden="true"
                  className="absolute -left-2.5 sm:-left-3 top-3 bottom-3 w-7 sm:w-8 rounded-l-[16px] bg-gradient-to-b from-[#135D40] via-[#0D4F35] to-[#083B27] shadow-[0_10px_24px_rgba(13,92,62,0.22)] flex items-center justify-center overflow-hidden"
                >
                  <span className="-rotate-90 whitespace-nowrap text-[7.5px] sm:text-[8.5px] tracking-[0.34em] uppercase font-semibold text-white/55 select-none">
                    Forever Fashion
                  </span>
                </div>

                {/* Main Editorial Portrait Card */}
                <div className="relative z-10 aspect-[3/3.65] w-full rounded-[20px] sm:rounded-[22px] overflow-hidden bg-[#F2EBE1] border border-[#EAE0D2] shadow-[0_16px_38px_rgba(20,25,22,0.10)]">
                  <img
                    src={assets.brand_philosophy_v3}
                    alt="Minimalist luxury linen fashion editorial portrait"
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover object-top transition-transform duration-[1600ms] ease-out group-hover:scale-105"
                  />
                </div>

                {/* Top-Left Floating Pill: Timeless Style */}
                <div className="animate-hero-float absolute -left-3 sm:-left-6 top-5 sm:top-6 bg-white/95 backdrop-blur-md rounded-[16px] sm:rounded-[18px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 shadow-[0_12px_28px_rgba(18,28,22,0.09)] border border-[#F0EAE0] flex items-center gap-2 sm:gap-2.5 z-20">
                  <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#F7F4EF] border border-[#E6DFD5] flex items-center justify-center text-[#1F1E1C] shrink-0">
                    <Shirt className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={1.65} aria-hidden="true" />
                  </span>
                  <span className="text-[10.5px] sm:text-[11px] font-bold text-[#171717] leading-[1.18]">
                    Timeless
                    <br />
                    Style
                  </span>
                </div>

                {/* Bottom-Right Floating Pill: Refined Quality */}
                <div className="animate-hero-float-delayed absolute -right-2.5 sm:-right-4 -bottom-2.5 sm:bottom-2 bg-white/95 backdrop-blur-md rounded-[16px] sm:rounded-[18px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 shadow-[0_12px_28px_rgba(18,28,22,0.09)] border border-[#F0EAE0] flex items-center gap-2 sm:gap-2.5 z-20">
                  <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#E5F2EA] border border-[#CBE4D4] flex items-center justify-center text-[#0D5C3E] shrink-0">
                    <Leaf className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <span className="text-[10.5px] sm:text-[11px] font-bold text-[#171717] leading-[1.18]">
                    Refined
                    <br />
                    Quality
                  </span>
                </div>
              </div>

              {/* 3 Vertical Stacked Craft & Material Detail Squares */}
              <div className="flex flex-col justify-center gap-2 sm:gap-2.5">
                {MATERIAL_TILES.map((tile, idx) => (
                  <motion.button
                    key={tile.id}
                    type="button"
                    onClick={() => openStoryAt(tile.chapterIndex)}
                    title={`Explore ${tile.label}`}
                    aria-label={`Explore ${tile.label}`}
                    variants={fadeUp}
                    initial="hidden"
                    animate={isInView ? 'visible' : 'hidden'}
                    custom={0.14 + idx * 0.08}
                    whileHover={shouldReduceMotion ? undefined : { y: -2, scale: 1.04 }}
                    whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
                    className="group/tile relative w-full aspect-square rounded-[13px] sm:rounded-[15px] overflow-hidden border-2 border-white bg-[#F2EAE0] shadow-[0_8px_18px_rgba(23,23,23,0.08)] hover:shadow-[0_12px_24px_rgba(13,92,62,0.16)] hover:border-[#0D5C3E]/40 transition-all duration-300 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D5C3E]"
                  >
                    <img
                      src={tile.src}
                      alt={tile.alt}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover/tile:scale-110"
                    />
                  </motion.button>
                ))}
              </div>
            </div>
          </div>
        </motion.div>

        {/* RIGHT COLUMN: Philosophy Copy, Typewriter Headline, 4 Clean Line Pillars, CTAs & Heritage Strip */}
        <div className="flex flex-col space-y-4 xl:pr-24 2xl:pr-28 min-w-0">
          {/* Eyebrow + Typewriter Heading */}
          <motion.div
            className="space-y-2"
            variants={fadeUp}
            initial="hidden"
            animate={isInView ? 'visible' : 'hidden'}
            custom={0.1}
          >
            <div className="flex items-center gap-3">
              <span className="w-6 h-[1.5px] bg-[#0D5C3E] rounded-full" aria-hidden="true" />
              <p className="text-[#0D5C3E] text-[11px] sm:text-xs tracking-[0.26em] uppercase font-bold">
                Our Philosophy
              </p>
            </div>

            <h2 className="text-[26px] sm:text-[32px] lg:text-[30px] xl:text-[33px] 2xl:text-[38px] font-editorial font-medium text-[#1A1A1A] leading-[1.15] tracking-[-0.015em] min-h-[2.45em] xl:min-h-[1.22em]">
              <span className="sr-only">Crafted for Timeless Elegance</span>
              <span aria-hidden="true">
                <span>{typedPrefix}</span>
                {isTypingPrefix ? (
                  <span className="animate-typewriter-cursor inline-block w-[2.5px] h-[0.82em] ml-0.5 align-[-0.06em] rounded-full bg-[#1A1A1A]" />
                ) : (
                  <span className="inline-block">
                    <span className="font-stylish italic font-bold text-[1.12em] text-[#E66A2C]">
                      {typedWord}
                    </span>
                    <span className="animate-typewriter-cursor inline-block w-[2.5px] h-[0.82em] ml-1 align-[-0.06em] rounded-full bg-[#E66A2C]" />
                  </span>
                )}
              </span>
            </h2>
          </motion.div>

          {/* Editorial Description */}
          <motion.p
            className="text-[#57524B] text-[13.5px] sm:text-[14.5px] leading-[1.65] font-normal max-w-[515px]"
            variants={fadeUp}
            initial="hidden"
            animate={isInView ? 'visible' : 'hidden'}
            custom={0.18}
          >
            We believe in refined simplicity—where every detail speaks of quality,
            and every piece is designed to last beyond fleeting trends.
          </motion.p>

          {/* 4 Minimalist Line-Icon Pillars Separated by Clean Hairline Dividers */}
          <motion.div
            className="grid grid-cols-2 sm:grid-cols-4 gap-y-4 py-1.5 max-w-[540px]"
            variants={fadeUp}
            initial="hidden"
            animate={isInView ? 'visible' : 'hidden'}
            custom={0.25}
          >
            {PHILOSOPHY_PILLARS.map((pillar, idx) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.id}
                  className={`group/pillar flex flex-col items-center text-center px-2 ${
                    idx < PHILOSOPHY_PILLARS.length - 1 ? 'sm:border-r sm:border-[#E6DDD2]' : ''
                  }`}
                >
                  <Icon
                    className="w-5 h-5 sm:w-[22px] sm:h-[22px] text-[#0D5C3E] group-hover/pillar:text-[#E66A2C] mb-1.5 transition-all duration-300 group-hover/pillar:-translate-y-0.5"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <span className="text-[11px] sm:text-[11.5px] font-medium text-[#2A2826] leading-[1.3]">
                    {pillar.line1}
                    <br />
                    {pillar.line2}
                  </span>
                </div>
              );
            })}
          </motion.div>

          {/* Dual CTA Row: Discover Our Roots + Our Story (2 min) */}
          <motion.div
            className="flex flex-wrap items-center gap-4 sm:gap-6 pt-1"
            variants={fadeUp}
            initial="hidden"
            animate={isInView ? 'visible' : 'hidden'}
            custom={0.32}
          >
            <button
              type="button"
              onClick={() => navigate('/about')}
              className="group bg-[#0D5C3E] hover:bg-[#09472E] active:scale-[0.98] text-white rounded-full px-5 sm:px-6 py-2.5 sm:py-3 text-[12px] sm:text-[13px] font-semibold tracking-wide inline-flex items-center gap-2.5 shadow-[0_10px_24px_rgba(13,92,62,0.24)] hover:shadow-[0_14px_28px_rgba(13,92,62,0.32)] hover:-translate-y-0.5 transition-all duration-300 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0D5C3E]"
            >
              <span>Discover Our Roots</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => openStoryAt(0)}
              className="group inline-flex items-center gap-3 cursor-pointer rounded-full pr-2 py-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E66A2C]"
            >
              <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white border border-[#EFE6DA] shadow-[0_8px_20px_rgba(23,23,23,0.08)] group-hover:scale-105 group-hover:border-[#E66A2C]/40 group-hover:shadow-[0_10px_24px_rgba(230,106,44,0.18)] flex items-center justify-center transition-all duration-300 shrink-0">
                <Play className="w-3.5 h-3.5 fill-[#E66A2C] text-[#E66A2C] ml-0.5" aria-hidden="true" />
              </span>
              <span className="text-left leading-tight">
                <span className="block text-[12px] sm:text-[13px] font-bold text-[#171717] group-hover:text-[#E66A2C] transition-colors">
                  Our Story
                </span>
                <span className="block text-[10.5px] sm:text-[11px] text-[#78716A] font-medium mt-0.5">
                  2 min
                </span>
              </span>
            </button>
          </motion.div>

          {/* Clean Heritage Footer Metadata Strip */}
          <motion.div
            className="pt-3.5 mt-1 border-t border-[#ECE4DA] flex flex-wrap items-center gap-x-5 sm:gap-x-7 gap-y-2 text-[9.5px] sm:text-[10px] text-[#5C5852] tracking-[0.14em] uppercase font-medium"
            variants={fadeUp}
            initial="hidden"
            animate={isInView ? 'visible' : 'hidden'}
            custom={0.38}
          >
            {HERITAGE_METRICS.map((metric) => {
              const Icon = metric.icon;
              return (
                <span key={metric.id} className="inline-flex items-center gap-1.5">
                  <Icon className="w-3.5 h-3.5 text-[#5A655E] shrink-0" strokeWidth={1.65} aria-hidden="true" />
                  <span>{metric.text}</span>
                </span>
              );
            })}
          </motion.div>
        </div>
      </div>

      {/* Interactive "Our Story" Atelier Modal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {storyOpen && (
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-label="Forever Fashion Brand Story"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22 }}
                onClick={closeStory}
                className="fixed inset-0 z-[90] bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
              >
                <motion.div
                  initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.96, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  onClick={(e) => e.stopPropagation()}
                  className="relative w-full max-w-2xl bg-[#FFFDF9] rounded-[24px] sm:rounded-[28px] border border-[#EAE0D2] shadow-[0_30px_80px_rgba(0,0,0,0.35)] overflow-hidden"
                >
                  {/* Top Chapter Progress Bars */}
                  <div className="px-4 sm:px-6 pt-4 pb-2 flex items-center gap-2">
                    {STORY_CHAPTERS.map((chap, idx) => (
                      <button
                        key={chap.id}
                        type="button"
                        onClick={() => {
                          setActiveChapter(idx);
                          setProgress(0);
                        }}
                        aria-label={`Jump to chapter ${idx + 1}: ${chap.title}`}
                        className="flex-1 h-1.5 rounded-full bg-[#EAE2D7] overflow-hidden cursor-pointer"
                      >
                        <span
                          className="block h-full bg-[#0D5C3E] transition-all duration-100 rounded-full"
                          style={{
                            width:
                              idx < activeChapter
                                ? '100%'
                                : idx === activeChapter
                                  ? `${progress}%`
                                  : '0%',
                          }}
                        />
                      </button>
                    ))}
                  </div>

                  {/* Modal Header */}
                  <div className="px-4 sm:px-6 py-2 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E5F2EA] text-[#0D5C3E] text-[10px] font-bold tracking-[0.16em] uppercase">
                        <Sparkles className="w-3 h-3" aria-hidden="true" />
                        <span>Our Story</span>
                      </span>
                      <span className="text-xs font-medium text-[#78716A]">
                        {currentChapter.step}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setIsPlaying((prev) => !prev)}
                        aria-label={isPlaying ? 'Pause story playback' : 'Play story playback'}
                        className="w-8 h-8 rounded-full bg-[#F5EFE7] hover:bg-[#EAE1D5] text-[#171717] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        {isPlaying ? (
                          <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <Play className="w-3.5 h-3.5 ml-0.5" aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={closeStory}
                        aria-label="Close brand story"
                        className="w-8 h-8 rounded-full bg-[#F5EFE7] hover:bg-[#EAE1D5] text-[#171717] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Modal Body */}
                  <div className="p-4 sm:p-6 pt-2 grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
                    <div className="sm:col-span-5 relative aspect-square rounded-[20px] overflow-hidden bg-[#F2EAE0] border border-[#EAE0D2]">
                      <AnimatePresence mode="wait">
                        <motion.img
                          key={currentChapter.id}
                          src={currentChapter.image}
                          alt={currentChapter.title}
                          initial={{ opacity: 0.4, scale: 1.04 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0.4 }}
                          transition={{ duration: 0.35 }}
                          className="w-full h-full object-cover"
                        />
                      </AnimatePresence>
                    </div>

                    <div className="sm:col-span-7 flex flex-col space-y-3">
                      <p className="text-[11px] font-bold tracking-[0.22em] uppercase text-[#E66A2C]">
                        {currentChapter.eyebrow}
                      </p>
                      <h3 className="text-xl sm:text-2xl font-editorial font-semibold text-[#171717] leading-snug">
                        {currentChapter.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#58534C] leading-relaxed">
                        {currentChapter.description}
                      </p>
                      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#F6F1EA] border border-[#EAE0D2] text-[11px] font-semibold text-[#0D5C3E] w-fit">
                        <Leaf className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{currentChapter.highlight}</span>
                      </div>

                      <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#EEE6DC]">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handlePrevChapter}
                            aria-label="Previous chapter"
                            className="w-8 h-8 rounded-full border border-[#DFD5C7] hover:border-[#0D5C3E] text-[#171717] flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={handleNextChapter}
                            aria-label="Next chapter"
                            className="w-8 h-8 rounded-full border border-[#DFD5C7] hover:border-[#0D5C3E] text-[#171717] flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <ChevronRight className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              closeStory();
                              navigate('/about');
                            }}
                            className="px-3.5 py-2 rounded-full border border-[#D8CEC0] hover:border-[#0D5C3E] text-xs font-semibold text-[#171717] transition-colors cursor-pointer"
                          >
                            About Us
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              closeStory();
                              navigate('/collection');
                            }}
                            className="px-4 py-2 rounded-full bg-[#0D5C3E] hover:bg-[#09472E] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <span>Shop Collection</span>
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </section>
  );
};

export default BrandStory;
