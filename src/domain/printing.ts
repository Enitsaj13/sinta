import type { Film, Layout, papers } from './catalog'

export type Quality = 'standard' | 'hd'
export type Destination = 'save' | 'share'
export type SavedPrint = {
  id: string
  date: number
  film: Film
  layout: Layout
  paper: keyof typeof papers
  quality: Quality
  signed: boolean
  premium: boolean
  width: number
  height: number
  uri: string
  thumbnail: string
}
export type Output = {
  width?: number
  height?: number
  status:
    | 'idle'
    | 'working'
    | 'saved'
    | 'shared'
    | 'denied'
    | 'storage'
    | 'failed'
    | 'interrupted'
    | 'limit'
    | 'locked'
    | 'repair'
    | 'unsynced'
  destination: Destination
  quality: Quality
  pro: boolean
  keepCopies: boolean
  kept: boolean
  repairCount: number
  printCount: number
  collection: boolean
  prints: SavedPrint[]
  selected: string
  resetAt: number
}

export function countdown(resetAt: number, now: number) {
  const remaining = Math.max(0, Math.ceil((resetAt - now) / 1000))
  return [Math.floor(remaining / 3600), Math.floor(remaining / 60) % 60, remaining % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
}

export function months(prints: SavedPrint[]) {
  const groups = new Map<string, SavedPrint[]>()
  const format = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' })
  for (const item of prints) {
    const key = format.format(item.date)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(item)
  }
  return Array.from(groups, ([title, items]) => ({
    title,
    count: items.length,
    data: Array.from({ length: Math.ceil(items.length / 2) }, (_, i) =>
      items.slice(i * 2, i * 2 + 2),
    ),
  }))
}
