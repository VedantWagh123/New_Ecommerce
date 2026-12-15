import { useContext, useEffect, useState } from 'react'
import { ShopContext } from '../context/ShopContext'
import { Link, useNavigate } from 'react-router-dom'
import { optimizeImageUrl } from '../utils/seo'

const FeaturedProducts = () => {
    const { products, currency, toggleWishlist, isInWishlist } = useContext(ShopContext);
    const [featured, setFeatured] = useState([]);
    const navigate = useNavigate();

    useEffect(() => {
        setFeatured(products.filter(item => item.isFeatured).slice(0, 4));
    }, [products]);

    if (featured.length === 0) return null;

    return (
        <section className="bg-[#FFF7ED] py-6 sm:py-8 px-1 sm:px-2">
            <div className="max-w-7xl mx-auto">
                {/* Section Header */}
                <div className="flex justify-between items-center mb-4 sm:mb-6">
                    <h2 className="text-xl sm:text-2xl font-editorial font-semibold text-[#064E45]">Featured Products</h2>
                    <Link
                        to="/collection"
                        className="text-[#064E45] hover:text-[#FF6845] font-medium cursor-pointer text-xs sm:text-sm flex items-center gap-1 transition-colors"
                    >
                        View All 
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
                    </Link>
                </div>

                {/* Products Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                    {featured.map((item, index) => {
                        const inWishlist = isInWishlist(item._id);
                        const originalPrice = (item.price * 1.25).toFixed(2);
                        const discount = Math.round(((originalPrice - item.price) / originalPrice) * 100);

                        return (
                            <Link 
                                key={index} 
                                to={`/product/${item._id}`}
                                className="flex items-center p-2.5 sm:p-3 bg-[#FFFDF9] rounded-2xl border border-[#EDE2D4] shadow-2xs hover:border-[#064E45]/40 hover:shadow-md transition-all cursor-pointer relative group"
                            >
                                {/* Badges */}
                                <div className="absolute top-3 left-3 z-10">
                                    <span className="bg-[#FF6845] text-white text-[9px] font-bold px-2 py-0.5 rounded-full shadow-xs">
                                        -{discount}%
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    aria-label={inWishlist ? `Remove ${item.name} from Wishlist` : `Add ${item.name} to Wishlist`}
                                    onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        toggleWishlist(item._id);
                                    }}
                                    className={`absolute top-2.5 right-2.5 z-10 w-7 h-7 rounded-full bg-[#FFF7ED] border border-[#EDE2D4] flex items-center justify-center transition-colors ${
                                        inWishlist ? 'text-[#FF6845]' : 'text-[#8C847A] hover:text-[#FF6845]'
                                    }`}
                                >
                                    <svg className="w-3.5 h-3.5" fill={inWishlist ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                                    </svg>
                                </button>

                                {/* Image */}
                                <div className="w-20 h-20 sm:w-24 sm:h-24 flex-shrink-0 bg-[#FFF7ED] rounded-xl overflow-hidden mr-3">
                                    <img src={optimizeImageUrl(item.image[0], 300)} loading="lazy" decoding="async" alt={item.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                                </div>

                                {/* Details */}
                                <div className="flex-1 min-w-0 flex flex-col justify-center pr-5">
                                    <h3 className="text-xs sm:text-sm font-bold text-[#171717] line-clamp-2">{item.name}</h3>
                                    
                                    {/* Rating Mock */}
                                    <div className="flex items-center mt-0.5">
                                        <div className="flex text-[#FF6845] text-[10px]">
                                            <span>★</span><span>★</span><span>★</span><span>★</span><span className="text-[#EDE2D4]">★</span>
                                        </div>
                                        <span className="text-[11px] text-[#686868] ml-1">(1.2k)</span>
                                    </div>

                                    {/* Price and Cart */}
                                    <div className="flex items-end justify-between mt-1.5">
                                        <div>
                                            <span className="text-sm sm:text-base font-bold text-[#064E45]">{currency}{item.price}</span>
                                            <span className="text-[11px] text-[#8C847A] line-through ml-1.5">{currency}{originalPrice}</span>
                                        </div>
                                        <button 
                                            type="button"
                                            aria-label={`View ${item.name}`}
                                            onClick={(e) => {
                                                e.preventDefault();
                                                e.stopPropagation();
                                                navigate(`/product/${item._id}`);
                                            }}
                                            className="w-7 h-7 rounded-full border border-[#DFD1C0] flex items-center justify-center text-[#064E45] hover:bg-[#064E45] hover:text-white hover:border-[#064E45] transition-colors"
                                        >
                                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
                                        </button>
                                    </div>
                                </div>
                            </Link>
                        )
                    })}
                </div>
            </div>
        </section>
    )
}

export default FeaturedProducts
