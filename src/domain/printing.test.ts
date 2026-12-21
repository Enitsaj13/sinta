import { countdown, months, type SavedPrint } from './printing'
test('rollover uses a native deadline including long and short local days', () => {
  expect(countdown(25 * 3600000, 0)).toBe('25:00:00')
  expect(countdown(23 * 3600000, 0)).toBe('23:00:00')
  expect(countdown(2000, 1005)).toBe('00:00:01')
  expect(countdown(1999, 2000)).toBe('00:00:00')
})
test('month sections preserve order and distinguish years', () => {
  const entries = Array.from(
    { length: 10 },
    (_, idx) =>
      ({ id: String(idx), date: new Date(idx < 9 ? 2026 : 2025, 11, 15).getTime() }) as SavedPrint,
  )
  const groups = months(entries)
  expect(groups.map((group) => group.count)).toEqual([9, 1])
  expect(groups.flatMap((group) => group.data.flat())).toEqual(entries)
})
