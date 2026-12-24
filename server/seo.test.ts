import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

describe('SEO Improvements', () => {
  const indexHtml = readFileSync(resolve(__dirname, '../client/index.html'), 'utf-8');

  describe('Canonical URL', () => {
    it('has a canonical link tag pointing to herobase.io', () => {
      expect(indexHtml).toContain('<link rel="canonical" href="https://herobase.io/"');
    });

    it('has robots meta tag allowing indexing', () => {
      expect(indexHtml).toContain('<meta name="robots" content="index, follow"');
    });
  });

  describe('JSON-LD Structured Data', () => {
    it('contains a JSON-LD script tag', () => {
      expect(indexHtml).toContain('<script type="application/ld+json">');
    });

    it('has WebApplication schema type', () => {
      const jsonLdMatch = indexHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
      expect(jsonLdMatch).toBeTruthy();
      const jsonLd = JSON.parse(jsonLdMatch![1]);
      expect(jsonLd['@type']).toBe('WebApplication');
    });

    it('has correct application name', () => {
      const jsonLdMatch = indexHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
      const jsonLd = JSON.parse(jsonLdMatch![1]);
      expect(jsonLd.name).toBe('HERO Dapp');
    });

    it('has correct URL', () => {
      const jsonLdMatch = indexHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
      const jsonLd = JSON.parse(jsonLdMatch![1]);
      expect(jsonLd.url).toBe('https://herobase.io');
    });

    it('has FinanceApplication category', () => {
      const jsonLdMatch = indexHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
      const jsonLd = JSON.parse(jsonLdMatch![1]);
      expect(jsonLd.applicationCategory).toBe('FinanceApplication');
    });

    it('has VIC Foundation as creator', () => {
      const jsonLdMatch = indexHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
      const jsonLd = JSON.parse(jsonLdMatch![1]);
      expect(jsonLd.creator.name).toBe('VIC Foundation');
      expect(jsonLd.creator['@type']).toBe('Organization');
    });

    it('lists key features', () => {
      const jsonLdMatch = indexHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
      const jsonLd = JSON.parse(jsonLdMatch![1]);
      expect(jsonLd.featureList).toContain('Multi-DEX swap aggregator');
      expect(jsonLd.featureList).toContain('DAO governance');
      expect(jsonLd.featureList).toContain('NFT military rank collection');
    });

    it('has social links (Telegram and Twitter)', () => {
      const jsonLdMatch = indexHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
      const jsonLd = JSON.parse(jsonLdMatch![1]);
      expect(jsonLd.sameAs).toContain('https://t.me/VetsInCrypto');
      expect(jsonLd.sameAs).toContain('https://twitter.com/HERO501c3');
    });

    it('offers free pricing', () => {
      const jsonLdMatch = indexHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
      const jsonLd = JSON.parse(jsonLdMatch![1]);
      expect(jsonLd.offers.price).toBe('0');
      expect(jsonLd.offers.priceCurrency).toBe('USD');
    });
  });

  describe('Sitemap', () => {
    const sitemapXml = readFileSync(resolve(__dirname, '../client/public/sitemap.xml'), 'utf-8');

    it('is valid XML with urlset root', () => {
      expect(sitemapXml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
      expect(sitemapXml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    });

    it('includes the landing page with highest priority', () => {
      expect(sitemapXml).toContain('<loc>https://herobase.io/</loc>');
      expect(sitemapXml).toContain('<priority>1.0</priority>');
    });

    it('includes all indexable core pages', () => {
      const corePages = ['/stake', '/stake/base', '/stake/dai', '/tokenomics', '/bootcamp', '/burn', '/dex-analytics'];
      for (const page of corePages) {
        expect(sitemapXml).toContain(`<loc>https://herobase.io${page}</loc>`);
      }
    });

    it('includes NFT and community pages', () => {
      expect(sitemapXml).toContain('<loc>https://herobase.io/nft-mint</loc>');
      expect(sitemapXml).toContain('<loc>https://herobase.io/media</loc>');
      expect(sitemapXml).toContain('<loc>https://herobase.io/community</loc>');  // /blog was renamed to /community
      expect(sitemapXml).toContain('<loc>https://herobase.io/community-hub</loc>');
    });

    it('includes DAO governance pages', () => {
      const daoPages = ['/dao', '/dao/proposals', '/dao/treasury', '/dao/delegates'];
      for (const page of daoPages) {
        expect(sitemapXml).toContain(`<loc>https://herobase.io${page}</loc>`);
      }
    });

    it('includes ecosystem pages', () => {
      expect(sitemapXml).toContain('<loc>https://herobase.io/ecosystem</loc>');
      expect(sitemapXml).toContain('<loc>https://herobase.io/directory</loc>');
    });

    // Regression (GSC WNC-20237597, 2026-12-23): routes served with
    // `noindex` in production must never be submitted in the sitemap.
    it('excludes noindex / paused DApp routes', () => {
      const noindexRoutes = ['/swap', '/wallet', '/portfolio', '/dashboard', '/dca', '/limits',
        '/approvals', '/ai', '/nft', '/dao-proposals', '/spin'];
      for (const page of noindexRoutes) {
        expect(sitemapXml).not.toContain(`<loc>https://herobase.io${page}</loc>`);
      }
    });

    it('has 25 unique URLs', () => {
      const locs = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
      expect((sitemapXml.match(/<url>/g) || []).length).toBe(25);
      expect(new Set(locs).size).toBe(25);
    });

    it('lists only routes that exist in App.tsx', () => {
      const appTsx = readFileSync(resolve(__dirname, '../client/src/App.tsx'), 'utf-8');
      const locs = [...sitemapXml.matchAll(/<loc>https:\/\/herobase\.io([^<]*)<\/loc>/g)].map(m => m[1]);
      for (const path of locs) {
        expect(appTsx).toContain(`path="${path}" component=`);
      }
    });

    it('root public/sitemap.xml matches client/public/sitemap.xml', () => {
      const rootSitemap = readFileSync(resolve(__dirname, '../public/sitemap.xml'), 'utf-8');
      expect(rootSitemap).toBe(sitemapXml);
    });
  });

  describe('Robots.txt', () => {
    const robotsTxt = readFileSync(resolve(__dirname, '../client/public/robots.txt'), 'utf-8');

    it('allows all crawlers', () => {
      expect(robotsTxt).toContain('User-agent: *');
      expect(robotsTxt).toContain('Allow: /');
    });

    it('blocks API routes from crawling', () => {
      expect(robotsTxt).toContain('Disallow: /api/');
    });

    it('references the sitemap', () => {
      expect(robotsTxt).toContain('Sitemap: https://herobase.io/sitemap.xml');
    });
  });

  describe('Existing SEO Tags', () => {
    it('has meta description', () => {
      expect(indexHtml).toContain('<meta name="description"');
    });

    it('has focused keywords (6 or fewer)', () => {
      const keywordsMatch = indexHtml.match(/name="keywords" content="([^"]+)"/);
      expect(keywordsMatch).toBeTruthy();
      const keywords = keywordsMatch![1].split(',').map(k => k.trim());
      expect(keywords.length).toBeLessThanOrEqual(6);
    });

    it('has Open Graph tags', () => {
      expect(indexHtml).toContain('property="og:type"');
      expect(indexHtml).toContain('property="og:title"');
      expect(indexHtml).toContain('property="og:description"');
      expect(indexHtml).toContain('property="og:image"');
    });

    it('has Twitter Card tags', () => {
      expect(indexHtml).toContain('name="twitter:card"');
      expect(indexHtml).toContain('name="twitter:site"');
    });
  });
});
