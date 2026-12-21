import {
  films,
  layouts,
  layoutOrder,
  papers,
  permitsRecipe,
  permitted,
  walls,
  type Recipe,
} from './catalog'

const base: Recipe = { film: 'velvet', wall: 'velvet', paper: 'ink', layout: 'trio' }

test('catalog order and free access are independent', () => {
  expect(Object.keys(films)).toEqual([
    'velvet',
    'sepia',
    'noir',
    'instant',
    'manila',
    'honey',
    'cocoa',
    'pearl',
    'linen',
  ])
  expect(Object.keys(walls)).toEqual([
    'velvet',
    'walnut',
    'onyx',
    'mocha',
    'sunset',
    'ivory',
    'dots',
    'stars',
  ])
  expect(layoutOrder.map((id) => layouts[id].shots)).toEqual([3, 2, 2, 4])
  for (const group of [films, layouts, papers, walls]) {
    for (const item of Object.values(group).reverse()) {
      expect(permitted(item, 'pro')).toBe(true)
      expect(permitted(item, 'free')).toBe(item.entitlement === 'free')
    }
  }
  expect(permitted(undefined, 'pro')).toBe(false)
})

test('each locked item blocks an otherwise eligible Free recipe', () => {
  expect(
    permitsRecipe({ ...base, layout: 'duo', film: 'noir', paper: 'ivory', wall: 'onyx' }, 'free'),
  ).toBe(true)
  const changes: Partial<Recipe>[] = [
    { layout: 'four' },
    { layout: 'instant' },
    { paper: 'cherry' },
    { film: 'manila' },
    { wall: 'mocha' },
  ]
  for (const change of changes) {
    expect(permitsRecipe({ ...base, ...change }, 'free')).toBe(false)
    expect(permitsRecipe({ ...base, ...change }, 'pro')).toBe(true)
  }
})
