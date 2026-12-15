const DEFAULT_SITE_ORIGIN = 'https://foreverfashion.com';
const DEFAULT_SOCIAL_IMAGE = '/apple-touch-icon.png';

export const getSiteOrigin = () => {
  const configured = import.meta.env.VITE_SITE_URL;
  if (configured && typeof configured === 'string') {
    return configured.trim().replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return DEFAULT_SITE_ORIGIN;
};

export const toAbsoluteUrl = (pathOrUrl, origin = getSiteOrigin()) => {
  if (!pathOrUrl) return `${origin}${DEFAULT_SOCIAL_IMAGE}`;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const normalized = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${origin}${normalized}`;
};

export const truncateMeta = (text = '', maxLength = 158) => {
  const clean = String(text).replace(/\s+/g, ' ').trim();
  if (!clean || clean.length <= maxLength) return clean;
  const sliced = clean.slice(0, maxLength - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced}…`;
};

/**
 * Safely optimize external Cloudinary & Unsplash URLs for responsive web delivery (WebP/AVIF + width limit).
 * Leaves local assets and already-transformed URLs untouched.
 */
export const optimizeImageUrl = (url, width = 800) => {
  if (!url || typeof url !== 'string') return url;

  if (url.includes('res.cloudinary.com') && url.includes('/image/upload/')) {
    const [prefix, suffix] = url.split('/image/upload/');
    if (suffix && !suffix.startsWith('f_') && !suffix.startsWith('q_') && !suffix.startsWith('w_')) {
      return `${prefix}/image/upload/f_auto,q_auto,w_${width},c_limit/${suffix}`;
    }
    return url;
  }

  if (url.includes('images.unsplash.com/')) {
    try {
      const parsed = new URL(url);
      parsed.searchParams.set('auto', 'format');
      parsed.searchParams.set('fit', 'crop');
      if (!parsed.searchParams.has('q')) {
        parsed.searchParams.set('q', '80');
      }
      const existingW = Number(parsed.searchParams.get('w'));
      if (!existingW || existingW > width) {
        parsed.searchParams.set('w', String(width));
      }
      return parsed.toString();
    } catch {
      return url;
    }
  }

  return url;
};

export const buildOrganizationSchema = (origin = getSiteOrigin()) => ({
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'Forever Fashion',
  url: `${origin}/`,
  logo: `${origin}/apple-touch-icon.png`,
  description:
    'Forever Fashion is a modern lifestyle destination dedicated to airy luxury, timeless designs, organic fabrics, and everyday comfort.',
  email: 'contact@forever.com',
  telephone: '+91-712-224-5555',
  address: {
    '@type': 'PostalAddress',
    streetAddress: 'IT Park, South Ambazari Road, Pratap Nagar',
    addressLocality: 'Nagpur',
    addressRegion: 'Maharashtra',
    addressCountry: 'IN',
  },
  contactPoint: {
    '@type': 'ContactPoint',
    telephone: '+91-712-224-5555',
    contactType: 'customer service',
    email: 'contact@forever.com',
  },
});

export const buildWebSiteSchema = (origin = getSiteOrigin()) => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'Forever Fashion',
  url: `${origin}/`,
  potentialAction: {
    '@type': 'SearchAction',
    target: {
      '@type': 'EntryPoint',
      urlTemplate: `${origin}/collection?q={search_term_string}`,
    },
    'query-input': 'required name=search_term_string',
  },
});

export const buildBreadcrumbSchema = (items = [], origin = getSiteOrigin()) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((item, idx) => ({
    '@type': 'ListItem',
    position: idx + 1,
    name: item.name,
    item: toAbsoluteUrl(item.path, origin),
  })),
});

export const buildProductSchema = (
  product,
  { origin = getSiteOrigin(), currencyCode = 'INR', reviews = [], ratingStats = null, inStock = true } = {}
) => {
  if (!product) return null;

  const images = (Array.isArray(product.image) ? product.image : [product.image])
    .filter(Boolean)
    .map((img) => toAbsoluteUrl(optimizeImageUrl(img, 1000), origin));

  const primaryCategory = Array.isArray(product.category)
    ? product.category.filter(Boolean).join(', ')
    : product.category || 'Fashion';

  const ratingValue = Number(product.averageRating || ratingStats?.averageRating || 0);
  const reviewCount = Number(product.totalReviews || ratingStats?.totalReviews || reviews.length || 0);

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: truncateMeta(product.description || `${product.name} from Forever Fashion.`, 300),
    image: images,
    sku: product._id,
    mpn: product._id,
    category: product.subCategory ? `${primaryCategory} > ${product.subCategory}` : primaryCategory,
    brand: {
      '@type': 'Brand',
      name: product.brand || 'Forever Fashion',
    },
    offers: {
      '@type': 'Offer',
      url: `${origin}/product/${product._id}`,
      priceCurrency: currencyCode,
      price: Number(product.price || 0).toFixed(2),
      availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: {
        '@type': 'Organization',
        name: product.storeName || 'Forever Official',
      },
    },
  };

  if (product.material || product.fabric) {
    schema.material = product.material || product.fabric;
  }

  if (ratingValue > 0 && reviewCount > 0) {
    schema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(ratingValue.toFixed(1)),
      reviewCount,
      bestRating: 5,
      worstRating: 1,
    };
  }

  if (Array.isArray(reviews) && reviews.length > 0) {
    schema.review = reviews.slice(0, 5).map((rev) => ({
      '@type': 'Review',
      author: {
        '@type': 'Person',
        name: rev.userName || rev.user?.name || 'Verified Buyer',
      },
      datePublished: rev.createdAt
        ? new Date(rev.createdAt).toISOString().split('T')[0]
        : undefined,
      reviewBody: rev.comment || rev.review || '',
      reviewRating: {
        '@type': 'Rating',
        ratingValue: Number(rev.rating || 5),
        bestRating: 5,
        worstRating: 1,
      },
    }));
  }

  return schema;
};
