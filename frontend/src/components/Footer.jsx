import { Link, useLocation } from 'react-router-dom'
import { assets } from '../assets/assets'

const Footer = () => {
  const { pathname } = useLocation();
  const isPremium = pathname === '/membership';
  const configuredSellerUrl = import.meta.env.VITE_SELLER_URL;
  const hasExternalSellerUrl =
    configuredSellerUrl &&
    (!configuredSellerUrl.includes('localhost') || import.meta.env.DEV);

  return (
    <footer className={`transition-colors duration-700 ease-in-out ${isPremium ? 'text-zinc-300' : 'text-[#171717] border-t border-[#EDE2D4] mt-16 pt-2'}`}>
      <div className='flex flex-col sm:grid grid-cols-[3fr_1fr_1fr] gap-14 my-10 mt-14 text-sm'>

        <div>
            <div className='flex items-center gap-2.5 mb-5'>
                {isPremium ? (
                  <img src={assets.logo} loading="lazy" decoding="async" className='w-28 sm:w-32 object-contain brightness-0 invert opacity-90' alt="Forever Fashion Logo" />
                ) : (
                  <Link to="/" className="flex items-center gap-2.5 group">
                    <svg className="w-7 h-7 text-[#FF6845]" viewBox="0 0 36 36" fill="none" aria-hidden="true">
                      <path d="M7 29C7 17.5 14.5 9 29 7C27.5 21 19 27.5 8.5 27.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
                      <path d="M6.5 29.5C12.5 23 19.5 16.5 27.5 9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                      <path d="M12.5 22.5C12.2 18.5 14 15.2 17.5 13.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                    </svg>
                    <div className="flex flex-col leading-none">
                      <span className="font-editorial text-[20px] font-semibold tracking-[0.06em] text-[#171717]">FOREVER</span>
                      <span className="text-[9px] tracking-[0.34em] font-medium uppercase mt-0.5 text-[#5C564F]">FASHION</span>
                    </div>
                  </Link>
                )}
            </div>
            <p className={`w-full md:w-2/3 leading-relaxed transition-colors duration-700 ${isPremium ? 'text-zinc-400' : 'text-[#686868]'}`}>
            Forever Fashion is a modern lifestyle destination dedicated to airy luxury, timeless designs, and everyday comfort — crafted for your unique vibe.
            </p>
        </div>

        <div>
            <p className={`text-lg font-semibold mb-5 ${isPremium ? 'text-white' : 'text-[#064E45]'}`}>COMPANY</p>
            <ul className={`flex flex-col gap-2.5 transition-colors duration-700 ${isPremium ? 'text-zinc-400' : 'text-[#686868]'}`}>
                <li><Link to='/' className={`hover:underline transition-colors ${isPremium ? 'hover:text-yellow-400' : 'hover:text-[#064E45]'}`}>Home</Link></li>
                <li><Link to='/collection' className={`hover:underline transition-colors ${isPremium ? 'hover:text-yellow-400' : 'hover:text-[#064E45]'}`}>Collection</Link></li>
                <li><Link to='/about' className={`hover:underline transition-colors ${isPremium ? 'hover:text-yellow-400' : 'hover:text-[#064E45]'}`}>About us</Link></li>
                <li><Link to='/contact' className={`hover:underline transition-colors ${isPremium ? 'hover:text-yellow-400' : 'hover:text-[#064E45]'}`}>Contact us</Link></li>
                <li><Link to='/membership' className={`hover:underline transition-colors ${isPremium ? 'hover:text-yellow-400' : 'hover:text-[#064E45]'}`}>VIP Membership</Link></li>
                <li><Link to='/privacy-policy' className={`hover:underline transition-colors ${isPremium ? 'hover:text-yellow-400' : 'hover:text-[#064E45]'}`}>Privacy policy</Link></li>
            </ul>
        </div>

        <div>
            <p className={`text-lg font-semibold mb-5 ${isPremium ? 'text-white' : 'text-[#064E45]'}`}>GET IN TOUCH</p>
            <ul className={`flex flex-col gap-2.5 transition-colors duration-700 ${isPremium ? 'text-zinc-400' : 'text-[#686868]'}`}>
                <li>
                    {hasExternalSellerUrl ? (
                      <a href={configuredSellerUrl} target="_blank" rel="noopener noreferrer" className={`font-semibold hover:underline flex items-center gap-1.5 ${isPremium ? 'text-zinc-300' : 'text-[#171717] hover:text-[#064E45]'}`}>
                          <span>Sell on Forever</span>
                          <span className="text-[10px] bg-[#064E45] text-white px-2 py-0.5 rounded-full font-bold uppercase">Seller Hub</span>
                      </a>
                    ) : (
                      <Link to="/contact" className={`font-semibold hover:underline flex items-center gap-1.5 ${isPremium ? 'text-zinc-300' : 'text-[#171717] hover:text-[#064E45]'}`}>
                          <span>Sell on Forever</span>
                          <span className="text-[10px] bg-[#064E45] text-white px-2 py-0.5 rounded-full font-bold uppercase">Seller Hub</span>
                      </Link>
                    )}
                </li>
                <li>
                    <a href="tel:+12124567890" className={`hover:underline transition-colors flex items-center gap-2 ${isPremium ? 'hover:text-yellow-400' : 'hover:text-[#FF6845]'}`}>
                        📞 +1-212-456-7890
                    </a>
                </li>
                <li>
                    <a href="mailto:contact@forever.com" className={`hover:underline transition-colors flex items-center gap-2 ${isPremium ? 'hover:text-yellow-400' : 'hover:text-[#FF6845]'}`}>
                        ✉️ contact@forever.com
                    </a>
                </li>
            </ul>
        </div>

      </div>

        <div className={`border-t transition-colors duration-700 ${isPremium ? 'border-zinc-800' : 'border-[#EDE2D4]'}`}>
            <div className={`py-6 flex flex-col md:flex-row items-center justify-between text-sm transition-colors duration-700 ${isPremium ? 'text-zinc-500' : 'text-[#686868]'}`}>
                <p>
                    © {new Date().getFullYear()} Forever Fashion. All rights reserved.
                </p>
                <div className='flex gap-4 mt-3 md:mt-0'>
                    <Link to="/privacy-policy#terms" className={`transition-colors ${isPremium ? 'hover:text-yellow-400' : 'hover:text-[#064E45]'}`}>Terms of Service</Link>
                    <Link to="/privacy-policy" className={`transition-colors ${isPremium ? 'hover:text-yellow-400' : 'hover:text-[#064E45]'}`}>Privacy Policy</Link>
                    <Link to="/privacy-policy#cookies" className={`transition-colors ${isPremium ? 'hover:text-yellow-400' : 'hover:text-[#064E45]'}`}>Cookies</Link>
                </div>
            </div>
        </div>

    </footer>
  )
}

export default Footer
