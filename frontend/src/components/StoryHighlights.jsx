import { useState, useEffect, useContext } from 'react';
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

    // Handle Story Timer Progress
    useEffect(() => {
        let timer;
        if (activeStoryIndex !== null) {
            setProgress(0); // Reset progress on new story
            timer = setInterval(() => {
                setProgress((prev) => {
                    if (prev >= 100) {
                        // Move to next story when progress reaches 100%
                        clearInterval(timer);
                        if (activeStoryIndex < stories.length - 1) {
                            setActiveStoryIndex(activeStoryIndex + 1);
                        } else {
                            setActiveStoryIndex(null); // Close if it's the last story
                        }
                        return 0;
                    }
                    return prev + 1; // 1% every 50ms = 5 seconds total per story
                });
            }, 50);
        }
        return () => clearInterval(timer);
    }, [activeStoryIndex, stories.length]);

    const handleStoryClick = (index) => {
        setActiveStoryIndex(index);
    };

    const closeStory = () => {
        setActiveStoryIndex(null);
    };

    const nextStory = (e) => {
        e.stopPropagation();
        if (activeStoryIndex < stories.length - 1) {
            setActiveStoryIndex(activeStoryIndex + 1);
        } else {
            closeStory();
        }
    };

    const prevStory = (e) => {
        e.stopPropagation();
        if (activeStoryIndex > 0) {
            setActiveStoryIndex(activeStoryIndex - 1);
        }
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

            {/* Full Screen Story Modal */}
            {activeStoryIndex !== null && (
                <div className="fixed inset-0 z-[100] bg-black/95 flex items-center justify-center animate-fade-in backdrop-blur-md">
                    <div className="relative w-full h-full sm:w-[400px] sm:h-[90vh] sm:rounded-3xl overflow-hidden bg-gray-900 shadow-2xl flex flex-col">
                        
                        {/* Progress Bar Container */}
                        <div className="absolute top-4 left-4 right-4 flex gap-1 z-50">
                            {stories.map((_, idx) => (
                                <div key={idx} className="h-1 flex-1 bg-white/30 rounded-full overflow-hidden">
                                    <div 
                                        className="h-full bg-white transition-all duration-75 ease-linear rounded-full"
                                        style={{ 
                                            width: idx === activeStoryIndex ? `${progress}%` : (idx < activeStoryIndex ? '100%' : '0%') 
                                        }}
                                    />
                                </div>
                            ))}
                        </div>

                        {/* Top Header */}
                        <div className="absolute top-8 left-4 right-4 flex items-center justify-between z-50">
                            <div className="flex items-center gap-2">
                                <div className="w-8 h-8 rounded-full overflow-hidden border border-white/50">
                                    <img src={stories[activeStoryIndex].image} className="w-full h-full object-cover" alt={stories[activeStoryIndex].title || 'Forever Fashion style story'} />
                                </div>
                                <span className="text-white text-xs font-bold drop-shadow-md">
                                    {stories[activeStoryIndex].title}
                                </span>
                            </div>
                            <button onClick={closeStory} className="text-white hover:bg-white/20 p-1.5 rounded-full transition-colors cursor-pointer">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Story Image */}
                        <img 
                            src={stories[activeStoryIndex].image} 
                            alt="Story content" 
                            className="w-full h-full object-cover absolute inset-0 z-0"
                        />
                        
                        {/* Dark Gradient Overlay for text readability */}
                        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/80 z-10 pointer-events-none" />

                        {/* Navigation Click Areas */}
                        <div className="absolute inset-0 z-20 flex">
                            <div className="w-1/3 h-full cursor-pointer" onClick={prevStory} />
                            <div className="w-2/3 h-full cursor-pointer" onClick={nextStory} />
                        </div>

                        {/* Bottom Action Area */}
                        <div className="absolute bottom-6 left-0 right-0 z-50 flex justify-center px-6">
                            <button 
                                onClick={(e) => handleActionClick(stories[activeStoryIndex].link, e)}
                                className="w-full max-w-[250px] bg-white/20 hover:bg-white/30 backdrop-blur-md border border-white/40 text-white font-bold text-sm py-3.5 rounded-full flex items-center justify-center gap-2 transition-all group shadow-xl uppercase tracking-widest cursor-pointer"
                            >
                                Shop Now 
                                <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                            </button>
                        </div>
                        
                        {/* Desktop Side Nav Arrows */}
                        <button 
                            onClick={prevStory}
                            className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 z-50 bg-black/40 hover:bg-black/60 text-white p-2 rounded-full cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                            <ChevronLeft className="w-6 h-6" />
                        </button>
                        <button 
                            onClick={nextStory}
                            className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 z-50 bg-black/40 hover:bg-black/60 text-white p-2 rounded-full cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                            <ChevronRight className="w-6 h-6" />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StoryHighlights;
