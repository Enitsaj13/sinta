type Tier = 'free' | 'pro'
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
} as const satisfies Record<string, Entry>
export const layouts = { trio: { name: 'Trio', entitlement: 'free' } } as const
export const papers = { ink: { name: 'Ink', entitlement: 'free' } } as const
export const trialWalls = ['velvet', 'walnut'] as const
export const trialFilms = ['velvet', 'sepia', 'noir'] as const
export type Film = keyof typeof films
export type Wall = (typeof trialWalls)[number]
