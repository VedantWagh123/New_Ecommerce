import React, { useContext, useEffect, useState, useRef } from 'react'
import { ShopContext } from '../context/ShopContext'
import { assets } from '../assets/assets';
import { useLocation, useNavigate } from 'react-router-dom';
import VisualSearchModal from './VisualSearchModal';

const SearchBar = () => {
    const { search, setSearch, showSearch, setShowSearch, products, nluSearchResult, setNluSearchResult, isNluSearching, fetchNluSearch } = useContext(ShopContext);
    const [localSearch, setLocalSearch] = useState(search);
    const [showVisualModal, setShowVisualModal] = useState(false);
    const [suggestions, setSuggestions] = useState([]);
    
    const navigate = useNavigate();
    const location = useLocation();
    const dropdownRef = useRef(null);

    // Sync local search when global search changes (e.g. cleared elsewhere)
    useEffect(() => {
        setLocalSearch(search);
    }, [search]);

    // Debounced auto-suggestions and NLU query routing
    useEffect(() => {
        if (localSearch.trim().length === 0) {
            setSuggestions([]);
            if (nluSearchResult) setNluSearchResult(null);
            return;
        }

        const query = localSearch.trim();
        
        const isComplexQuery = (q) => {
            const tokens = q.toLowerCase().split(/\s+/).filter(Boolean);
            if (tokens.length > 2) return true; // 3 or more words
            const nluKeywords = ['under', 'below', 'for', 'budget', 'rupees', 'rs', '₹', 'outfit', 'college', 'party', 'casual', 'formal', 'wedding', 'wear', 'cheap', 'best', 'trending'];
            return tokens.some(t => nluKeywords.includes(t));
        };

        const timer = setTimeout(() => {
            if (isComplexQuery(query)) {
                fetchNluSearch(query);
            } else {
                setNluSearchResult(null);
                const qLower = query.toLowerCase();
                const matches = products.filter(item => 
                    item.name.toLowerCase().includes(qLower) || 
                    item.category.toLowerCase().includes(qLower)
                );
                setSuggestions(matches.slice(0, 5));
            }
        }, 400); // 400ms debounce

        return () => clearTimeout(timer);
    }, [localSearch, products]);

    // Update suggestions automatically when NLU results arrive
    useEffect(() => {
        if (nluSearchResult && nluSearchResult.products) {
            setSuggestions(nluSearchResult.products.slice(0, 5));
        }
    }, [nluSearchResult]);

    // Close suggestions when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setSuggestions([]);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleSearchSubmit = (e) => {
        if (e.key === 'Enter') {
            setSearch(localSearch);
            setSuggestions([]);
            navigate('/collection');
        }
    };

    const handleSuggestionClick = (productId) => {
        setShowSearch(false);
        setSearch(''); 
        setLocalSearch('');
        setSuggestions([]);
        navigate(`/product/${productId}`);
    };

    return showSearch ? (
        <div className='border-b border-[#EDE2D4] bg-[#FFF7ED]/95 backdrop-blur-md text-center relative z-50 transition-all duration-300 -mx-2 sm:-mx-[5vw] md:-mx-[7vw] lg:-mx-[9vw] px-3 sm:px-4 flex items-center justify-center gap-2 sm:gap-3'>
            <div className='inline-flex items-center justify-center border border-[#DFD1C0] px-3.5 sm:px-5 py-2.5 my-4 rounded-full flex-1 sm:flex-none sm:w-1/2 min-w-0 max-w-2xl bg-[#FFFDF9] shadow-sm gap-2 relative transition-all focus-within:border-[#064E45] focus-within:shadow-md' ref={dropdownRef}>
                <input 
                    value={localSearch} 
                    onChange={(e)=>setLocalSearch(e.target.value)} 
                    onKeyDown={handleSearchSubmit}
                    className='flex-1 min-w-0 outline-none bg-transparent text-sm text-[#171717] placeholder-[#8A8178]' 
                    type="text" 
                    placeholder='Search for products, categories or brands (Press Enter)...'
                    autoFocus
                />
                
                <button
                    type="button"
                    onClick={() => setShowVisualModal(true)}
                    className="text-gray-500 hover:text-black transition-colors text-sm px-2 border-l border-gray-200 cursor-pointer flex items-center justify-center"
                    title="Search by Image or Camera"
                >
                    📷
                </button>

                <img 
                    className='w-4 cursor-pointer opacity-60 hover:opacity-100 transition-opacity' 
                    src={assets.search_icon} 
                    alt="Search" 
                    onClick={() => {
                        setSearch(localSearch);
                        setSuggestions([]);
                        navigate('/collection');
                    }}
                />

                {/* Suggestions Dropdown */}
                {localSearch.trim().length > 0 && (suggestions.length > 0 || isNluSearching) && (
                    <div className="absolute top-full left-0 right-0 mt-2 bg-[#FFFDF9] border border-[#EDE2D4] rounded-2xl shadow-xl overflow-hidden text-left z-50 animate-fade-in max-h-80 overflow-y-auto">
                        <div className="px-4 py-2 bg-[#FFF7ED] text-[10px] font-bold text-[#064E45] uppercase tracking-wider border-b border-[#EDE2D4] flex justify-between items-center">
                            <span>{isNluSearching ? 'AI IS SEARCHING...' : (nluSearchResult ? 'AI SUGGESTED PRODUCTS' : 'SUGGESTED PRODUCTS')}</span>
                            {isNluSearching && <span className="w-3 h-3 border-2 border-[#064E45] border-t-transparent rounded-full animate-spin"></span>}
                        </div>
                        
                        {isNluSearching ? (
                            // Skeleton loader
                            [...Array(3)].map((_, idx) => (
                                <div key={idx} className="flex items-center gap-3 px-4 py-3 border-b border-gray-50 animate-pulse">
                                    <div className="w-10 h-10 bg-gray-200 rounded-lg"></div>
                                    <div className="flex-1 space-y-2">
                                        <div className="h-3 bg-gray-200 rounded w-3/4"></div>
                                        <div className="h-2 bg-gray-200 rounded w-1/2"></div>
                                    </div>
                                    <div className="h-4 bg-gray-200 rounded w-12"></div>
                                </div>
                            ))
                        ) : (
                            suggestions.map((item) => (
                                <div 
                                    key={item._id} 
                                    onClick={() => handleSuggestionClick(item._id)}
                                    className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 cursor-pointer transition-colors border-b border-gray-50 last:border-0"
                                >
                                    <img src={item.image[0]} alt={item.name} className="w-10 h-10 object-cover rounded-lg border border-gray-200" />
                                    <div className="flex-1">
                                        <p className="text-sm font-semibold text-gray-900 line-clamp-1">{item.name}</p>
                                        <p className="text-xs text-gray-500 font-medium capitalize">{item.category} • {item.subCategory}</p>
                                    </div>
                                    <div className="text-sm font-bold text-gray-900">
                                        ${item.price}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                )}
            </div>
            
            <img 
                onClick={()=> {
                    setShowSearch(false);
                    setSuggestions([]);
                }} 
                className='inline w-3.5 shrink-0 cursor-pointer opacity-60 hover:opacity-100 transition-opacity' 
                src={assets.cross_icon} 
                alt="Close" 
            />

            <VisualSearchModal
                isOpen={showVisualModal}
                onClose={() => setShowVisualModal(false)}
            />
        </div>
    ) : null
}

export default SearchBar
