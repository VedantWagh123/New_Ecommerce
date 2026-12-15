import { Link } from 'react-router-dom';
import Seo from '../components/Seo';

const NotFound = () => {
  return (
    <div className="min-h-[65vh] flex flex-col items-center justify-center text-center px-4 py-16 border-t border-[#EDE2D4]">
      <Seo
        title="Page Not Found | Forever Fashion"
        description="The page you are looking for could not be found on Forever Fashion."
        noindex
      />
      <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#FFFDF9] border border-[#EDE2D4] text-[11px] font-bold uppercase tracking-[0.22em] text-[#FF6845] mb-4">
        404 Error
      </span>
      <h1 className="font-editorial text-3xl sm:text-5xl font-semibold text-[#171717] mb-3">
        Page Not Found
      </h1>
      <p className="text-sm sm:text-base text-[#686868] max-w-md mb-8">
        The style or page you&apos;re looking for may have moved or is no longer available. Explore our latest collections instead.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3.5">
        <Link
          to="/"
          className="px-6 py-3 rounded-full bg-[#064E45] hover:bg-[#043B34] text-white text-xs sm:text-sm font-semibold transition-colors"
        >
          Back to Home
        </Link>
        <Link
          to="/collection"
          className="px-6 py-3 rounded-full bg-[#FFFDF9] border border-[#D8CEC0] hover:border-[#064E45] text-[#171717] text-xs sm:text-sm font-semibold transition-colors"
        >
          Browse Collection
        </Link>
      </div>
    </div>
  );
};

export default NotFound;
