import { lazy, Suspense, useEffect } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import Home from './pages/Home';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import SearchBar from './components/SearchBar';
import CursorGlow from './components/CursorGlow';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

// Lazy-load secondary routes & heavy widgets to cut initial JS payload for Core Web Vitals
const Collection = lazy(() => import('./pages/Collection'));
const About = lazy(() => import('./pages/About'));
const Discover = lazy(() => import('./pages/Discover'));
const Contact = lazy(() => import('./pages/Contact'));
const Product = lazy(() => import('./pages/Product'));
const Cart = lazy(() => import('./pages/Cart'));
const Login = lazy(() => import('./pages/Login'));
const PlaceOrder = lazy(() => import('./pages/PlaceOrder'));
const Orders = lazy(() => import('./pages/Orders'));
const Profile = lazy(() => import('./pages/Profile.jsx'));
const Wishlist = lazy(() => import('./pages/Wishlist.jsx'));
const Membership = lazy(() => import('./pages/Membership.jsx'));
const Verify = lazy(() => import('./pages/Verify'));
const SellerRegisterRedirect = lazy(() => import('./pages/SellerRegisterRedirect'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy'));
const NotFound = lazy(() => import('./pages/NotFound'));
const CompareTray = lazy(() => import('./components/CompareTray'));
const AIFashionAssistant = lazy(() => import('./components/AIFashionAssistant'));

const RouteFallback = () => (
  <div className="min-h-[55vh] flex items-center justify-center py-16">
    <div className="w-8 h-8 rounded-full border-2 border-[#064E45] border-t-transparent animate-spin" aria-label="Loading page" />
  </div>
);

const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

const App = () => {
  const { pathname } = useLocation();
  const isPremiumMode = pathname === '/membership';

  return (
    <div className={`px-2 sm:px-[5vw] md:px-[7vw] lg:px-[9vw] w-full max-w-full overflow-x-clip min-h-screen flex flex-col justify-between relative transition-colors duration-700 ease-in-out ${isPremiumMode ? 'bg-zinc-950 text-white' : 'bg-[#FFF7ED] text-[#171717]'}`}>
      <ScrollToTop />
      <CursorGlow active={isPremiumMode} />
      <div>
        <ToastContainer />
        <Navbar />
        <SearchBar />
        <main>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/collection" element={<Collection />} />
              <Route path="/about" element={<About />} />
              <Route path="/discover" element={<Discover />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/membership" element={<Membership />} />
              <Route path="/product/:productId" element={<Product />} />
              <Route path="/cart" element={<Cart />} />
              <Route path="/wishlist" element={<Wishlist />} />
              <Route path="/login" element={<Login />} />
              <Route path="/place-order" element={<PlaceOrder />} />
              <Route path="/orders" element={<Orders />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/verify" element={<Verify />} />
              <Route path="/seller/register" element={<SellerRegisterRedirect />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password/:token" element={<ResetPassword />} />
              <Route path="/privacy-policy" element={<PrivacyPolicy />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </main>
      </div>
      <Suspense fallback={null}>
        <CompareTray />
        <AIFashionAssistant />
      </Suspense>
      <Footer />
    </div>
  );
};

export default App;
