import { assets } from '../assets/assets'

const OurPolicy = () => {
  return (
    <div className='bg-[#FFFDF9] border border-[#EDE2D4] rounded-2xl sm:rounded-3xl my-6 grid grid-cols-1 sm:grid-cols-3 gap-5 sm:gap-4 text-center py-7 sm:py-9 px-4 sm:px-6 text-xs sm:text-sm text-[#171717] shadow-[0_6px_22px_rgba(23,23,23,0.03)]'>
      
      <div className='flex flex-col items-center'>
        <div className='w-12 h-12 rounded-xl bg-[#FFF7ED] border border-[#EDE2D4] flex items-center justify-center mb-3'>
          <img src={assets.exchange_icon} loading="lazy" decoding="async" className='w-7' alt="" aria-hidden="true" />
        </div>
        <p className='font-semibold text-[#064E45]'>Easy Exchange Policy</p>
        <p className='text-[#686868] text-xs mt-0.5'>We offer hassle free exchange policy</p>
      </div>
      <div className='flex flex-col items-center'>
        <div className='w-12 h-12 rounded-xl bg-[#FFF7ED] border border-[#EDE2D4] flex items-center justify-center mb-3'>
          <img src={assets.quality_icon} loading="lazy" decoding="async" className='w-7' alt="" aria-hidden="true" />
        </div>
        <p className='font-semibold text-[#064E45]'>7 Days Return Policy</p>
        <p className='text-[#686868] text-xs mt-0.5'>We provide 7 days free return policy</p>
      </div>
      <div className='flex flex-col items-center'>
        <div className='w-12 h-12 rounded-xl bg-[#FFF7ED] border border-[#EDE2D4] flex items-center justify-center mb-3'>
          <img src={assets.support_img} loading="lazy" decoding="async" className='w-7' alt="" aria-hidden="true" />
        </div>
        <p className='font-semibold text-[#064E45]'>Best Customer Support</p>
        <p className='text-[#686868] text-xs mt-0.5'>We provide 24/7 customer support</p>
      </div>

    </div>
  )
}

export default OurPolicy
