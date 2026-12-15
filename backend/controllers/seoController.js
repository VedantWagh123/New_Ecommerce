import mongoose from 'mongoose';
import productModel from '../models/productModel.js';
import { getRedisClient, isRedisAvailable } from '../config/redis.js';

const DEFAULT_FRONTEND_URL = 'https://foreverfashion.com';

const CATEGORY_SLUGS = [
  'Men',
  'Women',
  'Kids',
  'Footwear',
  'Accessories',
  'Jewellery',
  'Winterwear',
  'Sportswear',
  'Ethnic Wear',
  'Fashion Essentials',
];

const STATIC_ROUTES = [
  { path: '/', changefreq: 'daily', priority: '1.0' },
  { path: '/collection', changefreq: 'daily', priority: '0.9' },
  { path: '/discover', changefreq: 'daily', priority: '0.8' },
  { path: '/about', changefreq: 'monthly', priority: '0.7' },
  { path: '/contact', changefreq: 'monthly', priority: '0.6' },
  { path: '/membership', changefreq: 'weekly', priority: '0.6' },
  { path: '/privacy-policy', changefreq: 'yearly', priority: '0.3' },
];

const escapeXml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const sanitizeOrigin = (raw) => {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!/^https?:\/\/[a-zA-Z0-9.-]+(:\d+)?$/.test(trimmed)) return null;
  return trimmed;
};

const resolveSiteOrigin = (req) => {
  const envOrigin = sanitizeOrigin(process.env.FRONTEND_URL);
  if (envOrigin) return envOrigin;

  const queryOrigin = sanitizeOrigin(req.query?.origin);
  if (queryOrigin) return queryOrigin;

  const forwardedHost = (req.headers['x-forwarded-host'] || '').toString().split(',')[0].trim();
  const forwardedProto = (req.headers['x-forwarded-proto'] || 'https').toString().split(',')[0].trim();
  if (
    forwardedHost &&
    !forwardedHost.includes('onrender.com') &&
    !forwardedHost.startsWith('localhost:4000')
  ) {
    const candidate = sanitizeOrigin(`${forwardedProto === 'http' ? 'http' : 'https'}://${forwardedHost}`);
    if (candidate) return candidate;
  }

  return DEFAULT_FRONTEND_URL;
};

const toIsoDate = (value) => {
  if (!value) return new Date().toISOString().split('T')[0];
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return new Date().toISOString().split('T')[0];
  return d.toISOString();
};

const getSitemap = async (req, res) => {
  try {
    const siteOrigin = resolveSiteOrigin(req);
    const cacheKey = `cache:seo:sitemap:${siteOrigin}`;

    if (isRedisAvailable()) {
      try {
        const cachedXml = await getRedisClient().get(cacheKey);
        if (cachedXml) {
          res.set({
            'Content-Type': 'application/xml; charset=utf-8',
            'Cache-Control': 'public, max-age=1800, s-maxage=3600',
          });
          return res.status(200).send(cachedXml);
        }
      } catch {
        // Ignore cache read error and regenerate cleanly
      }
    }

    const todayIso = new Date().toISOString().split('T')[0];
    const urlEntries = [];

    for (const route of STATIC_ROUTES) {
      urlEntries.push(
        `  <url>\n` +
          `    <loc>${escapeXml(`${siteOrigin}${route.path}`)}</loc>\n` +
          `    <lastmod>${todayIso}</lastmod>\n` +
          `    <changefreq>${route.changefreq}</changefreq>\n` +
          `    <priority>${route.priority}</priority>\n` +
          `  </url>`
      );
    }

    for (const category of CATEGORY_SLUGS) {
      const encodedCat = encodeURIComponent(category);
      urlEntries.push(
        `  <url>\n` +
          `    <loc>${escapeXml(`${siteOrigin}/collection?category=${encodedCat}`)}</loc>\n` +
          `    <lastmod>${todayIso}</lastmod>\n` +
          `    <changefreq>daily</changefreq>\n` +
          `    <priority>0.8</priority>\n` +
          `  </url>`
      );
    }

    if (mongoose.connection.readyState === 1) {
      const products = await productModel
        .find({
          $or: [
            { approvalStatus: 'approved' },
            { approvalStatus: { $exists: false } },
            { approvalStatus: null },
          ],
        })
        .select('_id name image date')
        .sort({ date: -1 })
        .limit(5000)
        .lean();

      for (const product of products) {
        const productUrl = `${siteOrigin}/product/${product._id}`;
        const lastmod = toIsoDate(product.date);
        const primaryImage = Array.isArray(product.image)
          ? product.image.find((img) => typeof img === 'string' && /^https?:\/\//i.test(img))
          : null;

        let imageBlock = '';
        if (primaryImage) {
          imageBlock =
            `\n    <image:image>\n` +
            `      <image:loc>${escapeXml(primaryImage)}</image:loc>\n` +
            `      <image:title>${escapeXml(product.name || 'Forever Fashion Product')}</image:title>\n` +
            `    </image:image>`;
        }

        urlEntries.push(
          `  <url>\n` +
            `    <loc>${escapeXml(productUrl)}</loc>\n` +
            `    <lastmod>${lastmod}</lastmod>\n` +
            `    <changefreq>weekly</changefreq>\n` +
            `    <priority>0.8</priority>${imageBlock}\n` +
            `  </url>`
        );
      }
    }

    const xml =
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n` +
      `${urlEntries.join('\n')}\n` +
      `</urlset>\n`;

    if (isRedisAvailable()) {
      try {
        await getRedisClient().setEx(cacheKey, 900, xml);
      } catch {
        // Ignore cache write errors
      }
    }

    res.set({
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=1800, s-maxage=3600',
    });
    return res.status(200).send(xml);
  } catch (error) {
    console.error('Dynamic sitemap error:', error);
    const fallbackUrl = sanitizeOrigin(process.env.FRONTEND_URL) || DEFAULT_FRONTEND_URL;
    const todayIso = new Date().toISOString().split('T')[0];
    const fallbackXml =
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      `  <url>\n` +
      `    <loc>${escapeXml(`${fallbackUrl}/`)}</loc>\n` +
      `    <lastmod>${todayIso}</lastmod>\n` +
      `    <changefreq>daily</changefreq>\n` +
      `    <priority>1.0</priority>\n` +
      `  </url>\n` +
      `</urlset>\n`;
    res.set('Content-Type', 'application/xml; charset=utf-8');
    return res.status(200).send(fallbackXml);
  }
};

const getRobots = (req, res) => {
  res.set({
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'public, max-age=3600',
  });
  return res.status(200).send(
    [
      'User-agent: *',
      'Allow: /',
      'Disallow: /api/',
      'Disallow: /cart',
      'Disallow: /wishlist',
      'Disallow: /orders',
      'Disallow: /place-order',
      'Disallow: /profile',
      'Disallow: /login',
      'Disallow: /verify',
      'Disallow: /forgot-password',
      'Disallow: /reset-password',
      'Disallow: /seller/register',
      '',
      `Sitemap: ${resolveSiteOrigin(req)}/sitemap.xml`,
    ].join('\n')
  );
};

export { getSitemap, getRobots };
