import type { Plugin } from 'vite'

/**
 * Writes sitemap.xml and robots.txt at build time with absolute URLs.
 * The site URL comes from SITE_URL, or on Vercel from the production domain
 * Vercel provides (VERCEL_PROJECT_PRODUCTION_URL). Without either, no sitemap
 * is emitted (a sitemap with relative URLs is invalid).
 */
const ROUTES = ['/', '/movies', '/series', '/collections', '/search', '/about']

export function siteFiles(siteUrl: string | undefined): Plugin {
  const base = siteUrl ? (/^https?:\/\//.test(siteUrl) ? siteUrl : `https://${siteUrl}`).replace(/\/+$/, '') : null
  return {
    name: 'dipflix-site-files',
    apply: 'build',
    generateBundle() {
      const robots = [
        'User-agent: *',
        'Allow: /',
        'Disallow: /watch/',
        'Disallow: /settings',
        'Disallow: /profiles',
        'Disallow: /styleguide',
        ...(base ? [`Sitemap: ${base}/sitemap.xml`] : []),
        '',
      ].join('\n')
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots })
      if (!base) return
      const urls = ROUTES.map((r) => `  <url><loc>${base}${r}</loc></url>`).join('\n')
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
      })
    },
  }
}
