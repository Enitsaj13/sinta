import { layouts, papers, type Layout } from './catalog'

export type Tab = 'layout' | 'paper' | 'film' | 'adjust' | 'text'
export type Edits = {
  paper: keyof typeof papers
  strength: number
  grain: number
  warmth: number
  caption: string
  date: boolean
  signature: boolean
}
export const defaults: Edits = {
  paper: 'ink',
  strength: 100,
  grain: 8,
  warmth: 0,
  caption: '',
  date: false,
  signature: true,
}
export const tabs: Tab[] = ['layout', 'paper', 'film', 'adjust', 'text']
export const paperOrder = Object.keys(papers) as Edits['paper'][]
export function requiresPro(e: Edits) {
  return (
    papers[e.paper]?.entitlement !== 'free' ||
    e.strength !== 100 ||
    e.grain !== 8 ||
    e.warmth !== 0 ||
    e.caption !== '' ||
    e.date ||
    !e.signature
  )
}

export function slots(layout: Layout, count: number) {
  const required = layouts[layout].shots
  return { missing: Math.max(0, required - count), extra: Math.max(0, count - required) }
}

export function mountRatio(layout: Layout, edits: Edits) {
  const item = layouts[layout]
  if (edits.caption || edits.date || edits.signature) return item.width / item.height
  const clean = { trio: 376 / 1080, duo: 442 / 1080, instant: 1080 / 708, four: 856 / 1080 }
  return clean[layout]
}
