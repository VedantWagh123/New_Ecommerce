import { useState, useEffect, useContext, useCallback } from 'react';
import { ShopContext } from '../context/ShopContext';
import { Flame, Clock, Zap, ShoppingBag } from 'lucide-react';
import Title from './Title';
import axios from 'axios';
import { io } from 'socket.io-client';

const getRemainingSeconds = (endTime) => {
    if (!endTime) return 0;
    const endMs = new Date(endTime).getTime();
    if (Number.isNaN(endMs)) return 0;
    return Math.max(0, Math.floor((endMs - Date.now()) / 1000));
};

const FlashSaleSection = () => {
    const { backendUrl, products, currency, addToCart, navigate } = useContext(ShopContext);

    const [flashConfig, setFlashConfig] = useState(null);
    const [timeLeft, setTimeLeft] = useState(0);
    const [loading, setLoading] = useState(true);

    const applyFlashConfig = useCallback((fs) => {
        if (!fs || !fs.isActive) {
            setFlashConfig(null);
            setTimeLeft(0);
            return;
        }
        const secondsRemaining = getRemainingSeconds(fs.endTime);
        setFlashConfig(fs);
        setTimeLeft(secondsRemaining);
    }, []);

    const fetchFlashSale = useCallback(async () => {
        if (!backendUrl) return;
        try {
            const res = await axios.get(`${backendUrl}/api/flash-sale/active`);
            if (res.data?.success && res.data?.flashSale) {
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
    }, [backendUrl, applyFlashConfig]);

    // Fetch on mount + refresh automatically when tab regains focus or seller updates in real time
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
        if (backendUrl) {
            try {
                socket = io(backendUrl, {
                    transports: ['websocket', 'polling'],
                    reconnectionAttempts: 3,
                });
                socket.on('flashSaleUpdated', (updatedFlashSale) => {
                    applyFlashConfig(updatedFlashSale);
                });
            } catch (_) {
                // Socket connection fallback handled by focus/interval refresh
            }
        }

        return () => {
            window.removeEventListener('focus', handleFocusOrVisible);
            document.removeEventListener('visibilitychange', handleFocusOrVisible);
            window.clearInterval(refreshTimer);
            socket?.disconnect();
        };
    }, [backendUrl, fetchFlashSale, applyFlashConfig]);

    // Wall-clock synced 1s countdown so expiry hides the section immediately at 00:00:00
    useEffect(() => {
        if (!flashConfig?.isActive || !flashConfig?.endTime) return undefined;

        const syncCountdown = () => {
            const remaining = getRemainingSeconds(flashConfig.endTime);
            setTimeLeft(remaining);
        };

        syncCountdown();
        const timer = window.setInterval(syncCountdown, 1000);
        return () => window.clearInterval(timer);
    }, [flashConfig]);

    // Format seconds into HH, MM, SS
    const formatTime = (totalSeconds) => {
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;

        return {
            hours: hours < 10 ? `0${hours}` : `${hours}`,
            minutes: minutes < 10 ? `0${minutes}` : `${minutes}`,
            seconds: seconds < 10 ? `0${seconds}` : `${seconds}`
        };
    };

    const { hours, minutes, seconds } = formatTime(timeLeft);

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

    const stockClaimedPercent = flashConfig.stockClaimedPercent || 85;

    // Filter valid products selected by Admin
    const flashProducts = flashConfig.selectedProducts
        .map(sp => {
            // Populate details if populated or from context catalog
            const prodObj = sp.productId && typeof sp.productId === 'object' 
                ? sp.productId 
                : products.find(p => p._id === sp.productId);

            if (!prodObj) return null;

            return {
                ...prodObj,
                discountPercent: sp.discountPercent || 35,
                allocatedStock: sp.allocatedStock || 50,
                claimedStock: sp.claimedStock || 42
            };
        })
        .filter(Boolean);

    if (flashProducts.length === 0) return null;

    return (
        <section className="mt-5 sm:mt-7 mb-6 sm:mb-8 bg-gradient-to-br from-[#FFFDF9] via-[#FFF7ED] to-[#FBECE0] text-[#171717] rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-[#EDE2D4] shadow-[0_10px_28px_rgba(6,78,69,0.05)] overflow-hidden relative">
            {/* Background Decorative Glow */}
            <div className="absolute -top-10 -left-10 w-64 h-64 bg-[#FF6845]/10 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-10 -right-10 w-64 h-64 bg-[#064E45]/10 rounded-full blur-3xl pointer-events-none" />

            {/* Header Area */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#EDE2D4] relative z-10">
                <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-[#FF6845]/10 text-[#FF6845] text-[11px] font-bold uppercase tracking-wider border border-[#FF6845]/25 shadow-2xs">
                        <Flame className="w-3.5 h-3.5 text-[#FF6845] fill-[#FF6845] animate-bounce" />
                        <span>{flashConfig.title || 'MIDNIGHT FLASH SALE'}</span>
                    </div>

                    <div className="text-xl sm:text-2xl font-bold tracking-tight">
                        <Title text1={'EXCLUSIVE'} text2={'FLASH DEALS'} />
                    </div>

                    <p className="text-xs text-[#686868] font-medium max-w-xl">
                        {flashConfig.subtitle || 'Handpicked luxury fashion items at unprecedented discounts. Limited stock available!'}
                    </p>
                </div>

                {/* Live Countdown Timer Boxes */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 bg-[#FFFDF9]/95 p-3 rounded-2xl border border-[#EDE2D4] shadow-2xs backdrop-blur-sm">
                    <div className="flex items-center gap-1.5 text-[11px] text-[#064E45] font-bold uppercase tracking-wider">
                        <Clock className="w-3.5 h-3.5 text-[#FF6845] animate-pulse" />
                        <span>Ends In:</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                        <div className="flex flex-col items-center bg-[#064E45] text-white px-2.5 py-1.5 rounded-xl border border-[#043B34] shadow-xs min-w-[44px]">
                            <span className="text-base sm:text-lg font-black font-mono leading-none text-[#FFF7ED]">{hours}</span>
                            <span className="text-[8px] text-[#FFF7ED]/75 uppercase font-bold mt-0.5">HRS</span>
                        </div>

                        <span className="text-base font-black text-[#8C847A] font-mono">:</span>

                        <div className="flex flex-col items-center bg-[#064E45] text-white px-2.5 py-1.5 rounded-xl border border-[#043B34] shadow-xs min-w-[44px]">
                            <span className="text-base sm:text-lg font-black font-mono leading-none text-[#FFF7ED]">{minutes}</span>
                            <span className="text-[8px] text-[#FFF7ED]/75 uppercase font-bold mt-0.5">MINS</span>
                        </div>

                        <span className="text-base font-black text-[#8C847A] font-mono">:</span>

                        <div className="flex flex-col items-center bg-[#FF6845] text-white px-2.5 py-1.5 rounded-xl border border-[#E85432] shadow-xs min-w-[44px]">
                            <span className="text-base sm:text-lg font-black font-mono leading-none animate-pulse">{seconds}</span>
                            <span className="text-[8px] text-[#FFF7ED] uppercase font-bold mt-0.5">SECS</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Live Stock Progress Bar */}
            <div className="my-4 space-y-1.5 relative z-10">
                <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="flex items-center gap-1.5 text-[#064E45]">
                        <Zap className="w-3.5 h-3.5 text-[#FF6845] fill-[#FF6845]" />
                        <span>{stockClaimedPercent}% Stock Claimed</span>
                    </span>
                    <span className="text-[#FF6845] font-extrabold animate-pulse">
                        Hurry, Only {100 - stockClaimedPercent}% Left in Stock!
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
            <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 pt-1 relative z-10">
                {flashProducts.map((item, idx) => {
                    const discount = item.discountPercent || 35;
                    const originalPrice = Math.round(item.price * (1 + discount / 100));
                    const claimedCount = item.claimedStock || 42;
                    const allocated = item.allocatedStock || 50;

                    return (
                        <div
                            key={item._id || idx}
                            className="bg-[#FFFDF9] border border-[#EDE2D4] hover:border-[#064E45]/40 rounded-2xl p-2.5 sm:p-3 flex flex-col justify-between transition-all duration-300 shadow-2xs hover:shadow-md group cursor-pointer"
                        >
                            {/* Product Image Container with Smooth Zoom */}
                            <div 
                                className="w-full h-36 sm:h-48 lg:h-52 bg-[#FFF7ED] rounded-xl overflow-hidden relative group"
                                onClick={() => navigate(`/product/${item._id}`)}
                            >
                                <img
                                    src={Array.isArray(item.image) ? item.image[0] : item.image}
                                    alt={item.name}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                                />

                                {/* Admin Configured Flash Deal Badge */}
                                <div className="absolute top-2 left-2 bg-[#FF6845] text-white text-[9px] sm:text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full shadow-sm flex items-center gap-1">
                                    <Zap className="w-2.5 h-2.5 fill-white" />
                                    <span>{discount}% OFF</span>
                                </div>
                            </div>

                            {/* Info */}
                            <div className="pt-2.5 space-y-2">
                                <h3 
                                    onClick={() => navigate(`/product/${item._id}`)}
                                    className="font-bold text-xs text-[#171717] truncate hover:text-[#064E45] transition-colors"
                                >
                                    {item.name}
                                </h3>

                                <div className="flex items-baseline gap-1.5">
                                    <span className="text-sm sm:text-base font-black text-[#064E45]">
                                        {currency}{item.price}
                                    </span>
                                    <span className="text-[11px] text-[#8C847A] line-through font-semibold">
                                        {currency}{originalPrice}
                                    </span>
                                </div>

                                {/* Stock Claimed Pill */}
                                <div className="flex items-center justify-between text-[10px] text-[#686868] font-medium bg-[#FFF7ED] px-2 py-1 rounded-lg border border-[#EDE2D4]">
                                    <span>Claimed: <strong className="text-[#171717] font-bold">{claimedCount}/{allocated}</strong></span>
                                    <span className="text-[#FF6845] font-bold hidden sm:inline">Almost Sold Out</span>
                                </div>

                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        const defaultSize = item.sizes?.[0] || 'M';
                                        addToCart(item._id, defaultSize);
                                    }}
                                    className="w-full bg-[#064E45] hover:bg-[#043B34] text-white font-bold py-2 px-2.5 rounded-full text-[11px] uppercase tracking-wider transition-all active:scale-95 shadow-2xs hover:shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                    <ShoppingBag className="w-3 h-3" />
                                    <span>Claim Deal</span>
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>
        </section>
    );
};

export default FlashSaleSection;
