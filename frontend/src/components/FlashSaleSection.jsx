import { useState, useEffect, useContext, useCallback, useRef } from 'react';
import { ShopContext } from '../context/ShopContext';
import { Flame, Clock, Zap, ShoppingBag } from 'lucide-react';
import Title from './Title';
import axios from 'axios';
import { io } from 'socket.io-client';

const getRemainingSeconds = (endTime, clockOffsetMs = 0) => {
    if (!endTime) return 0;
    const endMs = new Date(endTime).getTime();
    if (Number.isNaN(endMs)) return 0;
    const nowMs = Date.now() + clockOffsetMs;
    return Math.max(0, Math.floor((endMs - nowMs) / 1000));
};

const FlashSaleSection = () => {
    const { backendUrl, products, currency, addToCart, navigate } = useContext(ShopContext);
    const resolvedBackendUrl = backendUrl || import.meta.env.VITE_BACKEND_URL || '';

    const [flashConfig, setFlashConfig] = useState(null);
    const [timeLeft, setTimeLeft] = useState(0);
    const [loading, setLoading] = useState(true);
    const clockOffsetRef = useRef(0);

    const applyFlashConfig = useCallback((payload) => {
        const fs = payload?.flashSale || payload;
        if (typeof payload?.serverTime === 'number') {
            clockOffsetRef.current = payload.serverTime - Date.now();
        }
        if (!fs || !fs.isActive) {
            setFlashConfig(null);
            setTimeLeft(0);
            return;
        }
        const secondsRemaining = getRemainingSeconds(fs.endTime, clockOffsetRef.current);
        if (secondsRemaining <= 0) {
            setFlashConfig(null);
            setTimeLeft(0);
            return;
        }
        setFlashConfig(fs);
        setTimeLeft(secondsRemaining);
    }, []);

    const fetchFlashSale = useCallback(async () => {
        if (!resolvedBackendUrl) {
            setLoading(false);
            return;
        }
        try {
            const res = await axios.get(`${resolvedBackendUrl}/api/flash-sale/active`);
            if (res.data?.success && res.data?.flashSale) {
                if (typeof res.data.serverTime === 'number') {
                    clockOffsetRef.current = res.data.serverTime - Date.now();
                }
                applyFlashConfig(res.data.flashSale);
            } else {
                setFlashConfig(null);
                setTimeLeft(0);
            }
        } catch (err) {
            console.error("Fetch Active Flash Sale Error:", err);
        } finally {
            setLoading(false);
        }
    }, [resolvedBackendUrl, applyFlashConfig]);

    // Fetch on mount + refresh automatically when tab regains focus or admin updates live
    useEffect(() => {
        fetchFlashSale();

        const handleFocusOrVisible = () => {
            if (document.visibilityState !== 'hidden') {
                fetchFlashSale();
            }
        };

        window.addEventListener('focus', handleFocusOrVisible);
        document.addEventListener('visibilitychange', handleFocusOrVisible);

        const refreshTimer = window.setInterval(fetchFlashSale, 30000);

        let socket;
        if (resolvedBackendUrl) {
            try {
                socket = io(resolvedBackendUrl, {
                    transports: ['websocket', 'polling'],
                    reconnectionAttempts: 3,
                });
                socket.on('flashSaleUpdated', (updatedFlashSale) => {
                    applyFlashConfig(updatedFlashSale);
                });
            } catch {
                // Socket connection fallback handled by focus/interval refresh
            }
        }

        return () => {
            window.removeEventListener('focus', handleFocusOrVisible);
            document.removeEventListener('visibilitychange', handleFocusOrVisible);
            window.clearInterval(refreshTimer);
            socket?.disconnect();
        };
    }, [resolvedBackendUrl, fetchFlashSale, applyFlashConfig]);

    // Wall-clock synced 1s countdown so expiry hides the section immediately at 00:00:00
    useEffect(() => {
        if (!flashConfig?.isActive || !flashConfig?.endTime) return undefined;

        let timer;
        const syncCountdown = () => {
            const remaining = getRemainingSeconds(flashConfig.endTime, clockOffsetRef.current);
            setTimeLeft(remaining);
            if (remaining <= 0 && timer) {
                window.clearInterval(timer);
            }
        };

        syncCountdown();
        timer = window.setInterval(syncCountdown, 1000);
        return () => window.clearInterval(timer);
    }, [flashConfig]);

    // Format seconds into DD (optional), HH, MM, SS
    const formatTime = (totalSeconds) => {
        const days = Math.floor(totalSeconds / 86400);
        const hours = Math.floor((totalSeconds % 86400) / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;

        const pad = (val) => (val < 10 ? `0${val}` : `${val}`);
        return {
            days,
            daysStr: pad(days),
            hours: pad(hours),
            minutes: pad(minutes),
            seconds: pad(seconds),
        };
    };

    const { days, daysStr, hours, minutes, seconds } = formatTime(timeLeft);

    // Hide cleanly whenever disabled, expired (timeLeft <= 0), or lacking active deals
    if (
        loading ||
        !flashConfig ||
        !flashConfig.isActive ||
        timeLeft <= 0 ||
        !flashConfig.selectedProducts ||
        flashConfig.selectedProducts.length === 0
    ) {
        return null;
    }

    const stockClaimedPercent = Math.min(100, Math.max(0, Number(flashConfig.stockClaimedPercent ?? 85)));

    // Filter valid products selected by Admin
    const flashProducts = flashConfig.selectedProducts
        .map(sp => {
            // Populate details if populated or from context catalog
            const prodObj = sp.productId && typeof sp.productId === 'object'
                ? sp.productId
                : products.find(p => String(p._id) === String(sp.productId));

            if (!prodObj || !prodObj._id) return null;

            return {
                ...prodObj,
                discountPercent: Number(sp.discountPercent ?? 35),
                allocatedStock: Number(sp.allocatedStock ?? 50),
                claimedStock: Number(sp.claimedStock ?? 42)
            };
        })
        .filter(Boolean);

    if (flashProducts.length === 0) return null;

    return (
        <section
            aria-label="Exclusive Flash Deals"
            className="mt-4 sm:mt-6 mb-7 sm:mb-9 bg-gradient-to-br from-[#FFFDF9] via-[#FFF8EF] to-[#FBECE0] text-[#171717] rounded-2xl sm:rounded-3xl p-4 sm:p-6 lg:p-7 border border-[#EDE2D4] shadow-[0_12px_32px_rgba(6,78,69,0.06)] overflow-hidden relative"
        >
            {/* Background Decorative Glow */}
            <div className="absolute -top-12 -left-12 w-56 sm:w-64 h-56 sm:h-64 bg-[#FF6845]/10 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-12 -right-12 w-56 sm:w-64 h-56 sm:h-64 bg-[#064E45]/10 rounded-full blur-3xl pointer-events-none" />

            {/* Header Area */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 sm:pb-5 border-b border-[#EDE2D4] relative z-10">
                <div className="space-y-1.5 min-w-0">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FF6845]/10 text-[#E85432] text-[10px] sm:text-[11px] font-bold uppercase tracking-wider border border-[#FF6845]/25 shadow-2xs">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#FF6845] animate-ping" />
                        <Flame className="w-3.5 h-3.5 text-[#FF6845] fill-[#FF6845]" />
                        <span className="truncate">{flashConfig.title || 'MIDNIGHT FLASH SALE'}</span>
                    </div>

                    <div className="text-xl sm:text-2xl lg:text-[26px] font-bold tracking-tight leading-tight">
                        <Title text1={'EXCLUSIVE'} text2={'FLASH DEALS'} />
                    </div>

                    <p className="text-xs sm:text-[13px] text-[#686868] font-medium max-w-xl leading-relaxed">
                        {flashConfig.subtitle || 'Handpicked luxury fashion items at unprecedented discounts. Limited stock available!'}
                    </p>
                </div>

                {/* Live Countdown Timer Boxes */}
                <div className="flex flex-wrap sm:flex-nowrap items-center justify-between sm:justify-start gap-2.5 sm:gap-3 bg-[#FFFDF9]/95 px-3.5 py-2.5 sm:p-3.5 rounded-2xl border border-[#EDE2D4] shadow-2xs backdrop-blur-sm self-start lg:self-auto w-full sm:w-auto">
                    <div className="flex items-center gap-1.5 text-[10.5px] sm:text-[11px] text-[#064E45] font-bold uppercase tracking-wider shrink-0">
                        <Clock className="w-3.5 h-3.5 text-[#FF6845] animate-pulse" />
                        <span>Ends In</span>
                    </div>

                    <div className="flex items-center gap-1 sm:gap-1.5">
                        {days > 0 && (
                            <>
                                <div className="flex flex-col items-center bg-[#064E45] text-white px-2 sm:px-2.5 py-1.5 rounded-xl border border-[#043B34] shadow-xs min-w-[40px] sm:min-w-[46px]">
                                    <span className="text-sm sm:text-lg font-black font-mono leading-none text-[#FFF7ED] tabular-nums">{daysStr}</span>
                                    <span className="text-[8px] text-[#FFF7ED]/75 uppercase font-bold mt-0.5">DAYS</span>
                                </div>
                                <span className="text-sm sm:text-base font-black text-[#8C847A] font-mono">:</span>
                            </>
                        )}

                        <div className="flex flex-col items-center bg-[#064E45] text-white px-2 sm:px-2.5 py-1.5 rounded-xl border border-[#043B34] shadow-xs min-w-[40px] sm:min-w-[46px]">
                            <span className="text-sm sm:text-lg font-black font-mono leading-none text-[#FFF7ED] tabular-nums">{hours}</span>
                            <span className="text-[8px] text-[#FFF7ED]/75 uppercase font-bold mt-0.5">HRS</span>
                        </div>

                        <span className="text-sm sm:text-base font-black text-[#8C847A] font-mono">:</span>

                        <div className="flex flex-col items-center bg-[#064E45] text-white px-2 sm:px-2.5 py-1.5 rounded-xl border border-[#043B34] shadow-xs min-w-[40px] sm:min-w-[46px]">
                            <span className="text-sm sm:text-lg font-black font-mono leading-none text-[#FFF7ED] tabular-nums">{minutes}</span>
                            <span className="text-[8px] text-[#FFF7ED]/75 uppercase font-bold mt-0.5">MINS</span>
                        </div>

                        <span className="text-sm sm:text-base font-black text-[#8C847A] font-mono">:</span>

                        <div className="flex flex-col items-center bg-[#FF6845] text-white px-2 sm:px-2.5 py-1.5 rounded-xl border border-[#E85432] shadow-xs min-w-[40px] sm:min-w-[46px]">
                            <span className="text-sm sm:text-lg font-black font-mono leading-none tabular-nums">{seconds}</span>
                            <span className="text-[8px] text-[#FFF7ED] uppercase font-bold mt-0.5">SECS</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Live Stock Progress Bar */}
            <div className="my-4 space-y-1.5 relative z-10">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs font-bold">
                    <span className="flex items-center gap-1.5 text-[#064E45]">
                        <Zap className="w-3.5 h-3.5 text-[#FF6845] fill-[#FF6845] shrink-0" />
                        <span>{stockClaimedPercent}% Stock Claimed</span>
                    </span>
                    <span className="text-[#E85432] font-extrabold">
                        Hurry, Only {Math.max(0, 100 - stockClaimedPercent)}% Left in Stock!
                    </span>
                </div>

                <div className="w-full h-2.5 bg-[#F3E7D7] rounded-full overflow-hidden p-0.5 border border-[#EDE2D4] shadow-inner">
                    <div
                        className="h-full bg-gradient-to-r from-[#064E45] via-[#0B6E61] to-[#FF6845] rounded-full transition-all duration-1000 shadow-xs relative overflow-hidden"
                        style={{ width: `${stockClaimedPercent}%` }}
                    >
                        <div className="absolute inset-0 bg-white/30 animate-pulse" />
                    </div>
                </div>
            </div>

            {/* Admin Selected Products Grid */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5 pt-1 relative z-10">
                {flashProducts.map((item, idx) => {
                    const discount = item.discountPercent || 35;
                    const originalPrice = Math.round(item.price * (1 + discount / 100));
                    const claimedCount = item.claimedStock || 42;
                    const allocated = Math.max(claimedCount, item.allocatedStock || 50);

                    return (
                        <article
                            key={item._id || idx}
                            onClick={() => navigate(`/product/${item._id}`)}
                            className="bg-[#FFFDF9] border border-[#EDE2D4] hover:border-[#064E45]/40 rounded-2xl p-2.5 sm:p-3.5 flex flex-col justify-between transition-all duration-300 shadow-2xs hover:shadow-[0_14px_30px_rgba(6,78,69,0.09)] hover:-translate-y-0.5 group cursor-pointer min-w-0"
                        >
                            {/* Product Image Container */}
                            <div className="w-full aspect-[4/4.5] bg-[#FFF7ED] rounded-xl overflow-hidden relative">
                                <img
                                    src={Array.isArray(item.image) ? item.image[0] : item.image}
                                    alt={item.name}
                                    loading="lazy"
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                                />

                                {/* Discount Badge */}
                                <div className="absolute top-2 left-2 bg-[#FF6845] text-white text-[9px] sm:text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full shadow-sm flex items-center gap-1">
                                    <Zap className="w-2.5 h-2.5 fill-white" />
                                    <span>{discount}% OFF</span>
                                </div>
                            </div>

                            {/* Info & Action */}
                            <div className="pt-2.5 sm:pt-3 flex flex-col flex-1 justify-between gap-2 min-w-0">
                                <div className="space-y-1 min-w-0">
                                    <h3 className="font-bold text-xs sm:text-[13px] text-[#171717] line-clamp-1 group-hover:text-[#064E45] transition-colors">
                                        {item.name}
                                    </h3>

                                    <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                                        <span className="text-sm sm:text-base font-black text-[#064E45]">
                                            {currency}{item.price}
                                        </span>
                                        <span className="text-[11px] text-[#8C847A] line-through font-semibold">
                                            {currency}{originalPrice}
                                        </span>
                                    </div>
                                </div>

                                <div className="space-y-2 pt-0.5">
                                    {/* Stock Claimed Pill */}
                                    <div className="flex items-center justify-between text-[10px] text-[#686868] font-medium bg-[#FFF7ED] px-2 py-1 rounded-lg border border-[#EDE2D4]">
                                        <span>Claimed: <strong className="text-[#171717] font-bold">{claimedCount}/{allocated}</strong></span>
                                        <span className="text-[#E85432] font-bold hidden sm:inline">Selling Fast</span>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            const defaultSize = item.sizes?.[0] || 'M';
                                            addToCart(item._id, defaultSize);
                                        }}
                                        className="w-full bg-[#064E45] hover:bg-[#043B34] text-white font-bold py-2 px-2.5 rounded-full text-[11px] uppercase tracking-wider transition-all active:scale-95 shadow-2xs hover:shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
                                    >
                                        <ShoppingBag className="w-3 h-3 shrink-0" />
                                        <span>Claim Deal</span>
                                    </button>
                                </div>
                            </div>
                        </article>
                    );
                })}
            </div>
        </section>
    );
};

export default FlashSaleSection;
