import Title from '../components/Title'
import { assets } from '../assets/assets'
import NewsletterBox from '../components/NewsletterBox'
import { toast } from 'react-toastify'
import Seo from '../components/Seo'
import { buildBreadcrumbSchema, getSiteOrigin } from '../utils/seo'

const Contact = () => {
  const origin = getSiteOrigin();
  const contactSchema = [
    {
      '@context': 'https://schema.org',
      '@type': 'ContactPage',
      name: 'Contact Forever Fashion',
      url: `${origin}/contact`,
      description: 'Reach Forever Fashion customer support or visit our Nagpur studio.',
    },
    buildBreadcrumbSchema(
      [
        { name: 'Home', path: '/' },
        { name: 'Contact Us', path: '/contact' },
      ],
      origin
    ),
  ];

  return (
    <div>
      <Seo
        title="Contact Us — Store Location, Support & Careers | Forever Fashion"
        description="Get in touch with Forever Fashion in Nagpur, India. Call +91 712-224-5555 or email contact@forever.com for order help, styling inquiries, and careers."
        canonicalPath="/contact"
        structuredData={contactSchema}
      />
      
      <div className='text-center text-2xl pt-10 border-t border-[#EDE2D4]'>
          <Title as="h1" text1={'CONTACT'} text2={'US'} />
      </div>

      <div className='my-10 flex flex-col justify-center md:flex-row gap-10 mb-28'>
        <img
          className='w-full md:max-w-[480px] rounded-2xl'
          src={assets.contact_img}
          loading="lazy"
          decoding="async"
          alt="Forever Fashion customer support desk and studio workspace"
        />
        <div className='flex flex-col justify-center items-start gap-6'>
          <p className='font-editorial font-semibold text-2xl text-[#064E45]'>Our Store</p>
          <p className='text-[#686868]'>IT Park, South Ambazari Road <br /> Pratap Nagar, Nagpur, Maharashtra, India</p>
          <p className='text-[#686868]'>Tel: <span className='text-[#FF6845] font-medium'>+91 712-224-5555</span> <br /> Email: <span className='text-[#064E45] font-medium'>contact@forever.com</span></p>
          <p className='font-editorial font-semibold text-2xl text-[#064E45]'>Careers at Forever</p>
          <p className='text-[#686868]'>Learn more about our teams and job openings.</p>
          <button onClick={() => toast.info('Job openings coming soon!')} className='bg-[#064E45] text-white rounded-full px-8 py-3.5 text-sm font-semibold hover:bg-[#043B34] shadow-sm transition-all duration-300 cursor-pointer'>Explore Jobs</button>
        </div>
      </div>

      <NewsletterBox/>
    </div>
  )
}

export default Contact
