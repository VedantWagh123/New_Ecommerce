import { useState, useEffect, useContext, useCallback } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { ShopContext } from '../context/ShopContext';
import { useNavigate } from 'react-router-dom';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';

const StoryHighlights = () => {
    const { backendUrl } = useContext(ShopContext);
    const [stories, setStories] = useState([]);
    const [activeStoryIndex, setActiveStoryIndex] = useState(null);
    const [progress, setProgress] = useState(0);
    const navigate = useNavigate();

    // Fetch stories from backend
    useEffect(() => {
        const fetchStories = async () => {
            try {
                const response = await axios.get(backendUrl + '/api/story/list');
                if (response.data.success && response.data.stories.length > 0) {
                    setStories(response.data.stories);
                }
            } catch (error) {
                console.error("Failed to fetch stories", error);
            }
        };
        fetchStories();
    }, [backendUrl]);

    const closeStory = useCallback(() => {
        setActiveStoryIndex(null);
    }, []);

    const nextStory = useCallback((e) => {
        if (e) e.stopPropagation();
        setActiveStoryIndex((prev) => {
            if (prev === null) return null;
            if (prev < stories.length - 1) return prev + 1;
            return null;
        });
    }, [stories.length]);

    const prevStory = useCallback((e) => {
        if (e) e.stopPropagation();
        setActiveStoryIndex((prev) => {
            if (prev === null || prev <= 0) return prev;
            return prev - 1;
        });
    }, []);

    // Handle Story Timer Progress
    useEffect(() => {
        let timer;
        if (activeStoryIndex !== null) {
            setProgress(0);
            timer = setInterval(() => {
                setProgress((prev) => {
                    if (prev >= 100) {
                        clearInterval(timer);
                        if (activeStoryIndex < stories.length - 1) {
                            setActiveStoryIndex(activeStoryIndex + 1);
                        } else {
                            setActiveStoryIndex(null);
                        }
                        return 0;
                    }
                    return prev + 1; // 1% every 50ms = 5 seconds per story
                });
            }, 50);
        }
        return () => clearInterval(timer);
    }, [activeStoryIndex, stories.length]);

    // Lock body scroll & enable Esc / Arrow keys while modal is open
    useEffect(() => {
        if (activeStoryIndex === null) return undefined;

        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                closeStory();
            } else if (e.key === 'ArrowRight') {
                nextStory();
            } else if (e.key === 'ArrowLeft') {
                prevStory();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [activeStoryIndex, closeStory, nextStory, prevStory]);

    const handleStoryClick = (index) => {
        setActiveStoryIndex(index);
    };

    const handleActionClick = (link, e) => {
        e.stopPropagation();
        closeStory();
        if (link && link !== '/collection') {
            if (link.startsWith('http')) {
                window.location.href = link;
            } else if (link.startsWith('/')) {
                navigate(link);
            } else {
                navigate(`/product/${link}`);
            }
        } else {
            navigate('/collection');
        }
    };

    if (stories.length === 0) return null;

    const activeStory = activeStoryIndex !== null ? stories[activeStoryIndex] : null;

    return (
        <div className="w-full max-w-[1060px] mx-auto bg-[#FFFDF9]/90 backdrop-blur-md rounded-2xl border border-[#EDE2D4] px-3 sm:px-5 py-2.5 shadow-[0_10px_28px_rgba(6,78,69,0.06)]">
            <div className="flex items-center gap-4 sm:gap-5">
                {/* Editorial Story Strip Badge (Desktop) */}
                <div className="hidden md:flex flex-col justify-center pr-4 border-r border-[#EDE2D4] shrink-0">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#FF6845]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#FF6845] animate-pulse" />
                        Lookbook
                    </span>
                    <span className="font-editorial text-sm font-semibold text-[#064E45] leading-snug mt-0.5">
                        Style Stories
                    </span>
                </div>

                {/* Compact Color-Coordinated Circular Stories */}
                <div className="flex-1 flex items-center gap-3.5 sm:gap-5 overflow-x-auto scrollbar-hide py-0.5">
                    {stories.map((story, index) => (
                        <div 
                            key={story._id} 
                            onClick={() => handleStoryClick(index)}
                            className="flex flex-col items-center gap-1.5 cursor-pointer group shrink-0"
                        >
                            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full p-[2.5px] bg-gradient-to-tr from-[#064E45] via-[#FF6845] to-[#F3B89A] group-hover:scale-105 group-hover:shadow-[0_4px_14px_rgba(255,104,69,0.26)] transition-all duration-300 shadow-2xs">
                                <div className="w-full h-full rounded-full border-2 border-[#FFFDF9] overflow-hidden bg-[#F5EBDC]">
                                    <img 
                                        src={story.image} 
                                        alt={story.title} 
                                        className="w-full h-full object-cover"
                                    />
                                </div>
                            </div>
                            <span className="text-[10.5px] sm:text-[11px] font-semibold text-[#171717] group-hover:text-[#064E45] transition-colors max-w-[64px] sm:max-w-[76px] truncate text-center">
                                {story.title}
                            </span>
                        </div>
                    ))}
                </div>

                {/* Editorial Lookbook Inspiration CTA (Matches Reference Story Strip) */}
                <button
                    type="button"
                    onClick={() => navigate('/discover')}
                    className="hidden lg:flex items-center gap-3.5 pl-5 border-l border-[#EDE2D4] shrink-0 group cursor-pointer text-left"
                >
                    <div className="leading-tight">
                        <p className="text-xs font-medium text-[#686868] group-hover:text-[#064E45] transition-colors">
                            Get inspired with
                        </p>
                        <p className="text-xs font-semibold text-[#171717] group-hover:text-[#FF6845] transition-colors mt-0.5">
                            our latest looks
                        </p>
                    </div>
                    <span className="w-8 h-8 rounded-full bg-[#FFF2EA] group-hover:bg-[#FF6845] text-[#FF6845] group-hover:text-white border border-[#FAD8C7] flex items-center justify-center transition-all duration-300 group-hover:translate-x-0.5 shrink-0">
                        <ChevronRight className="w-4 h-4" />
                    </span>
                </button>
            </div>

            {/* Viewport-Centered Story Modal via Portal (escapes backdrop-blur/overflow-hidden containing block) */}
            {activeStory &&
                typeof document !== 'undefined' &&
                createPortal(
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-label={activeStory.title || 'Forever Fashion Style Story'}
                        onClick={closeStory}
                        className="fixed inset-0 z-[110] bg-black/85 backdrop-blur-md flex items-center justify-center p-0 sm:p-6"
                    >
                        <div
                            onClick={(e) => e.stopPropagation()}
                            className="group relative w-full h-[100dvh] sm:w-[min(90vw,390px)] sm:h-[min(86dvh,680px)] sm:rounded-3xl overflow-hidden bg-gray-950 border-0 sm:border sm:border-white/15 shadow-[0_30px_80px_rgba(0,0,0,0.6)] flex flex-col"
                        >
                            {/* Progress Bar Container */}
                            <div className="absolute top-4 left-4 right-4 flex gap-1.5 z-50">
                                {stories.map((_, idx) => (
                                    <div key={idx} className="h-1 flex-1 bg-white/30 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-white transition-all duration-75 ease-linear rounded-full"
                                            style={{
                                                width:
                                                    idx === activeStoryIndex
                                                        ? `${progress}%`
                                                        : idx < activeStoryIndex
                                                            ? '100%'
                                                            : '0%',
                                            }}
                                        />
                                    </div>
                                ))}
                            </div>

                            {/* Top Header */}
                            <div className="absolute top-8 left-4 right-4 flex items-center justify-between z-50">
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="w-8 h-8 rounded-full overflow-hidden border border-white/60 shrink-0">
                                        <img
                                            src={activeStory.image}
                                            className="w-full h-full object-cover"
                                            alt={activeStory.title || 'Forever Fashion style story'}
                                        />
                                    </div>
                                    <span className="text-white text-xs font-bold drop-shadow-md truncate">
                                        {activeStory.title}
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    onClick={closeStory}
                                    aria-label="Close story"
                                    className="text-white bg-black/30 hover:bg-black/55 p-1.5 rounded-full transition-colors cursor-pointer shrink-0"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            {/* Story Image */}
                            <img
                                src={activeStory.image}
                                alt={activeStory.title || 'Story content'}
                                className="w-full h-full object-cover absolute inset-0 z-0"
                            />

                            {/* Dark Gradient Overlay for text readability */}
                            <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/80 z-10 pointer-events-none" />

                            {/* Tap Navigation Areas (Left/Right) */}
                            <div className="absolute inset-0 z-20 flex">
                                <div className="w-1/3 h-full cursor-pointer" onClick={prevStory} />
                                <div className="w-2/3 h-full cursor-pointer" onClick={nextStory} />
                            </div>

                            {/* Bottom Action Area */}
                            <div className="absolute bottom-6 left-0 right-0 z-50 flex justify-center px-6">
                                <button
                                    type="button"
                                    onClick={(e) => handleActionClick(activeStory.link, e)}
                                    className="w-full max-w-[250px] bg-white/20 hover:bg-white/30 backdrop-blur-md border border-white/40 text-white font-bold text-sm py-3 rounded-full flex items-center justify-center gap-2 transition-all group/cta shadow-xl uppercase tracking-widest cursor-pointer"
                                >
                                    <span>Shop Now</span>
                                    <ChevronRight className="w-4 h-4 group-hover/cta:translate-x-1 transition-transform" />
                                </button>
                            </div>

                            {/* Desktop Side Nav Arrows */}
                            {activeStoryIndex > 0 && (
                                <button
                                    type="button"
                                    onClick={prevStory}
                                    aria-label="Previous story"
                                    className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-50 bg-black/45 hover:bg-black/70 text-white p-2 rounded-full cursor-pointer opacity-80 hover:opacity-100 transition-all"
                                >
                                    <ChevronLeft className="w-5 h-5" />
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={nextStory}
                                aria-label="Next story"
                                className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-50 bg-black/45 hover:bg-black/70 text-white p-2 rounded-full cursor-pointer opacity-80 hover:opacity-100 transition-all"
                            >
                                <ChevronRight className="w-5 h-5" />
                            </button>
                        </div>
                    </div>,
                    document.body
                )}
        </div>
    );
};

export default StoryHighlights;
