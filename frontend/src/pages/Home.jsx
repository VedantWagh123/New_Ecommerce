import Hero from '../components/Hero';
import BrandStory from '../components/BrandStory';
import CategorySection from '../components/CategorySection';
import FeaturedProducts from '../components/FeaturedProducts';
import LatestCollection from '../components/LatestCollection';
import TrendingProducts from '../components/TrendingProducts';
import EditorialSection from '../components/EditorialSection';
import BestSeller from '../components/BestSeller';
import OurPolicy from '../components/OurPolicy';
import NewsletterBox from '../components/NewsletterBox';
import FlashSaleSection from '../components/FlashSaleSection';
import Seo from '../components/Seo';
import { buildOrganizationSchema, buildWebSiteSchema, getSiteOrigin } from '../utils/seo';

const Home = () => {
  const origin = getSiteOrigin();

  return (
    <div>
      <Seo
        title="Forever Fashion — Airy Luxury, Modern Style & Everyday Comfort"
        description="Shop Forever Fashion for breathable linen, curated men's & women's outfits, footwear, accessories, and everyday essentials crafted with thoughtful craftsmanship."
        canonicalPath="/"
        keywords="Forever Fashion, online fashion store, linen shirts, men clothing, women fashion, footwear, accessories, ethnic wear"
        structuredData={[buildOrganizationSchema(origin), buildWebSiteSchema(origin)]}
      />
      <Hero />
      <FlashSaleSection />
      <BrandStory />
      <CategorySection />
      <FeaturedProducts />
      <LatestCollection />
      <TrendingProducts />
      <EditorialSection />
      <BestSeller />
      <OurPolicy />
      <NewsletterBox />
    </div>
  );
};

export default Home;
