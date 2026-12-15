import { useState, useRef, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import { ShopContext } from '../context/ShopContext';
import { assets } from '../assets/assets';

const QUICK_DISCOVER_CHIPS = [
  'Suggest for women',
  'Show all shirts',
  'I want pants',
  'Outfit under ₹3000',
  'Ethnic wear',
  'Sneakers & shoes'
];

// Client-side smart NLU backup when network or AI endpoint is temporarily unreachable
const smartLocalCatalogMatch = (userText, catalog = []) => {
  if (!Array.isArray(catalog) || catalog.length === 0) return [];
  const lower = String(userText || '').toLowerCase();

  let targetCategory = '';
  if (/\b(women|woman|womens|ladies|lady|female|girls?|ladki|her|kurti|anarkali|palazzo|sports bra)\b/i.test(lower)) {
    targetCategory = 'Women';
  } else if (/\b(kids?|child|children|bacha|baby|teddy)\b/i.test(lower)) {
    targetCategory = 'Kids';
  } else if (/\b(men|man|mens|male|boys?|ladka|gents?|him)\b/i.test(lower)) {
    targetCategory = 'Men';
  }

  const priceMatch = lower.match(/(?:under|below|less than|within|max|tak)\s*(?:rs\.?|rupees|₹)?\s*(\d+)/i);
  const maxPrice = priceMatch ? Number(priceMatch[1]) : null;

  const synonymPatterns = [
    [/\b(pents?|pants?|trousers?|jeans?|jens|cargos?|joggers?|palazzo|bottomwear|lowers?)\b/i, /\b(pant|pants|trouser|trousers|jeans|cargo|jogger|palazzo|bottomwear)\b/i],
    [/\b(t-?shirts?|tishrt|tees?)\b/i, /\b(t-shirt|tshirt|tee)\b/i],
    [/\b(shirts?|shrt)\b/i, /\b(shirt|t-shirt|tshirt)\b/i],
    [/\b(shoes?|sneakers?|footwear|joota)\b/i, /\b(shoe|shoes|sneaker|sneakers|running|footwear)\b/i],
    [/\b(kurtis?|kurtas?|ethnic|anarkali|palazzo|traditional)\b/i, /\b(kurta|kurti|anarkali|palazzo|ethnic|dupatta)\b/i],
    [/\b(jewellery|jewelry|necklace|neckpiece|earring|ring|bracelet|kundan)\b/i, /\b(necklace|neckpiece|earring|ring|bracelet|kundan|jewellery)\b/i],
    [/\b(sunglasses?|shades|accessories)\b/i, /\b(sunglasses|lens|accessories)\b/i]
  ];

  let activeItemRegex = null;
  for (const [trigger, matchRe] of synonymPatterns) {
    if (trigger.test(lower)) {
      activeItemRegex = matchRe;
      break;
    }
  }

  const normalizeCats = (c) => (Array.isArray(c) ? c : String(c || '').split(',')).map(x => String(x || '').trim().toLowerCase()).filter(Boolean);

  return catalog
    .filter((p) => {
      if (targetCategory && !normalizeCats(p?.category).includes(targetCategory.toLowerCase())) return false;
      if (maxPrice !== null && Number(p?.price) > maxPrice) return false;
      if (activeItemRegex) {
        const hay = `${p?.name || ''} ${p?.subCategory || ''} ${p?.description || ''}`;
        return activeItemRegex.test(hay);
      }
      if (!targetCategory) {
        const stop = new Set(['show', 'some', 'need', 'want', 'under', 'for', 'with', 'best', 'find', 'give', 'suggest', 'something', 'dekha', 'dikhao', 'mere', 'ko']);
        const toks = lower.split(/\s+/).filter(t => t.length >= 2 && !stop.has(t));
        const hay = `${p?.name || ''} ${normalizeCats(p?.category).join(' ')} ${p?.subCategory || ''} ${p?.description || ''}`.toLowerCase();
        return toks.some(tok => hay.includes(tok));
      }
      return true;
    })
    .slice(0, 8);
};

// Resize & compress uploaded image cleanly off main payload to eliminate lag
const resizeImageForVisualSearch = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const maxDim = 640;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

const AIFashionAssistant = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [inputQuery, setInputQuery] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [recentProductsContext, setRecentProductsContext] = useState([]);
  
  // Draggable Modal State
  const [position, setPosition] = useState(null); // { x, y }
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef(null);
  const dragStartRef = useRef({ startX: 0, startY: 0, initialX: 0, initialY: 0 });
  const rafDragRef = useRef(null);

  const messagesContainerRef = useRef(null);
  const isNearBottomRef = useRef(true);
  const streamTimerRef = useRef(null);
  const imageInputRef = useRef(null);
  const chatEndRef = useRef(null);
  const navigate = useNavigate();

  // Consume live products, token, cart logic & wishlist from ShopContext
  const { products, currency, addToCart, backendUrl, token, toggleWishlist, isInWishlist, getUserCart, addToCompare } = useContext(ShopContext);

  // Initial welcome message
  const [messages, setMessages] = useState([
    {
      id: 1,
      sender: 'ai',
      text: "Hello! 👋 I'm your Personal AI Fashion Stylist. Ask naturally in English or Hinglish (e.g., \"Suggest something for women\", \"Mere ko shirt dekha\", \"I want pants\"), or upload a photo to find matching items!",
      suggestedPrompts: [
        "Suggest something for women",
        "Mere ko shirt dikhao",
        "I want pants under ₹1500"
      ],
      recommendations: [],
      isOutfit: false
    }
  ]);

  // Smoothly scroll to bottom ONLY on new messages or open (never fights manual user scrolling during text ticks)
  useEffect(() => {
    if (isOpen && isNearBottomRef.current) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages.length, isOpen, isTyping]);

  // Cleanup active timers/RAFs on unmount
  useEffect(() => {
    return () => {
      if (streamTimerRef.current) clearInterval(streamTimerRef.current);
      if (rafDragRef.current) cancelAnimationFrame(rafDragRef.current);
    };
  }, []);

  const handleMessagesScroll = () => {
    const el = messagesContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    isNearBottomRef.current = distanceFromBottom < 96;
  };

  // Handle Drag Events for Chatbot Window
  const handleMouseDown = (e) => {
    if (e.target.closest('button') || e.target.closest('input')) return;
    if (!dragRef.current) return;

    const rect = dragRef.current.getBoundingClientRect();
    dragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initialX: rect.left,
      initialY: rect.top
    };
    setIsDragging(true);
  };

  const handleTouchStart = (e) => {
    if (e.target.closest('button') || e.target.closest('input')) return;
    if (!dragRef.current || !e.touches[0]) return;

    const touch = e.touches[0];
    const rect = dragRef.current.getBoundingClientRect();
    dragStartRef.current = {
      startX: touch.clientX,
      startY: touch.clientY,
      initialX: rect.left,
      initialY: rect.top
    };
    setIsDragging(true);
  };

  useEffect(() => {
    const updatePositionBounded = (dx, dy, margin = 10) => {
      if (rafDragRef.current) cancelAnimationFrame(rafDragRef.current);
      rafDragRef.current = requestAnimationFrame(() => {
        const windowWidth = window.innerWidth;
        const windowHeight = window.innerHeight;
        const modalWidth = dragRef.current ? dragRef.current.offsetWidth : 410;
        const modalHeight = dragRef.current ? dragRef.current.offsetHeight : 580;

        const newX = Math.max(margin, Math.min(windowWidth - modalWidth - margin, dragStartRef.current.initialX + dx));
        const newY = Math.max(margin, Math.min(windowHeight - modalHeight - margin, dragStartRef.current.initialY + dy));

        setPosition({ x: newX, y: newY });
      });
    };

    const handleMouseMove = (e) => {
      if (!isDragging) return;
      updatePositionBounded(e.clientX - dragStartRef.current.startX, e.clientY - dragStartRef.current.startY, 10);
    };

    const handleTouchMove = (e) => {
      if (!isDragging || !e.touches[0]) return;
      const touch = e.touches[0];
      updatePositionBounded(touch.clientX - dragStartRef.current.startX, touch.clientY - dragStartRef.current.startY, 5);
    };

    const handleMouseUp = () => {
      if (isDragging) setIsDragging(false);
    };

    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      window.addEventListener('touchmove', handleTouchMove);
      window.addEventListener('touchend', handleMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleMouseUp);
    };
  }, [isDragging]);

  // Call Gemini-powered backend AI Chat API (`/api/ai/chat`)
  const queryAIBackend = async (userText, history) => {
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const response = await axios.post(`${backendUrl}/api/ai/chat`, {
        prompt: userText,
        // Only send the last 6 messages to prevent local LLM context overflow & speed up response times
        conversationHistory: history.slice(-6),
        recentProducts: recentProductsContext
      }, { headers });

      if (response.data && response.data.success) {
        const recommended = response.data.recommendedProducts || [];
        setRecentProductsContext(recommended);

        // If backend executed a real cart action, refresh user cart context and sync local state!
        if (response.data.action === 'ADD_TO_CART_SUCCESS') {
          const itemsToSync = response.data.recommendedProducts || recentProductsContext;
          if (itemsToSync && itemsToSync.length > 0) {
            itemsToSync.forEach(item => {
              if (item && item._id) {
                const size = (item.sizes && item.sizes.length > 0) ? item.sizes[0] : 'M';
                addToCart(item._id, size);
              }
            });
          }
          if (token) {
            getUserCart(token);
          }
          toast.success("✅ Complete outfit added to cart");
        }

        return {
          responseText: response.data.reply || `Here are matching products from our store:`,
          recommendedItems: recommended,
          isOutfitResult: Boolean(response.data.isOutfit),
          isAiGeneratedConcept: Boolean(response.data.isAiGeneratedConcept),
          conceptData: response.data.conceptData || null,
          comparisonList: response.data.comparisonList || null,
          suggestedPrompts: response.data.suggestedPrompts || []
        };
      }
    } catch (err) {
      console.warn("Backend AI call notice:", err.message);
    }

    // Smart local grounded fallback if backend AI network request fails
    const offlineMatches = smartLocalCatalogMatch(userText, products);

    if (offlineMatches.length > 0) {
      setRecentProductsContext(offlineMatches);
      return {
        responseText: `Here are ${offlineMatches.length} matching pieces from our store catalogue:`,
        recommendedItems: offlineMatches,
        isOutfitResult: false,
        isAiGeneratedConcept: false,
        conceptData: null,
        comparisonList: null
      };
    }

    // Grounded behavior: DO NOT fabricate mock products on backend disconnect!
    return {
      responseText: "I couldn't find an exact match for that right now. Try asking for Women collection, Shirts, Pants/Jeans, or sneakers!",
      recommendedItems: [],
      suggestedPrompts: ['Suggest something for women', 'Show all shirts', 'I want pants'],
      isOutfitResult: false,
      isAiGeneratedConcept: false,
      conceptData: null,
      comparisonList: null
    };
  };

  // Smooth non-blocking typewriter streaming effect
  const streamMessageText = (msgId, fullText, delayMs = 14) => {
    if (streamTimerRef.current) clearInterval(streamTimerRef.current);
    let currentLength = 0;
    const stepSize = fullText.length > 160 ? 6 : 4;
    streamTimerRef.current = setInterval(() => {
      currentLength += stepSize;
      const partialText = fullText.slice(0, currentLength);

      setMessages(prev =>
        prev.map(m => (m.id === msgId ? { ...m, text: partialText } : m))
      );

      if (currentLength >= fullText.length) {
        clearInterval(streamTimerRef.current);
        streamTimerRef.current = null;
        setMessages(prev =>
          prev.map(m => (m.id === msgId ? { ...m, text: fullText } : m))
        );
      }
    }, delayMs);
  };

  // Image visual-match upload handler inside chat
  const handleImageMatchUpload = async (e) => {
    const file = e.target.files?.[0];
    if (e.target) e.target.value = '';
    if (!file) return;

    try {
      const optimizedBase64 = await resizeImageForVisualSearch(file);
      const userMsgId = Date.now();
      isNearBottomRef.current = true;
      setMessages(prev => [
        ...prev,
        {
          id: userMsgId,
          sender: 'user',
          text: 'Find matching outfits for this photo:',
          uploadedImage: optimizedBase64
        }
      ]);
      setIsTyping(true);

      const res = await axios.post(`${backendUrl}/api/ai/visual-search`, { image: optimizedBase64 });
      setIsTyping(false);

      const aiMsgId = Date.now() + 1;
      const matched = res.data?.products || [];
      if (matched.length > 0) setRecentProductsContext(matched);

      const reply = res.data?.isFashionItem === false
        ? (res.data.description || 'That image does not look like a fashion item. Try uploading clothing, footwear, or accessories!')
        : matched.length > 0
          ? `${res.data.description || `Found ${matched.length} visually matching products from our store:`}`
          : (res.data?.message || 'No exact visual match found in store right now. Try another angle or type what you are looking for!');

      setMessages(prev => [
        ...prev,
        {
          id: aiMsgId,
          sender: 'ai',
          text: '',
          recommendations: matched,
          suggestedPrompts: ['Suggest something for women', 'Show all shirts', 'I want pants']
        }
      ]);
      streamMessageText(aiMsgId, reply);
    } catch (err) {
      setIsTyping(false);
      toast.error(err?.message || 'Unable to analyze this image right now');
    }
  };

  // Main Handle Send Message
  const handleSendPrompt = async (promptText) => {
    if (!promptText || !promptText.trim()) return;

    const userText = promptText.trim();
    setInputQuery('');
    isNearBottomRef.current = true;

    // Append User Message
    const userMsgId = Date.now();
    const currentMessages = [...messages, { id: userMsgId, sender: 'user', text: userText }];
    setMessages(currentMessages);
    setIsTyping(true);

    const result = await queryAIBackend(userText, currentMessages);
    setIsTyping(false);

    const aiMsgId = Date.now() + 1;
    setMessages(prev => [
      ...prev,
      {
        id: aiMsgId,
        sender: 'ai',
        text: '',
        recommendations: result.recommendedItems,
        isOutfit: result.isOutfitResult,
        isAiGeneratedConcept: result.isAiGeneratedConcept,
        conceptData: result.conceptData,
        comparisonList: result.comparisonList,
        suggestedPrompts: result.suggestedPrompts
      }
    ]);

    // Stream text real-time
    streamMessageText(aiMsgId, result.responseText);
  };

  // Add Item to Cart Directly
  const handleDirectAddToCart = (item) => {
    if (!item || !item._id) return;
    const size = (item.sizes && item.sizes.length > 0) ? item.sizes[0] : 'M';
    addToCart(item._id, size);
    toast.success(`🛒 Added ${item.name} (Size: ${size}) to Cart!`);
  };

  // Add Complete Outfit to Cart
  const handleAddOutfitToCart = (outfitItems) => {
    if (!outfitItems || outfitItems.length === 0) return;
    outfitItems.forEach(item => {
      if (item && item._id) {
        const availableSize = (item.sizes && item.sizes.length > 0) ? item.sizes[0] : 'M';
        addToCart(item._id, availableSize);
      }
    });
    if (token) {
      getUserCart(token);
    }
    toast.success("✅ Complete outfit added to cart");
  };

  return (
    <>
      {/* Floating Luxury AI Concierge Logo Button (Bottom Right — Espresso & Sunset Coral Emblem) */}
      <div className="fixed bottom-5 right-5 z-50">
        {!isOpen && (
          <button
            onClick={() => setIsOpen(true)}
            aria-label="Open AI Fashion Stylist"
            className="relative flex items-center gap-2.5 bg-[#1C1917] hover:bg-[#292524] text-white pl-2 pr-3.5 py-2 sm:p-2 sm:w-14 sm:h-14 sm:justify-center rounded-full shadow-[0_14px_34px_rgba(28,25,23,0.32)] border-2 border-[#FFFDF9] ring-4 ring-[#FF6845]/20 hover:ring-[#FF6845]/35 hover:-translate-y-0.5 transition-all duration-300 active:scale-95 group cursor-pointer"
          >
            {/* Bespoke Concierge Sparkle + Fashion Hanger Emblem */}
            <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gradient-to-tr from-[#E85432] via-[#FF6845] to-[#FF9475] flex items-center justify-center shrink-0 shadow-inner">
              <svg
                className="w-5 h-5 text-white group-hover:scale-110 transition-transform duration-300"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {/* Minimalist Hanger Hook + Sparkle Accent */}
                <path d="M12 6.5a2 2 0 1 0-2-2c0 .6.4 1.2 1 1.6L12 7v1.2" />
                <path d="M12 8.2 4.5 13.4c-1.1.7-.6 2.3.7 2.3h13.6c1.3 0 1.8-1.6.7-2.3L12 8.2Z" />
                {/* 4-point Couture Sparkle */}
                <path d="M18.5 3.5 19 5l1.5.5-1.5.5-.5 1.5L18 6l-1.5-.5L18 5l.5-1.5Z" fill="currentColor" stroke="none" />
              </svg>
            </span>
            <span className="sm:hidden text-xs font-semibold tracking-wide pr-0.5">AI Stylist</span>
            {/* Subtle Online Dot */}
            <span className="hidden sm:flex absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-white border-2 border-[#1C1917] items-center justify-center shadow-xs">
              <span className="w-1.5 h-1.5 rounded-full bg-[#FF6845] animate-ping" />
            </span>
          </button>
        )}
      </div>

      {/* Mobile Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/25 backdrop-blur-2xs z-40 sm:hidden transition-opacity duration-300"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Main Concierge Chat Panel (Espresso Slate & Warm Alabaster Pearl Signature Theme) */}
      {isOpen && (
        <div
          ref={dragRef}
          style={
            position
              ? {
                  position: 'fixed',
                  left: `${position.x}px`,
                  top: `${position.y}px`,
                  bottom: 'auto',
                  right: 'auto',
                  margin: 0
                }
              : undefined
          }
          className={`fixed ${
            position ? '' : 'inset-x-2 bottom-2 top-16 sm:top-auto sm:bottom-20 sm:right-6 sm:left-auto'
          } w-auto max-w-[calc(100vw-16px)] ${
            isExpanded ? 'sm:w-[540px] md:w-[620px] sm:h-[670px]' : 'sm:w-[410px] sm:h-[580px]'
          } h-auto max-h-[86vh] bg-[#FAF8F5] rounded-2xl shadow-[0_24px_60px_rgba(28,25,23,0.22)] border border-[#E5DDD3] flex flex-col overflow-hidden z-50 animate-ai-slide-up min-h-[380px] ${
            isDragging ? 'shadow-inner opacity-95 scale-[0.99] transition-none' : 'transition-[width,height] duration-300 ease-out'
          }`}
        >
          {/* Sleek Deep Espresso Header (Distinct Signature Concierge Theme) */}
          <div
            onMouseDown={handleMouseDown}
            onTouchStart={handleTouchStart}
            title="Click & Drag to move chatbot anywhere on screen"
            className="bg-gradient-to-r from-[#1C1917] via-[#27221E] to-[#342C26] text-white p-3 sm:p-3.5 flex items-center justify-between border-b border-white/10 shadow-sm cursor-grab active:cursor-grabbing select-none shrink-0"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {/* Drag Grip Indicator */}
              <div className="flex flex-col gap-0.5 text-white/35 hover:text-white/80 transition-colors pr-0.5 shrink-0 cursor-grab">
                <div className="flex gap-0.5">
                  <span className="w-1 h-1 rounded-full bg-current"></span>
                  <span className="w-1 h-1 rounded-full bg-current"></span>
                </div>
                <div className="flex gap-0.5">
                  <span className="w-1 h-1 rounded-full bg-current"></span>
                  <span className="w-1 h-1 rounded-full bg-current"></span>
                </div>
                <div className="flex gap-0.5">
                  <span className="w-1 h-1 rounded-full bg-current"></span>
                  <span className="w-1 h-1 rounded-full bg-current"></span>
                </div>
              </div>

              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#E85432] via-[#FF6845] to-[#FF9475] flex items-center justify-center text-white border border-white/25 shadow-sm shrink-0">
                <svg
                  className="w-4 h-4 text-white"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 6.5a2 2 0 1 0-2-2c0 .6.4 1.2 1 1.6L12 7v1.2" />
                  <path d="M12 8.2 4.5 13.4c-1.1.7-.6 2.3.7 2.3h13.6c1.3 0 1.8-1.6.7-2.3L12 8.2Z" />
                  <path d="M18.5 3.5 19 5l1.5.5-1.5.5-.5 1.5L18 6l-1.5-.5L18 5l.5-1.5Z" fill="currentColor" stroke="none" />
                </svg>
              </div>

              <div className="min-w-0 truncate">
                <h3 className="font-editorial font-semibold text-sm text-white tracking-wide flex items-center gap-1.5 truncate">
                  Forever Concierge
                  <span className="text-[9px] font-sans font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-[#FF6845]/20 text-[#FF9F87] border border-[#FF6845]/35">
                    AI
                  </span>
                  {position && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setPosition(null);
                      }}
                      title="Reset to default position"
                      className="text-[10px] font-sans text-white/80 hover:text-white bg-white/10 hover:bg-white/20 px-1.5 py-0.5 rounded transition-colors shrink-0"
                    >
                      Reset
                    </button>
                  )}
                </h3>
                <p className="text-[10px] text-white/70 font-light flex items-center gap-1.5 mt-0.5 truncate">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0"></span>
                  <span className="truncate">Personal Stylist &amp; Live Catalog</span>
                </p>
              </div>
            </div>

            {/* Expand Toggle & Close Button */}
            <div className="flex items-center gap-1.5 shrink-0 ml-1">
              <button
                type="button"
                onClick={() => setIsExpanded(prev => !prev)}
                className="hidden sm:flex w-7 h-7 items-center justify-center rounded-full text-white/80 hover:text-white bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
                aria-label={isExpanded ? 'Restore compact chat window' : 'Expand chat window'}
                title={isExpanded ? 'Compact view' : 'Expand view'}
              >
                {isExpanded ? (
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 14h6v6M20 10h-6V4M14 10l7-7M10 14l-7 7" />
                  </svg>
                ) : (
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
                  </svg>
                )}
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="w-7 h-7 flex items-center justify-center rounded-full text-white/80 hover:text-white bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
                aria-label="Close Assistant"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          {/* Messages Stream (Smooth Overscroll-Contained Alabaster Pearl Canvas) */}
          <div
            ref={messagesContainerRef}
            onScroll={handleMessagesScroll}
            className="flex-1 p-3 sm:p-3.5 overflow-y-auto overflow-x-hidden space-y-3 bg-[#FAF8F5] text-xs sm:text-sm max-w-full ai-chat-scroll"
          >
            {messages.map((msg) => (
              <div key={msg.id} className="space-y-2 max-w-full overflow-hidden">
                {/* Chat Bubble */}
                <div className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'} max-w-full`}>
                  <div
                    className={`max-w-[88%] sm:max-w-[84%] p-2.5 sm:p-3 rounded-2xl shadow-2xs break-words overflow-hidden ${
                      msg.sender === 'user'
                        ? 'bg-[#1C1917] text-white rounded-br-xs'
                        : 'bg-white border border-[#EAE3DA] text-[#171717] rounded-bl-xs'
                    }`}
                  >
                    {msg.sender === 'ai' && (
                      <div className="flex items-center gap-1 mb-1 text-[10px] font-bold uppercase tracking-wider text-[#FF6845]">
                        <span>✦ Stylist</span>
                      </div>
                    )}
                    <p className="leading-relaxed text-xs sm:text-sm whitespace-pre-line break-words">{msg.text}</p>
                    {msg.uploadedImage && (
                      <img
                        src={msg.uploadedImage}
                        alt="Uploaded style reference"
                        className="mt-2 w-28 h-28 object-cover rounded-xl border border-white/20 shadow-xs"
                      />
                    )}

                    {/* Suggested Prompts */}
                    {msg.suggestedPrompts && msg.suggestedPrompts.length > 0 && (
                      <div className="mt-2.5 space-y-1.5">
                        <p className="text-[10px] font-medium text-gray-400 uppercase tracking-wider">
                          Suggested Ideas:
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.suggestedPrompts.map((prompt, idx) => (
                            <button
                              key={idx}
                              onClick={() => handleSendPrompt(prompt)}
                              className="text-xs bg-white hover:bg-[#FFF2EC] text-[#171717] hover:text-[#FF6845] border border-[#F2DDD0] hover:border-[#FF6845]/45 rounded-full px-2.5 py-1 transition-all duration-200 text-left font-normal shadow-2xs active:scale-95 cursor-pointer max-w-full truncate"
                            >
                              &ldquo;{prompt}&rdquo;
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* EXPLICIT AI IMAGE GENERATION CONCEPT CARD */}
                {msg.isAiGeneratedConcept && msg.conceptData && (
                  <div className="bg-amber-50/90 border border-amber-200 rounded-2xl p-3.5 shadow-xs space-y-2.5 max-w-full overflow-hidden">
                    <div className="flex items-center justify-between gap-1 flex-wrap border-b border-amber-200/60 pb-1.5">
                      <span className="text-[10px] bg-amber-200/80 text-amber-950 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider flex items-center gap-1">
                        ✨ AI Visual Concept
                      </span>
                      <span className="text-[10px] text-amber-800 font-semibold">
                        Not Store Inventory
                      </span>
                    </div>

                    {/* Full Aspect Ratio AI Image Container */}
                    <div className="relative w-full aspect-square max-h-64 bg-amber-100 rounded-xl overflow-hidden border border-amber-200 shadow-2xs group">
                      <img
                        src={msg.conceptData.imageUrl}
                        alt={msg.conceptData.title}
                        onError={(e) => {
                          e.target.onerror = null;
                          e.target.src = msg.conceptData.fallbackUrl || "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&auto=format&fit=crop&q=80";
                        }}
                        className="w-full h-full object-cover rounded-xl group-hover:scale-102 transition-transform duration-500"
                      />
                    </div>

                    {/* Concept Title & Fashion Breakdown */}
                    <div className="space-y-1 pt-0.5">
                      <h4 className="text-xs font-bold text-amber-950 break-words">
                        {msg.conceptData.title}
                      </h4>
                      {msg.conceptData.fashionStyle && (
                        <div className="text-[11px] text-amber-900 space-y-1 pt-1.5 border-t border-amber-200/60 font-medium">
                          <p><span className="font-semibold text-amber-950">👗 Style:</span> {msg.conceptData.fashionStyle}</p>
                          <p><span className="font-semibold text-amber-950">🧵 Fabric:</span> {msg.conceptData.fabric}</p>
                          <p><span className="font-semibold text-amber-950">💡 Styling Advice:</span> {msg.conceptData.stylingAdvice}</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* REAL STORE PRODUCT RECOMMENDATION CARDS (Fully Responsive Layout) */}
                {msg.recommendations && msg.recommendations.length > 0 && !msg.isAiGeneratedConcept && (
                  <div className="space-y-2 max-w-full overflow-hidden">
                    <div className="flex items-center justify-between px-0.5 flex-wrap gap-1">
                      <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                        {msg.isOutfit ? '👔 Head-to-Toe AI Personal Stylist Outfit:' : 'Matching Store Products:'}
                      </p>
                      {msg.isOutfit && (
                        <span className="text-[10px] bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full font-bold border border-emerald-200">
                          Total ({msg.recommendations.length} items): ₹{msg.recommendations.reduce((sum, item) => sum + (item.price || 0), 0)}
                        </span>
                      )}
                    </div>

                    {/* Compact 2-Column (or 3-Column When Expanded) Responsive Product Grid */}
                    <div className={`grid gap-2 max-w-full ${
                      msg.recommendations.length === 1
                        ? 'grid-cols-1 max-w-[235px]'
                        : isExpanded
                          ? 'grid-cols-2 sm:grid-cols-3'
                          : 'grid-cols-2'
                    }`}>
                      {msg.recommendations.map((item, idx) => {
                        const outfitTypeBadges = ['👕 Topwear', '👖 Bottom', '👟 Footwear', '⌚ Accessory'];
                        const outfitBadge = msg.isOutfit && outfitTypeBadges[idx] ? outfitTypeBadges[idx] : null;

                        return (
                          <div
                            key={item._id || idx}
                            className="bg-white border border-[#EAE3DA] rounded-xl p-2 flex flex-col justify-between gap-1.5 shadow-2xs hover:shadow-md hover:border-[#FF6845]/50 transition-all duration-200 group max-w-full overflow-hidden"
                          >
                            {/* Clean Petite Product Image Container */}
                            <div>
                              <div className="w-full h-28 sm:h-32 bg-[#FAF8F5] rounded-lg overflow-hidden relative border border-[#F0EAE2] cursor-pointer">
                                <img
                                  src={Array.isArray(item.image) ? item.image[0] : (item.image || assets.hero_img)}
                                  alt={item.name}
                                  loading="lazy"
                                  decoding="async"
                                  className="w-full h-full object-contain p-1.5 group-hover:scale-[1.06] transition-transform duration-300"
                                  onClick={() => {
                                    setIsOpen(false);
                                    navigate(`/product/${item._id}`);
                                  }}
                                />

                                {/* Top-Left Compact Badge */}
                                <div className="absolute top-1.5 left-1.5">
                                  {outfitBadge ? (
                                    <span className="text-[8.5px] bg-[#1C1917]/90 text-white backdrop-blur-xs px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider">
                                      {outfitBadge}
                                    </span>
                                  ) : (
                                    <span className="text-[8.5px] bg-[#1C1917]/85 text-white backdrop-blur-xs px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider truncate max-w-[80px] inline-block">
                                      {item.subCategory || item.category || 'Fashion'}
                                    </span>
                                  )}
                                </div>

                                {/* Top-Right Compact Wishlist Heart */}
                                {toggleWishlist && item._id && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleWishlist(item._id);
                                    }}
                                    title="Wishlist"
                                    className={`absolute top-1.5 right-1.5 w-6 h-6 rounded-full flex items-center justify-center backdrop-blur-xs border text-[10px] transition-all active:scale-90 cursor-pointer ${
                                      isInWishlist && isInWishlist(item._id)
                                        ? 'bg-[#FF6845] text-white border-[#FF6845]'
                                        : 'bg-white/90 text-[#686868] border-[#EAE3DA] hover:text-[#FF6845]'
                                    }`}
                                  >
                                    {isInWishlist && isInWishlist(item._id) ? '♥' : '♡'}
                                  </button>
                                )}

                                {/* Bottom-Right Tiny Rating Badge */}
                                {item.averageRating > 0 && (
                                  <div className="absolute bottom-1.5 right-1.5 bg-[#1C1917]/80 text-amber-300 text-[9px] font-bold px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                                    ★ {item.averageRating}
                                  </div>
                                )}
                              </div>

                              {/* Neat Compact Title & Price */}
                              <div className="pt-1.5 space-y-0.5 min-w-0">
                                <h4
                                  onClick={() => {
                                    setIsOpen(false);
                                    navigate(`/product/${item._id}`);
                                  }}
                                  className="text-[11px] font-semibold text-[#171717] truncate cursor-pointer hover:text-[#FF6845] transition-colors"
                                  title={item.name}
                                >
                                  {item.name}
                                </h4>

                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-xs font-extrabold text-[#1C1917]">
                                    {currency || '₹'}{item.price}
                                  </span>
                                  {item.discount > 0 && (
                                    <span className="text-[9px] bg-[#FFF1EB] text-[#FF6845] font-bold px-1.5 py-0.2 rounded-full">
                                      -{item.discount}%
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Compact Action Pills */}
                            <div className="flex items-center gap-1 pt-1 border-t border-[#F0EAE2]">
                              <button
                                onClick={() => handleDirectAddToCart(item)}
                                title="Add to Cart"
                                className="flex-1 bg-[#1C1917] hover:bg-[#FF6845] text-white py-1 rounded-full text-[10px] font-bold transition-colors flex items-center justify-center gap-1 active:scale-95 cursor-pointer truncate"
                              >
                                + Cart
                              </button>
                              <button
                                onClick={() => {
                                  setIsOpen(false);
                                  navigate(`/product/${item._id}`);
                                }}
                                title="View Product"
                                className="px-2 bg-[#FAF8F5] hover:bg-[#FFF1EB] text-[#171717] hover:text-[#FF6845] border border-[#E5DDD3] py-1 rounded-full text-[10px] font-bold transition-colors active:scale-95 cursor-pointer shrink-0"
                              >
                                View
                              </button>
                              <button
                                onClick={() => addToCompare(item)}
                                title="Compare"
                                className="w-6 h-6 bg-[#FAF8F5] hover:bg-[#FFF1EB] text-[#686868] hover:text-[#FF6845] border border-[#E5DDD3] rounded-full text-[10px] flex items-center justify-center transition-colors active:scale-95 cursor-pointer shrink-0"
                              >
                                ⚖️
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Add Complete Outfit to Cart Button */}
                    {msg.isOutfit && (
                      <button
                        onClick={() => handleAddOutfitToCart(msg.recommendations)}
                        className="w-full mt-1.5 py-2.5 px-3 bg-gradient-to-r from-[#FF6845] to-[#E85432] hover:opacity-95 text-white rounded-full text-xs font-extrabold transition-all shadow-sm flex items-center justify-center gap-1.5 active:scale-98 cursor-pointer truncate"
                      >
                        <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 100 4 2 2 0 000-4z" />
                        </svg>
                        <span className="truncate">
                          🛒 Add Complete Outfit to Cart — ₹{msg.recommendations.reduce((sum, item) => sum + (item.price || 0), 0)}
                        </span>
                      </button>
                    )}
                  </div>
                )}

                {/* PRICE & SPECS COMPARISON CARDS */}
                {msg.comparisonList && msg.comparisonList.length > 0 && (
                  <div className="bg-[#FFF6F1] border border-[#FAD6C6] rounded-2xl p-3 shadow-xs space-y-2.5 max-w-full overflow-hidden mt-2">
                    <div className="flex items-center justify-between border-b border-[#FAD6C6] pb-1.5 flex-wrap gap-1">
                      <span className="text-[10px] bg-gradient-to-r from-[#FF6845] to-[#E85432] text-white px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider flex items-center gap-1">
                        ⚖️ Live Price & Specs Comparison
                      </span>
                      <span className="text-[10px] text-[#E85432] font-bold">
                        {msg.comparisonList.length} Items Compared
                      </span>
                    </div>

                    <div className="space-y-2 max-w-full">
                      {msg.comparisonList.map((compItem, cIdx) => (
                        <div
                          key={compItem.id || cIdx}
                          className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 transition-all ${
                            compItem.isTarget
                              ? 'bg-white border-[#064E45] ring-1 ring-[#064E45]/30 shadow-2xs'
                              : 'bg-white/95 border-[#EDE2D4] hover:border-[#064E45]/40'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <img
                              src={compItem.image || assets.hero_img}
                              alt={compItem.name}
                              className="w-12 h-14 rounded-lg object-cover bg-gray-100 shrink-0 border border-gray-100"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1 flex-wrap">
                                {compItem.isTarget && (
                                  <span className="text-[9px] bg-[#FF6845]/15 text-[#FF6845] font-bold px-1.5 py-0.5 rounded uppercase">
                                    Selected
                                  </span>
                                )}
                                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${
                                  compItem.priceNote.includes('CHEAPER')
                                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                    : 'bg-gray-100 text-gray-700 border-gray-200'
                                }`}>
                                  {compItem.priceNote}
                                </span>
                              </div>
                              <h5 className="text-xs font-bold text-gray-900 truncate mt-0.5">{compItem.name}</h5>
                              <p className="text-xs font-black text-gray-900 flex items-center gap-1 mt-0.5">
                                ₹{compItem.price} <span className="text-[10px] text-gray-500 font-medium">• {compItem.rating}</span>
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              onClick={() => handleDirectAddToCart(compItem)}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all shadow-2xs active:scale-95 cursor-pointer flex items-center gap-1"
                            >
                              🛒 Add
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}

            {/* Typing Indicator */}
            {isTyping && (
              <div className="flex justify-start">
                <div className="bg-white border border-[#EDE2D4] px-3 py-2 rounded-2xl rounded-bl-xs shadow-2xs flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce"></span>
                  <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:0.2s]"></span>
                  <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:0.4s]"></span>
                </div>
              </div>
            )}

            <div ref={chatEndRef} />
          </div>

          {/* Smooth Scrollable Quick Chips + Concierge Footer Input Bar */}
          <div className="px-2.5 sm:px-3 pt-2 pb-2.5 sm:pb-3 bg-white border-t border-[#EAE3DA] shrink-0">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2 scroll-smooth">
              {QUICK_DISCOVER_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleSendPrompt(chip)}
                  className="shrink-0 text-[10.5px] font-medium px-2.5 py-1 rounded-full bg-[#FAF8F5] hover:bg-[#FFF1EB] text-[#4A433D] hover:text-[#FF6845] border border-[#EAE3DA] hover:border-[#FF6845]/40 transition-colors cursor-pointer active:scale-95"
                >
                  {chip}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendPrompt(inputQuery);
              }}
              className="flex items-center gap-1.5 bg-[#FAF8F5] border border-[#E5DDD3] rounded-full px-2.5 sm:px-3 py-1.5 focus-within:border-[#FF6845] focus-within:bg-white transition-colors max-w-full"
            >
              {/* Hidden Visual Search Image Input */}
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageMatchUpload}
                className="hidden"
                aria-label="Upload image for fashion visual match"
              />

              {/* Visual Match Camera Button */}
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                title="Upload clothing photo to find matching items"
                aria-label="Upload photo for matching styles"
                className="w-7 h-7 flex items-center justify-center rounded-full text-[#686868] hover:text-[#FF6845] hover:bg-[#FFF1EB] transition-colors shrink-0 cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  <circle cx="12" cy="13" r="3" strokeWidth="1.8" />
                </svg>
              </button>

              {/* Input Field */}
              <input
                type="text"
                value={inputQuery}
                onChange={(e) => setInputQuery(e.target.value)}
                placeholder="Ask 'Women styles', 'Show shirts', 'I want pants'..."
                className="flex-1 bg-transparent text-xs outline-none text-gray-800 placeholder-gray-400 px-1 font-medium min-w-0"
              />

              {/* Send Button */}
              <button
                type="submit"
                disabled={!inputQuery.trim()}
                className="w-7 h-7 flex items-center justify-center rounded-full bg-gradient-to-r from-[#FF6845] to-[#E85432] disabled:bg-[#EDE2D4] disabled:from-[#EDE2D4] disabled:to-[#EDE2D4] text-white transition-all hover:opacity-95 active:scale-95 cursor-pointer shrink-0 shadow-xs"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 12L3 21l18-9L3 3l3 9zm0 0h75" />
                </svg>
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default AIFashionAssistant;
