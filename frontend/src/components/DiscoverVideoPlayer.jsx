/* eslint-disable react/prop-types */
import { useRef, useState, useEffect, useContext } from 'react';
import { ShopContext } from '../context/ShopContext';
import axios from 'axios';
import { toast } from 'react-toastify';
import { Heart, MessageCircle, Share2, Volume2, VolumeX, ShoppingCart, BadgeCheck, Play } from 'lucide-react';
import { optimizeImageUrl } from '../utils/seo';

function formatCount(num) {
  const n = Number(num) || 0;
  if (n >= 1000) {
    return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return String(n);
}

const DiscoverVideoPlayer = ({
  video,
  isActive,
  reels = [],
  activeIndex = 0,
  onSelectReel,
}) => {
  const videoRef = useRef(null);
  const [isMuted, setIsMuted] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasLiked, setHasLiked] = useState(false);
  const { currency, addToCart, navigate, backendUrl } = useContext(ShopContext);

  const hasVideoStream = Boolean(video?.videoUrl);
  const isShowcaseFallback = Boolean(video?.isShowcaseFallback);
  const product = video?.productId || {};
  const productImage = optimizeImageUrl(
    video?.thumbnailUrl || product?.image?.[0] || '',
    720
  );

  useEffect(() => {
    if (!hasVideoStream || !videoRef.current) {
      setIsPlaying(isActive);
      return;
    }

    if (isActive) {
      videoRef.current
        .play()
        .then(() => {
          setIsPlaying(true);
        })
        .catch(() => {
          setIsPlaying(false);
        });

      if (!isShowcaseFallback && backendUrl && video?._id) {
        axios
          .post(`${backendUrl}/api/discover/metrics`, { id: video._id, metric: 'views' })
          .catch(() => {});
      }
    } else {
      videoRef.current.pause();
      setIsPlaying(false);
    }
  }, [isActive, hasVideoStream, isShowcaseFallback, video?._id, backendUrl]);

  const togglePlay = () => {
    if (!hasVideoStream || !videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  const toggleMute = (e) => {
    e.stopPropagation();
    setIsMuted((prev) => !prev);
  };

  const handleLike = (e) => {
    e.stopPropagation();
    if (!hasLiked) {
      setHasLiked(true);
      if (!isShowcaseFallback && backendUrl && video?._id) {
        axios
          .post(`${backendUrl}/api/discover/metrics`, { id: video._id, metric: 'likes' })
          .catch(() => {});
      }
    } else {
      setHasLiked(false);
    }
  };

  const handleShare = async (e) => {
    e.stopPropagation();
    const targetUrl = product?._id
      ? `${window.location.origin}/product/${product._id}`
      : `${window.location.origin}/discover`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: product?.name || video?.title || 'Forever Studio Look',
          url: targetUrl,
        });
      } else {
        await navigator.clipboard.writeText(targetUrl);
        toast.success('Look link copied!');
      }
    } catch {
      // Ignore user cancel
    }
  };

  const handleProductClick = (e) => {
    e.stopPropagation();
    if (!isShowcaseFallback && backendUrl && video?._id) {
      axios
        .post(`${backendUrl}/api/discover/metrics`, { id: video._id, metric: 'clicks' })
        .catch(() => {});
    }
    if (product?._id) {
      navigate(`/product/${product._id}`);
    } else {
      navigate('/collection');
    }
  };

  const handleAddToCart = (e) => {
    e.stopPropagation();
    if (!isShowcaseFallback && backendUrl && video?._id) {
      axios
        .post(`${backendUrl}/api/discover/metrics`, { id: video._id, metric: 'clicks' })
        .catch(() => {});
    }
    if (product?._id) {
      const size = product.sizes && product.sizes.length > 0 ? product.sizes[0] : 'M';
      addToCart(product._id, size);
    } else {
      navigate('/collection');
    }
  };

  const baseLikes = video?.metrics?.likes ?? 1240;
  const baseComments = video?.metrics?.comments ?? 324;
  const visibleThumbs = reels.slice(0, 4);
  const extraCount = Math.max(0, reels.length - 4);

  return (
    <div className="relative w-full h-full bg-[#120F18] snap-start flex items-center justify-center overflow-hidden select-none">
      {/* Main Vertical Video or Curated Lookbook Image */}
      {hasVideoStream ? (
        <video
          ref={videoRef}
          src={video.videoUrl}
          poster={productImage}
          loop
          muted={isMuted}
          playsInline
          onClick={togglePlay}
          className="h-full w-full object-cover cursor-pointer"
        />
      ) : (
        <img
          src={productImage}
          alt={product?.name || video?.title || 'Forever Studio look'}
          onClick={handleProductClick}
          className="h-full w-full object-cover object-top transition-transform duration-[4500ms] ease-out scale-[1.01] hover:scale-105 cursor-pointer"
        />
      )}

      {/* Subtle Top Scrim for Status Bar & Filter Tabs Readability */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/70 via-black/30 to-transparent z-10"
      />

      {/* Play Indicator When Paused on Real Video */}
      {hasVideoStream && !isPlaying && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
          <div className="w-12 h-12 bg-black/45 backdrop-blur-md rounded-full flex items-center justify-center text-white border border-white/25">
            <Play className="w-5 h-5 fill-current ml-0.5" aria-hidden="true" />
          </div>
        </div>
      )}

      {/* Mute/Unmute Pill (Only for Video Streams, Positioned Cleanly Below Top Tabs) */}
      {hasVideoStream && (
        <button
          type="button"
          onClick={toggleMute}
          aria-label={isMuted ? 'Unmute video' : 'Mute video'}
          className="absolute top-[74px] right-3 z-20 w-8 h-8 rounded-full bg-black/40 backdrop-blur-md border border-white/20 flex items-center justify-center text-white hover:bg-black/65 transition cursor-pointer"
        >
          {isMuted ? (
            <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </button>
      )}

      {/* Right-Side Vertical Social Action Bar */}
      <div className="absolute right-2.5 bottom-[148px] z-20 flex flex-col items-center gap-3 text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.45)]">
        <button
          type="button"
          onClick={handleLike}
          aria-label="Like this look"
          className="flex flex-col items-center gap-0.5 cursor-pointer group"
        >
          <span
            className={`w-9 h-9 rounded-full flex items-center justify-center bg-black/35 backdrop-blur-md border border-white/15 group-hover:scale-105 transition ${
              hasLiked ? 'text-rose-400' : 'text-white'
            }`}
          >
            <Heart
              className="w-4 h-4"
              fill={hasLiked ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
          </span>
          <span className="text-[10px] font-semibold">
            {formatCount(baseLikes + (hasLiked ? 1 : 0))}
          </span>
        </button>

        <button
          type="button"
          onClick={handleProductClick}
          aria-label="View product reviews"
          className="flex flex-col items-center gap-0.5 cursor-pointer group"
        >
          <span className="w-9 h-9 rounded-full flex items-center justify-center bg-black/35 backdrop-blur-md border border-white/15 group-hover:scale-105 transition">
            <MessageCircle className="w-4 h-4" aria-hidden="true" />
          </span>
          <span className="text-[10px] font-semibold">{formatCount(baseComments)}</span>
        </button>

        <button
          type="button"
          onClick={handleShare}
          aria-label="Share this look"
          className="flex flex-col items-center gap-0.5 cursor-pointer group"
        >
          <span className="w-9 h-9 rounded-full flex items-center justify-center bg-black/35 backdrop-blur-md border border-white/15 group-hover:scale-105 transition">
            <Share2 className="w-4 h-4" aria-hidden="true" />
          </span>
          <span className="text-[10px] font-semibold">Share</span>
        </button>
      </div>

      {/* Bottom Scrim + Store Verified Header + Product Bar + Mini Reel Thumbnail Strip */}
      <div className="absolute inset-x-0 bottom-0 p-3 pt-12 z-20 bg-gradient-to-t from-black/95 via-black/70 to-transparent">
        {/* Verified Brand / Creator Row */}
        <div
          onClick={handleProductClick}
          className="flex items-center gap-1.5 mb-1.5 cursor-pointer w-fit"
        >
          <span className="w-5 h-5 rounded-full bg-white flex items-center justify-center shrink-0 shadow-xs">
            <svg className="w-3 h-3 text-[#FF6845]" viewBox="0 0 36 36" fill="none" aria-hidden="true">
              <path
                d="M7 29C7 17.5 14.5 9 29 7C27.5 21 19 27.5 8.5 27.5"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="text-[11px] font-semibold text-white tracking-tight">
            {product?.storeName || 'Forever Fashion'}
          </span>
          <BadgeCheck className="w-3.5 h-3.5 text-sky-400 fill-sky-400/20 shrink-0" aria-hidden="true" />
        </div>

        {/* Product Info + Instant Add-to-Cart Pill */}
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div onClick={handleProductClick} className="min-w-0 flex-1 cursor-pointer">
            <h2 className="text-white font-semibold text-[12px] leading-snug truncate">
              {product?.name || video?.title || 'Curated Look'}
            </h2>
            <p className="text-white/95 font-bold text-[12.5px] mt-0.5">
              {product?.price ? `${currency}${Number(product.price).toLocaleString('en-IN')}` : 'Explore Look'}
            </p>
          </div>

          <button
            type="button"
            onClick={handleAddToCart}
            className="shrink-0 bg-white hover:bg-[#FFF7ED] active:scale-95 text-[#171717] font-bold text-[10.5px] px-3 py-1.5 rounded-full shadow-md inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <ShoppingCart className="w-3 h-3 text-[#6D28D9]" aria-hidden="true" />
            <span>Add to Cart</span>
          </button>
        </div>

        {/* Bottom Mini Reel Strip (Matching Reference Phone UI) */}
        {visibleThumbs.length > 1 && (
          <div className="grid grid-cols-5 gap-1.5 pt-0.5">
            {visibleThumbs.map((reel, idx) => {
              const thumbSrc = optimizeImageUrl(
                reel.thumbnailUrl || reel.productId?.image?.[0] || '',
                160
              );
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={`${reel._id || idx}-thumb`}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onSelectReel) onSelectReel(idx);
                  }}
                  aria-label={`Switch to look ${idx + 1}`}
                  className={`relative aspect-[3/3.6] rounded-lg overflow-hidden border transition-all cursor-pointer ${
                    isSelected
                      ? 'border-white ring-1 ring-white/80 scale-[1.03]'
                      : 'border-white/25 opacity-75 hover:opacity-100'
                  }`}
                >
                  <img
                    src={thumbSrc}
                    alt={reel.productId?.name || reel.title || `Look ${idx + 1}`}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover object-top"
                  />
                  {isSelected && (
                    <span className="absolute inset-0 flex items-center justify-center bg-black/20">
                      <Play className="w-3 h-3 text-white fill-current" aria-hidden="true" />
                    </span>
                  )}
                </button>
              );
            })}

            {reels.length > 4 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (onSelectReel) onSelectReel((activeIndex + 1) % reels.length);
                }}
                aria-label={`View ${extraCount} more looks`}
                className="relative aspect-[3/3.6] rounded-lg overflow-hidden border border-white/25 bg-black/55 backdrop-blur-xs flex items-center justify-center text-[10px] font-bold text-white hover:bg-black/75 transition cursor-pointer"
              >
                +{extraCount}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default DiscoverVideoPlayer;
