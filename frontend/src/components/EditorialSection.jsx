import { Link } from 'react-router-dom';

const EditorialSection = () => {
  return (
    <section className="bg-[#FFFDF9] rounded-2xl sm:rounded-3xl my-6 sm:my-8 py-8 sm:py-12 px-4 sm:px-8 border border-[#EDE2D4] overflow-hidden shadow-[0_6px_24px_rgba(23,23,23,0.03)]">
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center">
        
        {/* Left Side: Editorial Image Card */}
        <div className="relative group overflow-hidden rounded-2xl shadow-[0_10px_30px_rgba(6,78,69,0.08)] bg-[#FFF7ED] border border-[#EDE2D4] max-w-[340px] sm:max-w-[380px] w-full mx-auto">
          <div className="aspect-[4/4] w-full overflow-hidden">
            <img 
              src="https://images.unsplash.com/photo-1490481651871-ab68de25d43d?q=80&w=900&auto=format&fit=crop" 
              alt="Designed Around You Editorial" 
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover object-top transition-transform duration-[1500ms] ease-out group-hover:scale-105"
            />
          </div>
          {/* Subtle Light Gradient Overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/15 via-transparent to-transparent pointer-events-none" />
        </div>

        {/* Right Side: Editorial Text & CTA */}
        <div className="flex flex-col space-y-4 sm:space-y-5 max-w-xl">
          <div className="space-y-2.5">
            <div className="flex items-center gap-3">
              <span className="w-6 h-[1.5px] bg-[#FF6845]"></span>
              <p className="text-[#064E45] text-[11px] sm:text-xs tracking-[0.3em] uppercase font-semibold">
                Curated Luxury
              </p>
            </div>
            
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-editorial text-[#171717] leading-tight">
              Designed Around <span className="italic text-[#FF6845]">Everyday Living</span>
            </h2>
          </div>

          <p className="text-[#686868] text-sm sm:text-base leading-relaxed font-light">
            Every garment in our catalog is thoughtfully engineered for versatile comfort 
            and modern aesthetic perfection—breathable fabrics and quiet sophistication crafted for daily elegance.
          </p>

          {/* Feature Badges */}
          <div className="grid grid-cols-2 gap-3 sm:gap-5 border-t border-b border-[#EDE2D4] py-3.5 text-xs text-[#171717] font-medium">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-full bg-[#FFF7ED] border border-[#EDE2D4] text-[#FF6845] font-bold flex items-center justify-center shrink-0">
                ✓
              </div>
              <span>100% Organic Fabrics</span>
            </div>
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-full bg-[#FFF7ED] border border-[#EDE2D4] text-[#FF6845] font-bold flex items-center justify-center shrink-0">
                ✓
              </div>
              <span>Ergonomic Tailoring</span>
            </div>
          </div>

          <div className="pt-1">
            <Link 
              to="/collection"
              className="group inline-flex items-center gap-2.5 text-xs font-semibold tracking-[0.22em] uppercase text-[#064E45] border-b-2 border-[#064E45] pb-1.5 hover:text-[#FF6845] hover:border-[#FF6845] transition-all duration-300"
            >
              <span>Explore Collection</span>
              <svg 
                className="w-4 h-4 transform group-hover:translate-x-1.5 transition-transform duration-300" 
                fill="none" 
                stroke="currentColor" 
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </Link>
          </div>
        </div>

      </div>
    </section>
  );
};

export default EditorialSection;
