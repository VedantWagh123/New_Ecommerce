/* eslint-disable react/prop-types */
import { useContext, useState, useEffect } from 'react'
import { ShopContext } from '../context/ShopContext'
import {Link} from 'react-router-dom'
import { optimizeImageUrl } from '../utils/seo'

const ProductItem = ({id,image,name,price,description}) => {
    
    const {currency, toggleWishlist, isInWishlist} = useContext(ShopContext);
    const [visibleImageIndex, setVisibleImageIndex] = useState(0);
    const [isHovered, setIsHovered] = useState(false);

    const inWishlist = isInWishlist(id);

    useEffect(() => {
        let interval;
        if (isHovered && image.length > 1) {
            interval = setInterval(() => {
                setVisibleImageIndex((prev) => (prev + 1) % image.length);
            }, 2000);
        } else {
            setVisibleImageIndex(0);
        }
        return () => clearInterval(interval);
    }, [isHovered, image]);

    const handleWishlistClick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleWishlist(id);
    };

  return (
    <Link onClick={()=>scrollTo(0,0)} 
          onMouseEnter={() => setIsHovered(true)} 
          onMouseLeave={() => setIsHovered(false)} 
          className='text-[#171717] cursor-pointer group relative block' 
          to={`/product/${id}`}>
      <div className='relative overflow-hidden aspect-[4/5] rounded-2xl border border-[#EDE2D4] shadow-2xs group-hover:shadow-[0_14px_32px_rgba(6,78,69,0.10)] group-hover:border-[#064E45]/30 transition-all duration-500 bg-white'>
        
        {/* Wishlist Heart Button */}
        <button
            onClick={handleWishlistClick}
            className={`absolute top-2.5 right-2.5 z-20 w-8 h-8 rounded-full bg-[#FFFDF9]/95 backdrop-blur-xs border border-[#EDE2D4] flex items-center justify-center transition-all duration-300 shadow-sm ${
                inWishlist ? 'scale-110 text-[#FF6845]' : 'text-[#686868] hover:text-[#FF6845] opacity-90 group-hover:opacity-100 hover:scale-110'
            }`}
            title={inWishlist ? 'Remove from Wishlist' : 'Add to Wishlist'}
            aria-label={inWishlist ? `Remove ${name} from Wishlist` : `Add ${name} to Wishlist`}
        >
            <svg 
                className="w-4 h-4 transition-transform active:scale-125" 
                fill={inWishlist ? 'currentColor' : 'none'} 
                stroke="currentColor" 
                viewBox="0 0 24 24"
            >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
            </svg>
        </button>

        {/* Padded Sliding Image Container (Prevents Side Cropping During Hover Zoom) */}
        <div className='flex w-full h-full transition-transform duration-700 ease-in-out' 
             style={{ transform: `translateX(-${visibleImageIndex * 100}%)` }}>
          {image.map((img, index) => (
            <div key={index} className='w-full h-full flex-shrink-0 p-2 sm:p-2.5 flex items-center justify-center overflow-hidden bg-white'>
              <img 
                   className='w-full h-full object-contain object-center transition-transform duration-500 ease-out group-hover:scale-[1.06]' 
                   src={optimizeImageUrl(img, 540)} 
                   loading="lazy"
                   decoding="async"
                   alt={`${name} — view ${index + 1}`} />
            </div>
          ))}
        </div>
        
        {/* Sleek Bottom-Anchored Hover Description */}
        <div className='pointer-events-none absolute inset-x-0 bottom-0 pt-8 pb-2.5 px-3 bg-gradient-to-t from-[#064E45]/90 via-[#064E45]/55 to-transparent flex flex-col justify-end opacity-0 group-hover:opacity-100 transition-all duration-400 translate-y-2 group-hover:translate-y-0 z-10'>
          <p className='text-white text-[10px] sm:text-[11px] font-light leading-tight line-clamp-2'>
            {description || "Explore our premium collection, crafted for style and comfort."}
          </p>
        </div>
      </div>
      <div className='pt-2.5 pb-1'>
        <p className='text-[12px] sm:text-[13px] font-medium text-[#171717] group-hover:text-[#064E45] transition-colors truncate'>{name}</p>
        <p className='text-[12px] sm:text-[13px] font-bold text-[#064E45]'>{currency}{price}</p>
      </div>
    </Link>
  )
}

export default ProductItem
