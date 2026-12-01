import { MetadataRoute } from 'next'
import { SITE_URL } from '../lib/site'

export default function sitemap(): MetadataRoute.Sitemap {
    const baseUrl = SITE_URL
    const lastModified = new Date()

    const routes = [
        '',
        '/calendar',
        '/charity',
        '/dashboard',
        '/duas',
        '/health',
        '/names',
        '/nearby',
        '/plan',
        '/qibla',
        '/quiz',
        '/quran',
        '/settings',
        '/tasbih',
        '/zakat',
    ]

    return routes.map((route) => ({
        url: `${baseUrl}${route}`,
        lastModified,
        changeFrequency: 'daily',
        priority: route === '' ? 1 : 0.8,
    }))
}
