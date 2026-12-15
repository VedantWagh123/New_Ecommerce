import { useEffect } from 'react';
import Seo from '../components/Seo';

const SellerRegisterRedirect = () => {
  const sellerUrl = import.meta.env.VITE_SELLER_URL || 'http://localhost:5175';

  useEffect(() => {
    window.location.href = sellerUrl;
  }, [sellerUrl]);

  return (
    <div className="flex flex-col items-center justify-center h-[60vh] text-center p-6 space-y-4">
      <Seo title="Seller Hub Redirect | Forever Fashion" description="Redirecting to Seller Hub." noindex />
      <div className="w-12 h-12 border-4 border-black border-t-transparent rounded-full animate-spin"></div>
      <h1 className="text-lg font-bold text-gray-800">Redirecting to Seller Hub...</h1>
      <p className="text-xs text-gray-500">Please wait while we transfer you to the Seller Partner Portal.</p>
    </div>
  );
};

export default SellerRegisterRedirect;
