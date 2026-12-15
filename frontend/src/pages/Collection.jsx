import { useContext, useEffect, useState, useRef, useCallback } from 'react'
import { ShopContext } from '../context/ShopContext'
import { assets } from '../assets/assets';
import Title from '../components/Title';
import ProductItem from '../components/ProductItem';
import { useLocation, useSearchParams } from 'react-router-dom';
import Seo from '../components/Seo';
import { buildBreadcrumbSchema, getSiteOrigin } from '../utils/seo';

const ALL_CATEGORIES = [
  'Men',
  'Women',
  'Kids',
  'Footwear',
  'Accessories',
  'Jewellery',
  'Winterwear',
  'Sportswear',
  'Ethnic Wear',
  'Fashion Essentials'
];

const Collection = () => {
  const { products, search, showSearch, nluSearchResult } = useContext(ShopContext);
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlCategory = searchParams.get('category');
  const urlQuery = (searchParams.get('q') || '').trim();
  const prevUrlCategoryRef = useRef(urlCategory);

  const [showFilter, setShowFilter] = useState(false);
  const [filterProducts, setFilterProducts] = useState([]);
  const [category, setCategory] = useState(() => {
    if (urlCategory) return [urlCategory];
    if (location.state?.category) return [location.state.category];
    return [];
  });
  const [subCategory, setSubCategory] = useState([]);
  const [sortType, setSortType] = useState('relavent');

  // Sync category from URL (?category=) or navigation state
  useEffect(() => {
    if (urlCategory) {
      setCategory([urlCategory]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (location.state?.category) {
      setCategory([location.state.category]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (location.state?.reset || prevUrlCategoryRef.current) {
      setCategory([]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    prevUrlCategoryRef.current = urlCategory;
  }, [urlCategory, location.state]);

  const syncCategoryParam = (nextCategories) => {
    const nextParams = new URLSearchParams(searchParams);
    if (nextCategories.length === 1) {
      nextParams.set('category', nextCategories[0]);
    } else {
      nextParams.delete('category');
    }
    setSearchParams(nextParams, { replace: true });
  };

  const toggleCategory = (e) => {
    const val = e.target.value;
    const next = category.includes(val)
      ? category.filter(item => item !== val)
      : [...category, val];
    setCategory(next);
    syncCategoryParam(next);
  };

  const toggleSubCategory = (e) => {
    const val = e.target.value;
    if (subCategory.includes(val)) {
      setSubCategory(prev => prev.filter(item => item !== val));
    } else {
      setSubCategory(prev => [...prev, val]);
    }
  };

  const applyFilter = useCallback(() => {
    let productsCopy = products.slice();

    // Search input filter with NLU fallback or URL ?q= query
    const activeSearch = showSearch && search ? search : urlQuery;
    if (activeSearch) {
      if (showSearch && search && nluSearchResult && nluSearchResult.query === search) {
        productsCopy = nluSearchResult.products.slice();
      } else {
        const q = activeSearch.toLowerCase();
        productsCopy = productsCopy.filter((item) => {
          const itemCats = Array.isArray(item.category) ? item.category.join(' ') : (item.category || '');
          return (
            (item.name || '').toLowerCase().includes(q) ||
            (item.description || '').toLowerCase().includes(q) ||
            itemCats.toLowerCase().includes(q) ||
            (item.subCategory || '').toLowerCase().includes(q)
          );
        });
      }
    }

    // Category filter (Strict category matching so Men, Women, & Kids sections stay 100% separated)
    if (category.length > 0) {
      productsCopy = productsCopy.filter(item => {
        let itemCats = [];
        if (Array.isArray(item.category)) {
          itemCats = item.category.map(c => (c || '').trim().toLowerCase());
        } else if (typeof item.category === 'string') {
          itemCats = [(item.category || '').trim().toLowerCase()];
        }

        const itemSub = (item.subCategory || '').trim().toLowerCase();

        return category.some(cat => {
          const selectedCat = cat.trim().toLowerCase();

          // 1. Exact Category or SubCategory match
          if (itemCats.includes(selectedCat) || itemSub === selectedCat) {
            return true;
          }

          // 2. Fallback for non-gender categories (e.g. Footwear, Accessories, Jewellery, Sportswear, Ethnic Wear)
          if (!['men', 'women', 'kids'].includes(selectedCat)) {
            const itemName = (item.name || '').toLowerCase();
            const itemDesc = (item.description || '').toLowerCase();
            return itemName.includes(selectedCat) || itemDesc.includes(selectedCat);
          }

          return false;
        });
      });
    }

    // SubCategory / Type filter
    if (subCategory.length > 0) {
      productsCopy = productsCopy.filter(item => {
        const pSub = (item.subCategory || '').toLowerCase();
        return subCategory.some(sub => pSub === sub.toLowerCase());
      });
    }

    if (sortType === 'low-high') {
      productsCopy.sort((a, b) => a.price - b.price);
    } else if (sortType === 'high-low') {
      productsCopy.sort((a, b) => b.price - a.price);
    }

    setFilterProducts(productsCopy);
  }, [products, showSearch, search, urlQuery, nluSearchResult, category, subCategory, sortType]);

  useEffect(() => {
    applyFilter();
  }, [applyFilter]);

  const singleCat = category.length === 1 && subCategory.length === 0 && !urlQuery ? category[0] : null;
  const origin = getSiteOrigin();
  const canonicalPath = singleCat ? `/collection?category=${encodeURIComponent(singleCat)}` : '/collection';
  const seoTitle = singleCat
    ? `${singleCat} Collection — Shop ${singleCat} Fashion | Forever Fashion`
    : urlQuery
      ? `Search "${urlQuery}" — Collection | Forever Fashion`
      : 'All Collections — Clothing, Footwear & Accessories | Forever Fashion';
  const seoDescription = singleCat
    ? `Explore Forever Fashion's ${singleCat} collection. Shop breathable linen, everyday comfort, and curated styles tailored for modern wardrobes.`
    : 'Browse Forever Fashion full catalog across Men, Women, Kids, Footwear, Accessories, Jewellery, Winterwear, Sportswear, and Ethnic Wear.';
  const breadcrumbItems = singleCat
    ? [
        { name: 'Home', path: '/' },
        { name: 'Collection', path: '/collection' },
        { name: singleCat, path: canonicalPath },
      ]
    : [
        { name: 'Home', path: '/' },
        { name: 'Collection', path: '/collection' },
      ];
  const collectionSchemas = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: seoTitle,
      description: seoDescription,
      url: `${origin}${canonicalPath}`,
    },
    buildBreadcrumbSchema(breadcrumbItems, origin),
  ];

  return (
    <div className='flex flex-col sm:flex-row gap-1 sm:gap-6 pt-10 border-t border-[#EDE2D4] min-h-[60vh]'>
      <Seo
        title={seoTitle}
        description={seoDescription}
        canonicalPath={canonicalPath}
        noindex={Boolean(urlQuery)}
        structuredData={collectionSchemas}
      />
      
      {/* Filter Options Sidebar */}
      <div className='w-full sm:w-44 sm:min-w-[11rem] sm:max-w-[11rem] sm:sticky sm:top-24 self-start shrink-0'>
        <p onClick={() => setShowFilter(!showFilter)} className='my-2 text-xl flex items-center cursor-pointer gap-2 font-editorial font-semibold text-[#064E45]'>
          FILTERS
          <img className={`h-3 sm:hidden ${showFilter ? 'rotate-90' : ''}`} src={assets.dropdown_icon} alt="" />
        </p>

        {/* Selected Active Category Badge Indicator */}
        {category.length > 0 && (
          <div className="mb-4 flex flex-wrap gap-1.5 items-center">
            <span className="text-xs text-[#686868] font-light">Active:</span>
            {category.map(c => (
              <span key={c} className="text-xs bg-[#064E45] text-white px-2.5 py-0.5 rounded-full flex items-center gap-1 font-medium">
                {c}
                <button
                  onClick={() => {
                    const next = category.filter(item => item !== c);
                    setCategory(next);
                    syncCategoryParam(next);
                  }}
                  className="hover:text-amber-300 ml-0.5"
                >
                  ✕
                </button>
              </span>
            ))}
            <button
              onClick={() => {
                setCategory([]);
                syncCategoryParam([]);
              }}
              className="text-[11px] text-gray-500 hover:text-black underline ml-1"
            >
              Clear All
            </button>
          </div>
        )}

        {/* Category Filter Checkboxes */}
        <div className={`border border-[#EDE2D4] rounded-2xl pl-5 pr-4 py-4 mt-2 ${showFilter ? '' : 'hidden'} sm:block bg-[#FFFDF9] shadow-2xs`}>
          <p className='mb-3 text-xs font-semibold text-[#064E45] uppercase tracking-wider'>CATEGORIES</p>
          <div className='flex flex-col gap-2.5 text-xs font-light text-gray-700 max-h-72 overflow-y-auto pr-1'>
            {ALL_CATEGORIES.map(cat => (
              <label key={cat} className='flex items-center gap-2.5 cursor-pointer hover:text-black transition-colors'>
                <input
                  className='w-3.5 h-3.5 accent-[#064E45] rounded cursor-pointer'
                  type="checkbox"
                  value={cat}
                  checked={category.includes(cat)}
                  onChange={toggleCategory}
                />
                <span className={category.includes(cat) ? 'font-medium text-gray-900' : ''}>{cat}</span>
              </label>
            ))}
          </div>
        </div>

        {/* SubCategory Type Filter */}
        <div className={`border border-[#EDE2D4] rounded-2xl pl-5 pr-4 py-4 my-5 ${showFilter ? '' : 'hidden'} sm:block bg-[#FFFDF9] shadow-2xs`}>
          <p className='mb-3 text-xs font-semibold text-[#064E45] uppercase tracking-wider'>TYPE</p>
          <div className='flex flex-col gap-2.5 text-xs font-light text-gray-700'>
            {['Topwear', 'Bottomwear', 'Winterwear'].map(sub => (
              <label key={sub} className='flex items-center gap-2.5 cursor-pointer hover:text-black transition-colors'>
                <input
                  className='w-3.5 h-3.5 accent-[#064E45] rounded cursor-pointer'
                  type="checkbox"
                  value={sub}
                  checked={subCategory.includes(sub)}
                  onChange={toggleSubCategory}
                />
                <span className={subCategory.includes(sub) ? 'font-medium text-gray-900' : ''}>{sub}</span>
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Main Product Grid Display */}
      <div className='flex-1'>
        <div className='flex justify-between text-base sm:text-2xl mb-6 items-center'>
          <Title as="h1" text1={category.length === 1 ? category[0].toUpperCase() : 'ALL'} text2={'COLLECTIONS'} />
          
          {/* Product Sort Dropdown */}
          <select
            onChange={(e) => setSortType(e.target.value)}
            className='border border-[#DFD1C0] text-[#171717] text-xs sm:text-sm px-3 py-1.5 rounded-full bg-[#FFFDF9] outline-none focus:border-[#064E45] font-medium'
          >
            <option value="relavent">Sort by: Relevant</option>
            <option value="low-high">Sort by: Price (Low to High)</option>
            <option value="high-low">Sort by: Price (High to Low)</option>
          </select>
        </div>

        {/* Product Cards Grid */}
        {filterProducts.length > 0 ? (
          <div className='grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 gap-y-4 sm:gap-4 sm:gap-y-6'>
            {filterProducts.map((item, index) => (
              <ProductItem
                key={item._id || index}
                name={item.name}
                id={item._id}
                price={item.price}
                image={item.image}
                description={item.description}
              />
            ))}
          </div>
        ) : (
          /* Empty Filter Fallback */
          <div className="py-16 text-center bg-gray-50 rounded-2xl border border-gray-200/80 px-4 my-4">
            <p className="text-base font-medium text-gray-800 mb-1">
              No products found matching "{category.join(', ')}"
            </p>
            <p className="text-xs text-gray-500 font-light mb-4">
              Try clearing your filters or selecting another category from above.
            </p>
            <button
              onClick={() => { setCategory([]); setSubCategory([]); syncCategoryParam([]); }}
              className="text-xs bg-gray-900 hover:bg-black text-white px-4 py-2 rounded-xl transition-colors font-medium"
            >
              View All Products
            </button>
          </div>
        )}
      </div>

    </div>
  );
};

export default Collection;
