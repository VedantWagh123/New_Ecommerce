import { useContext, useState, useRef, useEffect } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Search, Heart, User, ShoppingBag, ChevronDown, Menu, X, Play, Camera } from 'lucide-react';
import { ShopContext } from '../context/ShopContext';
import VisualSearchModal from './VisualSearchModal';
import NotificationBell from './NotificationBell';

const COLLECTION_CATEGORIES = [
  { label: 'All Collections', category: null },
  { label: 'Men', category: 'Men' },
  { label: 'Women', category: 'Women' },
  { label: 'Kids', category: 'Kids' },
  { label: 'Essentials', category: 'Fashion Essentials' },
  { label: 'Footwear', category: 'Footwear' },
  { label: 'Accessories', category: 'Accessories' },
  { label: 'Winterwear', category: 'Winterwear' },
  { label: 'Ethnic Wear', category: 'Ethnic Wear' },
  { label: 'Sportswear', category: 'Sportswear' },
];

const Navbar = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isCollectionOpen, setIsCollectionOpen] = useState(false);
  const [showVisualSearch, setShowVisualSearch] = useState(false);

  const profileRef = useRef(null);
  const collectionRef = useRef(null);
  const profileTimeoutRef = useRef(null);
  const collectionTimeoutRef = useRef(null);

  const { pathname, state, search } = useLocation();
  const isPremium = pathname === '/membership';
  const queryCategory = pathname === '/collection' ? new URLSearchParams(search).get('category') : null;
  const activeCollectionCategory =
    pathname === '/collection' ? (queryCategory || state?.category || null) : null;

  const {
    setShowSearch,
    getCartCount,
    navigate,
    token,
    setToken,
    setCartItems,
    wishlist,
    sellerStatus,
    vipStatus,
    setCouponData,
  } = useContext(ShopContext);

  const logout = () => {
    setIsProfileOpen(false);
    navigate('/login');
    localStorage.removeItem('token');
    setToken('');
    setCartItems({});
    setCouponData({ code: '', discount: 0 });
  };

  // Profile dropdown hover handlers with 150ms grace period
  const handleProfileMouseEnter = () => {
    if (profileTimeoutRef.current) clearTimeout(profileTimeoutRef.current);
    if (token) setIsProfileOpen(true);
  };

  const handleProfileMouseLeave = () => {
    profileTimeoutRef.current = setTimeout(() => {
      setIsProfileOpen(false);
    }, 150);
  };

  const handleProfileClick = (e) => {
    e.stopPropagation();
    if (!token) {
      navigate('/login');
    } else {
      setIsProfileOpen((prev) => !prev);
    }
  };

  // Collection dropdown hover handlers
  const handleCollectionEnter = () => {
    if (collectionTimeoutRef.current) clearTimeout(collectionTimeoutRef.current);
    setIsCollectionOpen(true);
  };

  const handleCollectionLeave = () => {
    collectionTimeoutRef.current = setTimeout(() => {
      setIsCollectionOpen(false);
    }, 150);
  };

  const handleOptionClick = (path) => {
    setIsProfileOpen(false);
    if (path) navigate(path);
  };

  const handleSellerPortalClick = () => {
    setIsProfileOpen(false);
    setMobileMenuOpen(false);
    if (sellerStatus === 'approved' || sellerStatus === 'pending') {
      let sellerUrl = import.meta.env.VITE_SELLER_URL || 'http://localhost:5175';
      if (!sellerUrl.startsWith('http')) sellerUrl = 'https://' + sellerUrl;
      window.open(`${sellerUrl}/?sso_token=${token}`, '_blank');
    } else {
      navigate('/profile');
    }
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setIsProfileOpen(false);
      }
      if (collectionRef.current && !collectionRef.current.contains(e.target)) {
        setIsCollectionOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      if (profileTimeoutRef.current) clearTimeout(profileTimeoutRef.current);
      if (collectionTimeoutRef.current) clearTimeout(collectionTimeoutRef.current);
    };
  }, []);

  const navPillClass = (isActive) =>
    `px-4 lg:px-5 py-1.5 rounded-full text-sm font-medium transition-all duration-200 cursor-pointer whitespace-nowrap ${
      isActive
        ? isPremium
          ? 'bg-amber-500 text-black'
          : 'bg-[#064E45] text-white shadow-xs'
        : isPremium
          ? 'text-zinc-300 hover:text-white'
          : 'text-[#171717] hover:text-[#064E45]'
    }`;

  return (
    <header
      className={`sticky top-0 z-50 transition-colors duration-500 -mx-2 sm:-mx-[5vw] md:-mx-[7vw] lg:-mx-[9vw] px-4 sm:px-[5vw] md:px-[7vw] lg:px-[9vw] ${
        isPremium
          ? 'bg-zinc-950/95 backdrop-blur-md border-b border-white/10'
          : pathname === '/'
            ? 'bg-[#FFF7ED]/95 backdrop-blur-md'
            : 'bg-[#FFF7ED]/95 backdrop-blur-md border-b border-[#EFE3D4]/80'
      }`}
    >
      <div className="max-w-[1380px] mx-auto flex items-center justify-between py-3.5 sm:py-4">
        {/* Left: FOREVER FASHION Brand Logo */}
        <Link to="/" className="flex items-center gap-2.5 group shrink-0" aria-label="Forever Fashion Home">
          {/* Coral Leaf Emblem */}
          <svg
            className="w-7 h-7 sm:w-8 sm:h-8 text-[#FF6845] transition-transform duration-300 group-hover:scale-105"
            viewBox="0 0 36 36"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M7 29C7 17.5 14.5 9 29 7C27.5 21 19 27.5 8.5 27.5"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M6.5 29.5C12.5 23 19.5 16.5 27.5 9"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <path
              d="M12.5 22.5C12.2 18.5 14 15.2 17.5 13.5"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
          <div className="flex flex-col leading-none">
            <span
              className={`font-editorial text-[19px] sm:text-[22px] font-semibold tracking-[0.06em] ${
                isPremium ? 'text-white' : 'text-[#171717]'
              }`}
            >
              FOREVER
            </span>
            <span
              className={`text-[8.5px] sm:text-[9.5px] tracking-[0.34em] font-medium uppercase mt-0.5 ${
                isPremium ? 'text-zinc-400' : 'text-[#5C564F]'
              }`}
            >
              FASHION
            </span>
          </div>
        </Link>

        {/* Center Desktop Navigation */}
        <nav aria-label="Main navigation" className="hidden md:flex items-center gap-1 lg:gap-2.5">
          <NavLink to="/" className={({ isActive }) => navPillClass(isActive)}>
            Home
          </NavLink>

          {/* Collection Dropdown */}
          <div
            ref={collectionRef}
            onMouseEnter={handleCollectionEnter}
            onMouseLeave={handleCollectionLeave}
            className="relative"
          >
            <button
              type="button"
              onClick={() => setIsCollectionOpen((prev) => !prev)}
              aria-expanded={isCollectionOpen}
              aria-haspopup="true"
              className={`${navPillClass(pathname === '/collection' && !activeCollectionCategory)} inline-flex items-center gap-1`}
            >
              <span>Collection</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  isCollectionOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isCollectionOpen && (
              <div className="absolute left-0 top-full pt-2 z-50">
                <div className="w-48 py-2 px-1.5 bg-white text-[#171717] rounded-2xl shadow-[0_12px_32px_rgba(6,78,69,0.12)] border border-[#EFE4D6]">
                  {COLLECTION_CATEGORIES.map((item) => {
                    const isItemActive =
                      pathname === '/collection' &&
                      ((!item.category && !activeCollectionCategory) ||
                        activeCollectionCategory === item.category);
                    const targetHref = item.category
                      ? `/collection?category=${encodeURIComponent(item.category)}`
                      : '/collection';
                    return (
                      <Link
                        key={item.label}
                        to={targetHref}
                        onClick={() => setIsCollectionOpen(false)}
                        className={`block w-full text-left px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                          isItemActive
                            ? 'bg-[#064E45] text-white'
                            : 'text-[#171717] hover:bg-[#FFF7ED] hover:text-[#064E45]'
                        }`}
                      >
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <Link
            to="/collection?category=Men"
            className={navPillClass(activeCollectionCategory === 'Men')}
          >
            Men
          </Link>

          <Link
            to="/collection?category=Women"
            className={navPillClass(activeCollectionCategory === 'Women')}
          >
            Women
          </Link>

          <NavLink
            to="/discover"
            className={({ isActive }) => `${navPillClass(isActive)} inline-flex items-center gap-1.5`}
          >
            <span>Studio</span>
            <span
              className="w-4 h-4 rounded-full bg-[#FF6845] text-white inline-flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <Play className="w-2.5 h-2.5 fill-current ml-0.5" />
            </span>
          </NavLink>

          <NavLink to="/about" className={({ isActive }) => navPillClass(isActive)}>
            About
          </NavLink>
        </nav>

        {/* Right Utility Icons */}
        <div className="flex items-center gap-3.5 sm:gap-5">
          {/* Search Icon */}
          <button
            type="button"
            onClick={() => {
              setShowSearch(true);
              navigate('/collection');
            }}
            aria-label="Search products"
            title="Search"
            className={`p-1.5 rounded-full transition-colors cursor-pointer ${
              isPremium
                ? 'text-zinc-300 hover:text-white hover:bg-zinc-800'
                : 'text-[#171717] hover:text-[#064E45] hover:bg-[#064E45]/5'
            }`}
          >
            <Search className="w-[19px] h-[19px]" strokeWidth={1.75} />
          </button>

          {/* Wishlist Icon */}
          <Link
            to="/wishlist"
            aria-label="Wishlist"
            title="My Wishlist"
            className={`relative p-1.5 rounded-full transition-colors ${
              isPremium
                ? 'text-zinc-300 hover:text-rose-400'
                : 'text-[#171717] hover:text-[#FF6845] hover:bg-[#FF6845]/5'
            }`}
          >
            <Heart className="w-[19px] h-[19px]" strokeWidth={1.75} />
            {wishlist?.length > 0 && (
              <span className="absolute -right-0.5 -top-0.5 min-w-[16px] h-4 px-1 flex items-center justify-center bg-[#FF6845] text-white rounded-full text-[9px] font-bold">
                {wishlist.length}
              </span>
            )}
          </Link>

          {/* Account / Profile Icon + Dropdown */}
          <div
            ref={profileRef}
            onMouseEnter={handleProfileMouseEnter}
            onMouseLeave={handleProfileMouseLeave}
            className="relative hidden sm:block"
          >
            <button
              type="button"
              onClick={handleProfileClick}
              aria-label={token ? 'Account menu' : 'Sign in'}
              title={token ? 'Account' : 'Login'}
              className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                isPremium
                  ? 'text-zinc-300 hover:text-white hover:bg-zinc-800'
                  : 'text-[#171717] hover:text-[#064E45] hover:bg-[#064E45]/5'
              }`}
            >
              <User className="w-[19px] h-[19px]" strokeWidth={1.75} />
            </button>

            {token && (
              <div
                className={`absolute right-0 top-full pt-2 z-50 transition-all duration-200 ease-out transform origin-top-right ${
                  isProfileOpen
                    ? 'opacity-100 scale-100 pointer-events-auto block'
                    : 'opacity-0 scale-95 pointer-events-none hidden'
                }`}
              >
                <div className="flex flex-col gap-1 w-48 py-2.5 px-2 bg-white text-[#171717] rounded-2xl shadow-[0_12px_32px_rgba(0,0,0,0.12)] border border-[#EFE4D6]">
                  <button
                    type="button"
                    onClick={() => handleOptionClick('/profile')}
                    className="text-left cursor-pointer hover:bg-[#FFF7ED] hover:text-[#064E45] px-3.5 py-2 rounded-xl transition-colors text-xs font-semibold"
                  >
                    My Profile
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOptionClick('/orders')}
                    className="text-left cursor-pointer hover:bg-[#FFF7ED] hover:text-[#064E45] px-3.5 py-2 rounded-xl transition-colors text-xs font-semibold"
                  >
                    Orders
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOptionClick('/wishlist')}
                    className="text-left cursor-pointer hover:bg-[#FFF7ED] hover:text-[#064E45] px-3.5 py-2 rounded-xl transition-colors text-xs font-semibold"
                  >
                    Wishlist ({wishlist?.length || 0})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOptionClick('/membership')}
                    className="text-left cursor-pointer hover:bg-[#FFF7ED] hover:text-[#064E45] px-3.5 py-2 rounded-xl transition-colors text-xs font-semibold"
                  >
                    {vipStatus === 'active'
                      ? '👑 VIP Member'
                      : vipStatus === 'pending'
                        ? '⏳ VIP Pending'
                        : '👑 Premium Membership'}
                  </button>
                  <button
                    type="button"
                    onClick={handleSellerPortalClick}
                    className="text-left cursor-pointer hover:bg-[#FFF7ED] hover:text-[#064E45] px-3.5 py-2 rounded-xl transition-colors flex items-center gap-2 text-xs font-semibold border-t border-gray-100 pt-2"
                  >
                    {sellerStatus === 'approved' ? (
                      <><span>🏪</span><span>Seller Dashboard</span></>
                    ) : sellerStatus === 'pending' ? (
                      <><span>⏳</span><span>Application Pending</span></>
                    ) : sellerStatus === 'rejected' ? (
                      <><span>❌</span><span>Apply Again (Seller)</span></>
                    ) : (
                      <><span>🛍️</span><span>Become a Seller</span></>
                    )}
                  </button>
                  <hr className="my-1 border-gray-100" />
                  <button
                    type="button"
                    onClick={logout}
                    className="text-left cursor-pointer hover:bg-red-50 hover:text-red-600 px-3.5 py-2 rounded-xl transition-colors text-xs font-semibold"
                  >
                    Logout
                  </button>
                </div>
              </div>
            )}
          </div>

          <NotificationBell />

          {/* Shopping Bag / Cart Icon with Coral Count Badge */}
          <Link
            to="/cart"
            aria-label="Shopping Bag"
            title="Shopping Bag"
            className={`relative p-1.5 rounded-full transition-colors ${
              isPremium
                ? 'text-zinc-300 hover:text-white'
                : 'text-[#171717] hover:text-[#064E45] hover:bg-[#064E45]/5'
            }`}
          >
            <ShoppingBag className="w-[19px] h-[19px]" strokeWidth={1.75} />
            <span
              className={`absolute -right-0.5 -top-0.5 min-w-[17px] h-[17px] px-1 flex items-center justify-center rounded-full text-[9.5px] font-bold leading-none ${
                isPremium ? 'bg-amber-500 text-black' : 'bg-[#FF6845] text-white'
              }`}
            >
              {getCartCount()}
            </span>
          </Link>

          {/* Mobile Hamburger Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open menu"
            className={`p-1.5 rounded-full md:hidden cursor-pointer ${
              isPremium ? 'text-white' : 'text-[#171717]'
            }`}
          >
            <Menu className="w-5 h-5" strokeWidth={1.9} />
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      <div
        aria-hidden={!mobileMenuOpen}
        className={`fixed inset-0 z-[100] bg-[#FFF7ED] transition-all duration-300 md:hidden overflow-y-auto overflow-x-hidden overscroll-x-none ${
          mobileMenuOpen ? 'translate-x-0 visible opacity-100' : 'translate-x-full invisible opacity-0 pointer-events-none'
        }`}
      >
        <div className="flex flex-col min-h-full text-[#171717]">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#EFE3D4]">
            <span className="font-editorial text-xl font-semibold tracking-wider text-[#064E45]">
              FOREVER FASHION
            </span>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close menu"
              className="p-2 rounded-full hover:bg-[#064E45]/10"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex flex-col p-4 gap-1 text-sm font-medium">
            <NavLink
              onClick={() => setMobileMenuOpen(false)}
              to="/"
              className={({ isActive }) =>
                `px-4 py-3 rounded-xl ${isActive ? 'bg-[#064E45] text-white' : 'hover:bg-white'}`
              }
            >
              Home
            </NavLink>
            <Link
              to="/collection"
              onClick={() => setMobileMenuOpen(false)}
              className="text-left px-4 py-3 rounded-xl hover:bg-white"
            >
              All Collections
            </Link>
            <Link
              to="/collection?category=Men"
              onClick={() => setMobileMenuOpen(false)}
              className="text-left px-4 py-3 rounded-xl hover:bg-white"
            >
              Men
            </Link>
            <Link
              to="/collection?category=Women"
              onClick={() => setMobileMenuOpen(false)}
              className="text-left px-4 py-3 rounded-xl hover:bg-white"
            >
              Women
            </Link>
            <NavLink
              onClick={() => setMobileMenuOpen(false)}
              to="/discover"
              className="px-4 py-3 rounded-xl hover:bg-white flex items-center gap-2 text-[#FF6845] font-semibold"
            >
              <Play className="w-4 h-4 fill-current" /> Studio Lookbook
            </NavLink>
            <NavLink
              onClick={() => setMobileMenuOpen(false)}
              to="/about"
              className="px-4 py-3 rounded-xl hover:bg-white"
            >
              About
            </NavLink>
            <NavLink
              onClick={() => setMobileMenuOpen(false)}
              to="/contact"
              className="px-4 py-3 rounded-xl hover:bg-white"
            >
              Contact
            </NavLink>
            <NavLink
              onClick={() => setMobileMenuOpen(false)}
              to="/membership"
              className="px-4 py-3 rounded-xl hover:bg-white text-amber-700 font-semibold"
            >
              👑 Premium Membership
            </NavLink>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setShowVisualSearch(true);
              }}
              className="text-left px-4 py-3 rounded-xl hover:bg-white flex items-center gap-2"
            >
              <Camera className="w-4 h-4 text-[#FF6845]" /> Visual Image Search
            </button>
          </div>

          <div className="mt-auto border-t border-[#EFE3D4] p-4 flex flex-col gap-1 text-sm">
            {token ? (
              <>
                <NavLink
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-4 py-2.5 rounded-xl font-semibold hover:bg-white"
                  to="/profile"
                >
                  My Profile
                </NavLink>
                <NavLink
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-4 py-2.5 rounded-xl font-semibold hover:bg-white"
                  to="/orders"
                >
                  My Orders
                </NavLink>
                <NavLink
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-4 py-2.5 rounded-xl font-semibold hover:bg-white"
                  to="/wishlist"
                >
                  Wishlist ({wishlist?.length || 0})
                </NavLink>
                <button
                  type="button"
                  onClick={handleSellerPortalClick}
                  className="text-left px-4 py-2.5 rounded-xl font-semibold hover:bg-white"
                >
                  {sellerStatus === 'approved'
                    ? '🏪 Seller Dashboard'
                    : sellerStatus === 'pending'
                      ? '⏳ Application Pending'
                      : sellerStatus === 'rejected'
                        ? '❌ Apply Again (Seller)'
                        : '🛍️ Become a Seller'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    logout();
                  }}
                  className="text-left px-4 py-2.5 rounded-xl font-semibold text-rose-600 hover:bg-rose-50"
                >
                  Logout
                </button>
              </>
            ) : (
              <NavLink
                onClick={() => setMobileMenuOpen(false)}
                className="px-4 py-3 rounded-xl bg-[#064E45] text-white text-center font-semibold"
                to="/login"
              >
                Login / Register
              </NavLink>
            )}
          </div>
        </div>
      </div>

      {/* Visual Search Modal */}
      <VisualSearchModal isOpen={showVisualSearch} onClose={() => setShowVisualSearch(false)} />
    </header>
  );
};

export default Navbar;
