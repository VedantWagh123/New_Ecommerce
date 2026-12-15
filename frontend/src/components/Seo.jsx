/* eslint-disable react/prop-types */
import { useEffect } from 'react';
import { getSiteOrigin, toAbsoluteUrl, truncateMeta } from '../utils/seo';

const DEFAULT_TITLE = 'Forever Fashion — Airy Luxury, Modern Style & Everyday Comfort';
const DEFAULT_DESCRIPTION =
  'Shop Forever Fashion for breathable linen, curated outfits, timeless essentials, footwear, accessories, and everyday comfort crafted with thoughtful craftsmanship.';

function upsertMeta(attrName, attrValue, content) {
  let el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!content) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href) {
  let el = document.head.querySelector('link[rel="canonical"]');
  if (!href) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

const Seo = ({
  title = DEFAULT_TITLE,
  description = DEFAULT_DESCRIPTION,
  canonicalPath,
  image,
  type = 'website',
  noindex = false,
  keywords,
  structuredData,
}) => {
  const structuredJson = structuredData ? JSON.stringify(structuredData) : '';

  useEffect(() => {
    const origin = getSiteOrigin();
    const resolvedTitle = title || DEFAULT_TITLE;
    const resolvedDesc = truncateMeta(description || DEFAULT_DESCRIPTION, 160);
    const currentPath =
      canonicalPath !== undefined
        ? canonicalPath
        : typeof window !== 'undefined'
          ? window.location.pathname
          : '/';
    const canonicalUrl = toAbsoluteUrl(currentPath, origin);
    const ogImage = toAbsoluteUrl(image || '/apple-touch-icon.png', origin);
    const robotsDirective = noindex
      ? 'noindex, nofollow'
      : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

    document.title = resolvedTitle;

    upsertMeta('name', 'description', resolvedDesc);
    upsertMeta('name', 'robots', robotsDirective);
    upsertMeta('name', 'keywords', keywords || '');
    upsertCanonical(noindex ? '' : canonicalUrl);

    // Open Graph
    upsertMeta('property', 'og:site_name', 'Forever Fashion');
    upsertMeta('property', 'og:locale', 'en_IN');
    upsertMeta('property', 'og:type', type);
    upsertMeta('property', 'og:title', resolvedTitle);
    upsertMeta('property', 'og:description', resolvedDesc);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:image', ogImage);

    // Twitter Card
    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', resolvedTitle);
    upsertMeta('name', 'twitter:description', resolvedDesc);
    upsertMeta('name', 'twitter:image', ogImage);

    // Remove static placeholder Organization script once SPA head manager mounts
    const staticLd = document.getElementById('ld-org-static');
    if (staticLd) staticLd.remove();

    // Replace managed JSON-LD schemas cleanly
    document.head
      .querySelectorAll('script[data-seo-managed="true"]')
      .forEach((node) => node.remove());

    if (structuredJson) {
      try {
        const parsed = JSON.parse(structuredJson);
        const schemas = Array.isArray(parsed) ? parsed : [parsed];
        schemas.filter(Boolean).forEach((schemaObj) => {
          const script = document.createElement('script');
          script.type = 'application/ld+json';
          script.setAttribute('data-seo-managed', 'true');
          script.textContent = JSON.stringify(schemaObj);
          document.head.appendChild(script);
        });
      } catch {
        // Ignore invalid schema serialization
      }
    }
  }, [title, description, canonicalPath, image, type, noindex, keywords, structuredJson]);

  return null;
};

export default Seo;
