export type Tier = 'free' | 'pro'
type Entry = { name: string; entitlement: Tier }
export const walls = {
  velvet: { name: 'Velvet', entitlement: 'free' },
  walnut: { name: 'Walnut', entitlement: 'free' },
  onyx: { name: 'Onyx', entitlement: 'free' },
  mocha: { name: 'Mocha', entitlement: 'pro' },
  sunset: { name: 'Sunset', entitlement: 'pro' },
  ivory: { name: 'Ivory', entitlement: 'pro' },
  dots: { name: 'Dots', entitlement: 'pro' },
  stars: { name: 'Stars', entitlement: 'pro' },
} as const satisfies Record<string, Entry>
export const films = {
  velvet: { name: 'Velvet', entitlement: 'free' },
  sepia: { name: 'Sepia', entitlement: 'free' },
  noir: { name: 'Noir', entitlement: 'free' },
  instant: { name: 'Instant', entitlement: 'pro' },
  manila: { name: 'Manila', entitlement: 'pro' },
  honey: { name: 'Honey', entitlement: 'pro' },
  cocoa: { name: 'Cocoa', entitlement: 'pro' },
  pearl: { name: 'Pearl', entitlement: 'pro' },
  linen: { name: 'Linen', entitlement: 'pro' },
} as const satisfies Record<string, Entry>
export const layouts = {
  trio: { name: 'Trio', entitlement: 'free', shots: 3, width: 361, height: 1080 },
  duo: { name: 'Duo', entitlement: 'free', shots: 2, width: 421, height: 1080 },
  instant: { name: 'Instant', entitlement: 'pro', shots: 2, width: 1080, height: 776 },
  four: { name: 'Four', entitlement: 'pro', shots: 4, width: 815, height: 1080 },
} as const satisfies Record<string, Entry & { shots: number; width: number; height: number }>
export const papers = {
  ink: { name: 'Ink', entitlement: 'free', color: '#11100F' },
  ivory: { name: 'Ivory', entitlement: 'free', color: '#FFF9E9' },
  cherry: { name: 'Cherry', entitlement: 'pro', color: '#871C16' },
  blush: { name: 'Blush', entitlement: 'pro', color: '#F4C7BF' },
} as const satisfies Record<string, Entry & { color: string }>
export type Layout = keyof typeof layouts
export const layoutOrder = Object.keys(layouts) as Layout[]
export const timers = [1, 3, 5] as const

export function permitted(item: Entry | undefined, tier: Tier) {
  return item?.entitlement === 'free' || (item?.entitlement === 'pro' && tier === 'pro')
}

export type Recipe = {
  layout: Layout
  film: keyof typeof films
  wall: keyof typeof walls
  paper: keyof typeof papers
}
export function permitsRecipe(recipe: Recipe, tier: Tier) {
  return [
    layouts[recipe.layout],
    films[recipe.film],
    walls[recipe.wall],
    papers[recipe.paper],
  ].every((entry) => permitted(entry, tier))
}

export type Film = keyof typeof films
export type Wall = keyof typeof walls
export const filmOrder = Object.keys(films) as Film[]
export const wallOrder = Object.keys(walls) as Wall[]
