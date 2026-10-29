import raw from './collections.json'
import type { MediaType } from '@/data/tmdb/types'

export interface Collection {
  slug: string
  title: string
  tagline: string
  description: string
  tone: 'amber' | 'teal' | 'rose' | 'violet' | 'sky' | 'lime'
  items: { id: number; mediaType: MediaType }[]
}

export const collections = raw.collections as Collection[]

export function getCollection(slug: string | undefined): Collection | undefined {
  return collections.find((c) => c.slug === slug)
}

/** Editorial gradients per tone (decorative; text sits on a dark scrim). */
export const toneGradient: Record<Collection['tone'], string> = {
  amber: 'linear-gradient(135deg, #ffb547 0%, #f97316 55%, #7c2d12 100%)',
  teal: 'linear-gradient(135deg, #2dd4bf 0%, #0e7490 60%, #083344 100%)',
  rose: 'linear-gradient(135deg, #fb7185 0%, #be185d 60%, #4c0519 100%)',
  violet: 'linear-gradient(135deg, #a78bfa 0%, #6d28d9 60%, #2e1065 100%)',
  sky: 'linear-gradient(135deg, #7dd3fc 0%, #2563eb 60%, #172554 100%)',
  lime: 'linear-gradient(135deg, #bef264 0%, #16a34a 60%, #052e16 100%)',
}
