import React, { useState, useContext } from 'react'
import { ShopContext } from '../context/ShopContext'
import axios from 'axios'
import { toast } from 'react-toastify'

const NewsletterBox = () => {

    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [isSubscribed, setIsSubscribed] = useState(false);

    const backendUrl = import.meta.env.VITE_BACKEND_URL;
    const { token } = useContext(ShopContext);

    const onSubmitHandler = async (event) => {
        event.preventDefault();
        
        if (!token) {
            toast.error("Please login to subscribe to the newsletter offer.");
            return;
        }
        
        if (!email) return;

        setLoading(true);
        try {
            const response = await axios.post(
                `${backendUrl}/api/newsletter/subscribe`, 
                { email },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            
            if (response.data.success) {
                setIsSubscribed(true);
                toast.success(response.data.message);
                setEmail('');
            } else {
                toast.error(response.data.message);
            }
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || error.message || 'Something went wrong');
        } finally {
            setLoading(false);
        }
    }

  return (
    <div className='text-center bg-[#FFFDF9] border border-[#EDE2D4] rounded-2xl sm:rounded-3xl py-7 sm:py-9 px-4 sm:px-8 my-6 sm:my-8 shadow-[0_6px_22px_rgba(23,23,23,0.03)]'>
      <p className='text-xl sm:text-2xl font-editorial font-semibold text-[#064E45]'>Get 20% Off Your First Order</p>
      <p className='text-[#686868] mt-2 max-w-md mx-auto text-xs sm:text-sm'>
        Subscribe to get your exclusive discount code, new arrivals and special offers.
      </p>
      
      {!isSubscribed && (
        <p className='text-xs text-[#FF6845] font-semibold mt-1.5 tracking-wide uppercase'>
          *Valid for ONE order only.
        </p>
      )}
      
      {isSubscribed ? (
          <div className="mt-8 mb-4 p-6 bg-green-50 border border-green-200 rounded-xl inline-block shadow-sm">
            <h3 className="text-green-800 font-medium text-lg flex items-center justify-center gap-2">
               <span>🎉</span> You're on the list!
            </h3>
            <p className="text-green-600 mt-1 text-sm">
               Check your email for your exclusive 20% OFF discount code.
            </p>
          </div>
      ) : (
          <form onSubmit={onSubmitHandler} className='w-full sm:w-2/3 lg:w-1/2 flex flex-col sm:flex-row items-center gap-0 sm:gap-3 mx-auto mt-6 border pl-0 sm:pl-4 rounded-full overflow-hidden sm:border-[#DFD1C0] border-transparent bg-white shadow-2xs'>
            <input 
                className='w-full sm:flex-1 outline-none px-5 py-4 sm:py-0 border border-[#DFD1C0] sm:border-none rounded-full sm:rounded-none bg-white text-[#171717] placeholder:text-[#8C847A] focus:ring-2 sm:focus:ring-0 focus:ring-[#064E45]' 
                type="email" 
                placeholder='Enter your email address' 
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
            />
            <button 
                type='submit' 
                disabled={loading}
                className='bg-[#064E45] text-white text-xs px-10 py-4 font-semibold tracking-wider uppercase hover:bg-[#043B34] transition-colors mt-3 sm:mt-0 w-full sm:w-auto rounded-full sm:rounded-none disabled:bg-[#8C847A] disabled:cursor-not-allowed flex items-center justify-center'
            >
                {loading ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (
                    "GET 20% OFF"
                )}
            </button>
          </form>
      )}
    </div>
  )
}

export default NewsletterBox
