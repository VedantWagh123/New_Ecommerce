import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { assets } from '../assets/assets';

const categoryData = [
  {
    id: 'men',
    title: 'Men',
    tagline: 'Classic & Modern',
    categoryName: 'Men',
    cardBg: 'from-[#EFF6F0] to-[#F7FBF8]',
    cardBorder: 'border-[#DDECE1] hover:border-[#0B6B3F]/40',
    thumbBg: 'bg-[#EFF6F0]',
    arrowColor: 'text-[#0B6B3F]',
    portrait: true,
    image: assets.cat_card_men
  },
  {
    id: 'women',
    title: 'Women',
    tagline: 'Elegance & Comfort',
    categoryName: 'Women',
    cardBg: 'from-[#FCF0F2] to-[#FFF7F8]',
    cardBorder: 'border-[#F4DCE1] hover:border-[#D6455D]/40',
    thumbBg: 'bg-[#FBE4E8]',
    arrowColor: 'text-[#D6455D]',
    portrait: true,
    image: assets.cat_card_women
  },
  {
    id: 'kids',
    title: 'Kids',
    tagline: 'Playful Style',
    categoryName: 'Kids',
    cardBg: 'from-[#EDF3FC] to-[#F6F9FE]',
    cardBorder: 'border-[#DAE5F6] hover:border-[#2563EB]/40',
    thumbBg: 'bg-[#F3F7FD]',
    arrowColor: 'text-[#2563EB]',
    portrait: true,
    image: assets.cat_card_kids
  },
  {
    id: 'footwear',
    title: 'Footwear',
    tagline: 'Step in Style',
    categoryName: 'Footwear',
    cardBg: 'from-[#FDF2EA] to-[#FFF9F4]',
    cardBorder: 'border-[#F5E0D0] hover:border-[#E06336]/40',
    thumbBg: 'bg-[#FCEAD9]',
    arrowColor: 'text-[#E06336]',
    portrait: false,
    image: assets.cat_card_footwear
  },
  {
    id: 'accessories',
    title: 'Accessories',
    tagline: 'Finishing Touches',
    categoryName: 'Accessories',
    cardBg: 'from-[#F2EEFC] to-[#F9F7FE]',
    cardBorder: 'border-[#E3DBF7] hover:border-[#6D4BC4]/40',
    thumbBg: 'bg-[#F6F3FD]',
    arrowColor: 'text-[#6D4BC4]',
    portrait: false,
    image: assets.cat_card_accessories
  },
  {
    id: 'jewellery',
    title: 'Jewellery',
    tagline: 'Timeless Shine',
    categoryName: 'Jewellery',
    cardBg: 'from-[#FBF4E9] to-[#FFFBF5]',
    cardBorder: 'border-[#F0E2CD] hover:border-[#B47D2C]/40',
    thumbBg: 'bg-[#FDF8F0]',
    arrowColor: 'text-[#B47D2C]',
    portrait: false,
    image: assets.cat_card_jewellery
  },
  {
    id: 'winterwear',
    title: 'Winterwear',
    tagline: 'Warm & Cozy',
    categoryName: 'Winterwear',
    cardBg: 'from-[#EEF3FA] to-[#F7FAFE]',
    cardBorder: 'border-[#DDE6F4] hover:border-[#3B5998]/40',
    thumbBg: 'bg-[#F2F6FC]',
    arrowColor: 'text-[#3B5998]',
    portrait: false,
    image: assets.cat_card_winterwear
  },
  {
    id: 'sportswear',
    title: 'Sportswear',
    tagline: 'Active Fit',
    categoryName: 'Sportswear',
    cardBg: 'from-[#ECF5EE] to-[#F5FAF6]',
    cardBorder: 'border-[#DAEADF] hover:border-[#0B6B3F]/40',
    thumbBg: 'bg-[#F2F8F4]',
    arrowColor: 'text-[#0B6B3F]',
    portrait: false,
    image: assets.cat_card_sportswear
  }
];

const CategorySection = () => {
  return (
    <section
      aria-label="Popular Categories"
      className="my-6 sm:my-8 bg-[#FFFDF9] rounded-[24px] sm:rounded-[30px] border border-[#EDE2D4]/85 py-7 sm:py-9 px-4 sm:px-7 shadow-[0_14px_40px_rgba(23,23,23,0.04)]"
    >
      <div className="max-w-7xl mx-auto">
        {/* Section Header */}
        <div className="flex justify-between items-center mb-5 sm:mb-6 gap-3">
          <h2 className="text-xl sm:text-[26px] font-editorial font-semibold text-[#171717] tracking-tight flex items-center">
            <span>Popular Categories</span>
            <span aria-hidden="true" className="text-[#0B6B3F] font-sans font-semibold text-base sm:text-lg ml-2 tracking-tight">
              {'//'}
            </span>
          </h2>

          <Link
            to="/collection"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#D8CFC3] bg-white hover:border-[#0B6B3F] hover:text-[#0B6B3F] px-3.5 sm:px-4 py-1.5 text-xs font-semibold text-[#171717] transition-all shadow-2xs cursor-pointer shrink-0"
          >
            <span>View All</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        {/* Soft Pastel Gradient Category Pill Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {categoryData.map((cat) => (
            <Link
              key={cat.id}
              to={`/collection?category=${encodeURIComponent(cat.categoryName)}`}
              className={`w-full text-left flex items-center justify-between gap-2.5 p-2.5 sm:p-3 bg-gradient-to-r ${cat.cardBg} border ${cat.cardBorder} rounded-[18px] sm:rounded-[20px] shadow-[0_4px_14px_rgba(23,23,23,0.03)] hover:shadow-[0_10px_24px_rgba(23,23,23,0.07)] hover:-translate-y-0.5 transition-all duration-300 cursor-pointer group`}
            >
              <div className="flex items-center min-w-0 flex-1">
                <div className={`w-14 h-12 sm:w-[66px] sm:h-[58px] flex-shrink-0 ${cat.thumbBg} rounded-[14px] overflow-hidden flex items-center justify-center border border-white/95 shadow-[0_3px_10px_rgba(0,0,0,0.03)]`}>
                  <img
                    src={cat.image}
                    alt={`${cat.title} — ${cat.tagline}`}
                    loading="lazy"
                    decoding="async"
                    className={`w-full h-full object-cover ${
                      cat.portrait ? 'object-top' : 'object-center'
                    } transition-transform duration-500 ease-out group-hover:scale-110`}
                  />
                </div>
                <div className="ml-3 min-w-0">
                  <h3 className="text-[13px] sm:text-sm font-bold text-[#171717] truncate">
                    {cat.title}
                  </h3>
                  <p className="text-[11px] sm:text-xs text-[#686868] mt-0.5 truncate">
                    {cat.tagline}
                  </p>
                </div>
              </div>

              {/* Clean Circular Arrow Pill Matching Pastel Accent */}
              <span
                aria-hidden="true"
                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white ${cat.arrowColor} flex items-center justify-center shrink-0 shadow-[0_2px_8px_rgba(0,0,0,0.06)] transition-transform duration-300 group-hover:translate-x-0.5`}
              >
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={2.2} />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
};

export default CategorySection;
