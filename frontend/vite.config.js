import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

function seoStaticPlugin(siteUrl) {
  return {
    name: 'forever-seo-static-sync',
    closeBundle() {
      if (!siteUrl) return;
      const cleanUrl = siteUrl.trim().replace(/\/+$/, '');
      if (!/^https?:\/\//i.test(cleanUrl)) return;

      const distDir = path.resolve(process.cwd(), 'dist');
      if (!fs.existsSync(distDir)) return;

      const robotsPath = path.join(distDir, 'robots.txt');
      if (fs.existsSync(robotsPath)) {
        const robotsTxt = fs.readFileSync(robotsPath, 'utf8');
        const updatedRobots = robotsTxt.replace(
          /^Sitemap:\s*.*$/m,
          `Sitemap: ${cleanUrl}/sitemap.xml`
        );
        fs.writeFileSync(robotsPath, updatedRobots, 'utf8');
      }

      const sitemapPath = path.join(distDir, 'sitemap.xml');
      if (fs.existsSync(sitemapPath)) {
        const sitemapXml = fs.readFileSync(sitemapPath, 'utf8');
        fs.writeFileSync(
          sitemapPath,
          sitemapXml.replace(/https:\/\/foreverfashion\.com/g, cleanUrl),
          'utf8'
        );
      }
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react(), seoStaticPlugin(env.VITE_SITE_URL)],
    server: { port: 5173 },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            'react-vendor': ['react', 'react-dom', 'react-router-dom'],
            'motion-vendor': ['framer-motion'],
            'pdf-vendor': ['jspdf', 'jspdf-autotable'],
            'realtime-vendor': ['axios', 'socket.io-client'],
            'icons-vendor': ['lucide-react'],
          },
        },
      },
    },
  };
});
