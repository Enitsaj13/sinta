import { act, render, fireEvent, screen } from '@testing-library/react-native'
import { AccessibilityInfo, Animated, StyleSheet } from 'react-native'
import { defaults } from '../../domain/studio'
import { filmSwatch, font } from '../../theme/tokens'
import { filmOrder, films, layouts, papers, walls } from '../../domain/catalog'
import Booth from './Booth'
import { zoomRect } from './ShotInspector'
import { Surface, useSession } from './native'
import { canSave, latest, progress, type Snapshot } from './session'

jest.mock('./native', () => ({
  purchases: jest.fn(),
  getBackdropPreviews: jest.fn(async () =>
    Object.fromEntries(
      ['velvet', 'walnut', 'onyx', 'mocha', 'sunset', 'ivory', 'dots', 'stars'].map((id) => [
        id,
        'file:///' + id + '.png',
      ]),
    ),
  ),
  captionText: (text: string) => text.slice(0, 30),
  studioPreview: jest.fn(async () => 'file:///trial.png'),
  useSession: jest.fn(),
  Surface: jest.fn((props) => jest.requireActual('react').createElement('View', props)),
  SymbolView: 'View',
}))
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: 'View',
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
const state: Snapshot = {
  revision: 8,
  imported: false,
  adding: false,
  tab: '',
  edits: defaults,
  dateLabel: '21 DEC 2026',
  stage: 'review',
  session: 'a',
  film: 'velvet',
  wall: 'velvet',
  count: 3,
  seconds: 0,
  selected: 0,
  slot: 2,
  replacing: false,
  mirror: false,
  timer: 3,
  layout: 'trio',
  flash: false,
  supportsRearFlash: false,
  rememberFilm: false,
  cameraAccess: 'Allowed',
  cameraPosition: 'front',
  photoAccess: 'Not requested',
  done: 3,
  total: 3,
  proof: '',
  reveal: '',
  message: '',
  strip: 'file:///strip.png',
  shots: ['b', 'a', 'c'].map((id) => ({ id, uri: 'file:///' + id })),
  allowanceUsed: false,
  output: {
    status: 'idle',
    pro: false,
    destination: 'save',
    quality: 'standard',
    kept: false,
    keepCopies: true,
    printCount: 0,
    repairCount: 0,
    prints: [],
    collection: false,
    selected: '',
    resetAt: Date.now() + 60000,
  },
  lowLight: false,
  loaded: true,
  requests: {},
}
const send = jest.fn()
beforeEach(() => {
  send.mockClear()
  jest
    .requireMock('./native')
    .purchases.mockReturnValue({ offer: async () => ({ status: 'unavailable' }) })
  jest.mocked(Surface).mockClear()
})
function show(overrides: Partial<Snapshot> = {}) {
  jest.mocked(useSession).mockReturnValue({ state: { ...state, ...overrides }, send })
  return render(<Booth />)
}
test('Free and Pro are explicit across display order', () => {
  expect(
    Object.entries(walls)
      .filter(([, w]) => w.entitlement === 'free')
      .map(([id]) => id),
  ).toEqual(['velvet', 'walnut', 'onyx'])
  expect(walls.stars.entitlement).toBe('pro')
})
test('late events and partial drafts cannot replace a finished strip or enable export', () => {
  expect(latest(state, { ...state, revision: 7, stage: 'failed' })).toBe(state)
  expect(canSave(state)).toBe(true)
  expect(canSave({ ...state, allowanceUsed: true })).toBe(false)
  expect(canSave({ ...state, shots: state.shots.slice(1) })).toBe(false)
  expect(canSave({ ...state, replacing: true })).toBe(false)
  expect(canSave({ ...state, shots: state.shots.map((s) => ({ ...s, id: 'same' })) })).toBe(false)
  expect(progress({ ...state, done: 1 })).toBeCloseTo(1 / 3)
})
test('Booth preserves natural preview and sends one capture command', async () => {
  await show({ stage: 'camera', count: 0 })
  expect(screen.getByText('Velvet after capture')).toBeTruthy()
  expect(screen.queryByText('Backdrop')).toBeNull()
  await fireEvent.press(screen.getByLabelText('Start Trio'))
  expect(send).toHaveBeenCalledWith('start')
})
test('only the main camera renders live and film swatches select by ID', async () => {
  await show({ stage: 'camera', count: 0 })
  expect(Surface).toHaveBeenCalledTimes(1)
  expect(jest.mocked(Surface).mock.calls[0]?.[0]?.index).toBe(-1)
  expect(screen.getByRole('button', { name: 'Velvet', selected: true })).toBeTruthy()
  await fireEvent.press(screen.getByRole('button', { name: 'Sepia' }))
  expect(send).toHaveBeenCalledWith('film', 'sepia')
  await fireEvent.press(screen.getByRole('button', { name: 'Noir' }))
  expect(send).toHaveBeenCalledWith('film', 'noir')
})
test.each(['countdown', 'camera'] as const)(
  'film controls stay locked during %s retakes',
  async (stage) => {
    await show({ stage, replacing: true, film: 'noir' })
    expect(Surface).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Noir', selected: true })).toBeDisabled()
    await fireEvent.press(screen.getByRole('button', { name: 'Sepia' }))
    expect(send).not.toHaveBeenCalled()
  },
)
test('Developing is driven by completed work and hides export', async () => {
  await show({ stage: 'developing', done: 1, total: 3, wall: 'walnut' })
  expect(screen.getByRole('progressbar').props.accessibilityValue.now).toBe(1)
  expect(screen.getByText('Applying Walnut to 3 shots')).toBeTruthy()
  expect(screen.queryByText('Save image')).toBeNull()
})
test('selection follows stable IDs and the last shot moves left', async () => {
  await show({ selected: 2 })
  await fireEvent.press(screen.getByText('Shot 1'))
  expect(send).toHaveBeenCalledWith('select', 'b')
  await fireEvent.press(screen.getByText('Move left'))
  expect(send).toHaveBeenCalledWith('move')
})
test('Review inspection follows thumbnail selection and returns to the same edited strip', async () => {
  const reviewed = { ...state, selected: 1, edits: { ...defaults, caption: 'At the booth' } }
  const rendered = await show(reviewed)
  expect(screen.getByLabelText('Enlarge print')).toBeTruthy()
  await fireEvent.press(screen.getByLabelText('Inspect selected shot'))
  expect(screen.getByLabelText('Enlarged shot 2')).toBeTruthy()
  await fireEvent.press(screen.getByText('Shot 3'))
  expect(send).toHaveBeenCalledWith('select', 'c')
  jest.mocked(useSession).mockReturnValue({ state: { ...reviewed, selected: 2 }, send })
  await rendered.rerender(<Booth />)
  expect(screen.getByLabelText('Enlarged shot 3')).toBeTruthy()
  await fireEvent.press(screen.getByLabelText('Show photo strip'))
  expect(screen.getByRole('button', { name: 'Shot 3', selected: true })).toBeTruthy()
  expect(screen.getByLabelText('Enlarge print')).toBeTruthy()
  expect(send).toHaveBeenCalledTimes(1)
})

test('Review inspection lets a zoomed photo pan, then pages by shot ID at original scale', async () => {
  await show()
  await fireEvent.press(screen.getByLabelText('Inspect selected shot'))
  const pager = () => screen.getByTestId('shot-pager')
  const photo = screen.getByTestId('shot-zoom')
  await fireEvent.scroll(photo, { nativeEvent: { zoomScale: 2 } })
  expect(photo.props.maximumZoomScale).toBe(4)
  expect(send).not.toHaveBeenCalled()
  await fireEvent.scroll(photo, { nativeEvent: { zoomScale: 1 } })
  expect(photo.props.minimumZoomScale).toBe(1)
  const width = StyleSheet.flatten(pager().props.style).width
  await fireEvent(pager(), 'momentumScrollEnd', { nativeEvent: { contentOffset: { x: width } } })
  expect(send).toHaveBeenCalledWith('select', 'a')
})

test('Review inspection double tap keeps the zoom rectangle inside the photo and resets', () => {
  const size = { width: 300, height: 400 }
  expect(zoomRect(size, 150, 200, false)).toEqual({ x: 75, y: 100, width: 150, height: 200 })
  expect(zoomRect(size, 3, 395, false)).toEqual({ x: 0, y: 200, width: 150, height: 200 })
  expect(zoomRect(size, 3, 395, true)).toEqual({ x: 0, y: 0, ...size })
})

test('cancelling a pending backdrop leaves the recipe unchanged', async () => {
  await show()
  await fireEvent.press(screen.getByText('Backdrop'))
  await fireEvent.press(screen.getByText('Walnut'))
  await fireEvent.press(screen.getByText('Cancel'))
  expect(send).not.toHaveBeenCalled()
  await fireEvent.press(screen.getByText(/Edit strip/))
  expect(send).toHaveBeenCalledWith('studio', 'layout')
})
test.each([
  ['layout', layouts, 'Trio'],
  ['paper', papers, 'Ink'],
  ['film', films, 'Velvet'],
] as const)(
  'Studio choice labels use the Layout typography in %s',
  async (tab, items, selected) => {
    await show({ tab })
    const check = () => {
      for (const { name } of Object.values(items)) {
        expect(screen.getByText(name)).toHaveStyle({
          fontFamily: name === selected ? font.bold : font.normal,
          fontSize: 15,
          letterSpacing: -0.2,
        })
      }
    }
    check()
    if (tab === 'film') {
      await fireEvent.press(screen.getByText('Film library'))
      check()
    }
  },
)

test.each([false, true])(
  'Studio film row and library use Booth swatches without loading photos (imported %s)',
  async (imported) => {
    const { getBackdropPreviews, studioPreview } = jest.requireMock('./native')
    getBackdropPreviews.mockClear()
    studioPreview.mockClear()
    await show({ tab: 'film', imported })
    const check = () => {
      for (const id of filmOrder) {
        const swatch = screen.getByTestId('film-swatch-' + id)
        expect(swatch.props.style.backgroundImage).toBe(
          'linear-gradient(145deg, ' + filmSwatch[id].join(', ') + ')',
        )
        expect(swatch.props.style.borderRadius).toBe(9)
      }
    }
    check()
    await fireEvent.press(screen.getByText('Film library'))
    check()
    await fireEvent.press(screen.getByText('Noir'))
    await fireEvent.press(screen.getByText('Cancel'))
    expect(getBackdropPreviews).not.toHaveBeenCalled()
    expect(studioPreview).not.toHaveBeenCalled()
    expect(send).not.toHaveBeenCalled()
  },
)
test('Studio library applies a permitted film only on confirmation', async () => {
  await show({ tab: 'film' })
  await fireEvent.press(screen.getByText('Film library'))
  await fireEvent.press(screen.getByText('Noir'))
  await fireEvent.press(screen.getByText('Use Noir'))
  expect(send).toHaveBeenCalledWith('film', 'noir')
})
test('a failed retake allows rollback without saving', async () => {
  await show({ stage: 'failed', replacing: true, slot: 1 })
  expect(screen.getByText('Shot 2 needs help')).toBeTruthy()
  expect(screen.queryByText('Save image')).toBeNull()
  await fireEvent.press(screen.getByText('Cancel retake'))
  expect(send).toHaveBeenCalledWith('cancel')
})

test('preview exposes the signed size and only the save action requests output', async () => {
  await show({ tab: 'layout' })
  await fireEvent.press(screen.getByText(/Preview print/))
  expect(screen.getByLabelText('Enlarge print').props.accessibilityValue.text).toContain(
    '361 × 1080 PNG',
  )
  expect(send).not.toHaveBeenCalled()
  await fireEvent.press(screen.getByText('Save image'))
  expect(send).not.toHaveBeenCalled()
  await fireEvent.press(screen.getByText('Save standard'))
  expect(send).toHaveBeenCalledWith('save', 'standard')
})

test('Photos denial keeps Settings on the print screen and preserves Review', async () => {
  await show({ tab: 'paper', output: { ...state.output, status: 'denied' } })
  expect(screen.getByText('Open Settings')).toBeTruthy()
  await fireEvent.press(screen.getByText('Cancel'))
  expect(send).toHaveBeenCalledWith('dismissExport')
})

test('first launch waits for the explicit camera action, even when skipping', async () => {
  await show({ stage: 'welcome', count: 0, shots: [] })
  await fireEvent.press(screen.getByText('Step inside'))
  await fireEvent.press(screen.getByText('Skip to camera'))
  expect(send).not.toHaveBeenCalled()
  await fireEvent.press(screen.getByText('Enable camera'))
  expect(send).toHaveBeenCalledWith('enter')
})

test('Settings info shows Free details and Done returns to the same Settings', async () => {
  await show({ stage: 'settings', cameraPosition: 'rear', supportsRearFlash: true })
  expect(screen.getByLabelText('Back')).toHaveStyle({ width: 44, height: 44 })
  const info = screen.getByLabelText('Sinta info')
  expect(info).toHaveStyle({ width: 44, height: 44 })
  await fireEvent.press(info)
  expect(screen.getByRole('header', { name: 'About Sinta' })).toBeTruthy()
  expect(screen.getByText(/Velvet appears after the last shot/)).toBeTruthy()
  expect(screen.getByText(/resets at local midnight/)).toBeTruthy()
  expect(screen.getByText(/One purchase unlocks/)).toBeTruthy()
  expect(screen.getByText(/without uploading them/)).toBeTruthy()
  expect(screen.queryByText('Three little poses')).toBeNull()
  await fireEvent.press(screen.getByRole('button', { name: 'Done' }))
  expect(screen.queryByText('About Sinta')).toBeNull()
  expect(screen.getByText('Rear flash')).toBeTruthy()
  expect(send).not.toHaveBeenCalled()
  await fireEvent.press(screen.getByLabelText('Back'))
  expect(send.mock.calls).toEqual([['closeSettings']])
})

test('About Sinta explains Pro benefits without showing the Free limit or purchase prompt', async () => {
  await show({ stage: 'settings', output: { ...state.output, pro: true } })
  await fireEvent.press(screen.getByLabelText('Sinta info'))
  expect(screen.getByText('Unlimited exports')).toBeTruthy()
  expect(screen.getByText(/HD \(2160 px\)/)).toBeTruthy()
  expect(screen.getByText(/9 films, 8 backdrops, 4 layouts and 4 papers/)).toBeTruthy()
  expect(screen.queryByText('Your free export')).toBeNull()
  expect(screen.queryByText(/One purchase unlocks/)).toBeNull()
  await fireEvent(screen.getByText('Unlimited exports'), 'accessibilityEscape')
  expect(screen.queryByText('About Sinta')).toBeNull()
  expect(screen.getByText('Settings')).toBeTruthy()
  expect(send).not.toHaveBeenCalled()
})

test('guidance replay returns to Settings without starting a capture or requesting access', async () => {
  await show({ stage: 'settings', photoAccess: 'Add only' })
  await fireEvent.press(screen.getByText('How to use Sinta'))
  await fireEvent.press(screen.getByText('Next'))
  await fireEvent.press(screen.getByText('Privacy controls'))
  expect(screen.getByText('Add only', { exact: false })).toBeTruthy()
  await fireEvent.press(screen.getByText('Done'))
  await fireEvent.press(screen.getByText('Back to settings'))
  expect(screen.getByText('Settings')).toBeTruthy()
  expect(send).not.toHaveBeenCalled()
})

test('layout sheet selects Duo, offers paid layouts and preserves the draft on dismissal', async () => {
  await show({ stage: 'camera', count: 0 })
  const open = screen.getByLabelText('Choose layout, Trio')
  await fireEvent.press(open)
  expect(screen.getByLabelText('Four · 4 shots')).toBeEnabled()
  await fireEvent.press(screen.getByLabelText('Instant · 2 shots'))
  await fireEvent.press(screen.getByText('Done'))
  expect(send).not.toHaveBeenCalled()
  await fireEvent.press(open)
  await fireEvent.press(screen.getByLabelText('Duo · 2 shots'))
  expect(send).toHaveBeenCalledWith('layout', 'duo')
})

test('Duo requires two distinct poses, with the correct output and last-shot action', async () => {
  const duo: Snapshot = {
    ...state,
    layout: 'duo',
    count: 2,
    shots: state.shots.slice(0, 2),
    selected: 1,
  }
  expect(canSave(duo)).toBe(true)
  expect(canSave({ ...duo, layout: 'instant' })).toBe(false)
  expect(canSave({ ...duo, count: 1 })).toBe(false)
  const rendered = await show(duo)
  expect(screen.getByLabelText('Move left')).toBeTruthy()
  await rendered.unmount()
  await show({ ...duo, tab: 'layout' })
  await fireEvent.press(screen.getByText(/Preview print/))
  expect(screen.getByLabelText('Enlarge print').props.accessibilityValue.text).toContain(
    '421 × 1080 PNG',
  )
})

test.each([1, 3, 5])('timer selection sends %i seconds explicitly', async (n) => {
  await show({ stage: 'camera', count: 0 })
  await fireEvent.press(screen.getByLabelText('Timer, 3 seconds'))
  await fireEvent.press(screen.getByText(n === 1 ? '1 second' : n + ' seconds'))
  expect(send).toHaveBeenCalledWith('timer', String(n))
})

test('a paused capture preserves layout, count and resume action', async () => {
  await show({ stage: 'paused', count: 1, layout: 'duo', shots: [] })
  expect(screen.getByText('1 of 2 shots saved')).toBeTruthy()
  expect(screen.queryByText('Save image')).toBeNull()
  await fireEvent.press(screen.getByText('Resume'))
  expect(send).toHaveBeenCalledWith('resume')
})

test('Booth library stages all films, explains locked choices and never requests a pose', async () => {
  const { getBackdropPreviews } = jest.requireMock('./native')
  getBackdropPreviews.mockClear()
  await show({ stage: 'camera', count: 0, shots: [] })
  await fireEvent.press(screen.getByLabelText('Film library'))
  expect(screen.getAllByText('PRO').length).toBeGreaterThanOrEqual(6)
  await fireEvent.press(screen.getAllByLabelText('Honey, Pro').at(-1)!)
  expect(screen.getByText('Use Honey')).toBeEnabled()
  await fireEvent.press(screen.getByText('Cancel'))
  expect(send).not.toHaveBeenCalled()
  expect(getBackdropPreviews).not.toHaveBeenCalled()
  await fireEvent.press(screen.getByText('Velvet after capture'))
  expect(screen.getByText(/shoulder to shoulder/)).toBeTruthy()
})

test('compare, try sepia and cancel preserve the film, wall and selected shot', async () => {
  await show({ film: 'noir', wall: 'walnut', selected: 2 })
  await fireEvent.press(screen.getByText('Backdrop'))
  await fireEvent.press(screen.getByLabelText('Onyx'))
  await fireEvent.press(screen.getByText('Try sepia'))
  await fireEvent.press(screen.getByText('Compare'))
  const slider = screen.getByLabelText('Velvet versus Onyx')
  expect(slider.props.accessibilityValue.now).toBe(50)
  await fireEvent(slider, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } })
  expect(screen.getByLabelText('Velvet versus Onyx').props.accessibilityValue.now).toBe(60)
  await fireEvent.press(screen.getByText('Back to collection'))
  await fireEvent.press(screen.getByText('Undo sepia'))
  expect(screen.getByRole('header', { name: 'Onyx' }).props.accessibilityValue.text).toBe(
    'Noir film · Applies to all 3 shots',
  )
  await fireEvent.press(screen.getByLabelText('About backdrops'))
  expect(screen.getByText(/Shoot with your surroundings/)).toBeTruthy()
  await fireEvent.press(screen.getByText('Reset'))
  expect(screen.getByText('Use Velvet')).toBeEnabled()
  await fireEvent.press(screen.getByText('Cancel'))
  expect(send).not.toHaveBeenCalled()
  expect(screen.getByLabelText('Enlarge print').props.accessibilityValue.text).toBe(
    'Noir film · Walnut · Trio',
  )
})

test('locked walls are trial-only and Use commits both edits in a single command', async () => {
  await show({ film: 'noir' })
  await fireEvent.press(screen.getByText('Backdrop'))
  await fireEvent.press(screen.getByLabelText('Sunset, Pro'))
  expect(screen.getByText('Use Sunset')).toBeEnabled()
  await fireEvent.press(screen.getByText('Try sepia'))
  await fireEvent.press(screen.getByLabelText('Onyx'))
  await fireEvent.press(screen.getByText('Use Onyx'))
  expect(send.mock.calls).toEqual([['recipe', 'onyx:sepia']])
  expect(canSave({ ...state, wall: 'dots' })).toBe(false)
  expect(canSave({ ...state, film: 'linen' })).toBe(false)
})

test('the default compares against Walnut and a failed preview can be retried', async () => {
  const { getBackdropPreviews } = jest.requireMock('./native')
  await show({ shots: lightingShots(3, 1) })
  expect(screen.getByText(/Low light/)).toBeTruthy()
  getBackdropPreviews.mockRejectedValueOnce(new Error('storage'))
  await fireEvent.press(screen.getByText('Backdrop'))
  expect(screen.getByText('Use Velvet')).toBeDisabled()
  await fireEvent.press(screen.getByText('Retry previews'))
  await fireEvent.press(screen.getByText('Compare'))
  expect(screen.getByLabelText('Walnut versus Velvet')).toBeTruthy()
})

test('denial keeps ordered photos available without a camera retry', async () => {
  await show({ stage: 'denied', count: 0, shots: [], cameraAccess: 'Denied' })
  await fireEvent.press(screen.getByText('Choose photos'))
  expect(send.mock.calls).toEqual([['photos']])
})
test('one import requires another selection', async () => {
  await show({ stage: 'ordering', shots: state.shots.slice(0, 1) })
  expect(screen.getByText('Create strip')).toBeDisabled()
  await fireEvent.press(screen.getByText('Add photos'))
  expect(send).toHaveBeenCalledWith('photos', 'add')
})
test('imported Review offers Photos and Replace and retains extras', async () => {
  const draft = { ...state, imported: true, layout: 'duo' as const, selected: 2 }
  await show(draft)
  expect(screen.getByText('Extra 3')).toBeTruthy()
  expect(canSave(draft)).toBe(true)
  expect(screen.queryByText('Retake')).toBeNull()
  expect(screen.queryByText('Backdrop')).toBeNull()
  await fireEvent.press(screen.getByText('Replace'))
  expect(send).toHaveBeenCalledWith('photos', 'replace')
  await fireEvent.press(screen.getByText('Move left'))
  expect(send).toHaveBeenCalledWith('move')
})
test('Duo to Trio requires a new photo and explains how to fill the slot', async () => {
  await show({ layout: 'duo', count: 2, shots: state.shots.slice(0, 2) })
  await fireEvent.press(screen.getByText('Layout'))
  expect(screen.getByLabelText('Four, PRO')).toBeEnabled()
  await fireEvent.press(screen.getByLabelText('Trio, Capture 1'))
  expect(send).toHaveBeenCalledWith('layout', 'trio')
})
test('imported Studio keeps scenery and explains the Booth requirement', async () => {
  await show({ imported: true, tab: 'layout' })
  await fireEvent.press(screen.getByText('Backdrop'))
  expect(screen.getByText(/keep their original scenery/)).toBeTruthy()
  expect(screen.queryByText('Compare')).toBeNull()
})
test('Pro paper is a reversible preview, Ivory commits without changing other fields', async () => {
  await show({ tab: 'paper' })
  await fireEvent.press(screen.getByLabelText('Cherry, Pro'))
  expect(screen.queryByText(/Preview print/)).toBeNull()
  await fireEvent.press(screen.getByText('Back to my strip'))
  expect(send).not.toHaveBeenCalled()
  await fireEvent.press(screen.getByLabelText('Ivory'))
  expect(send).toHaveBeenCalledWith('edit', JSON.stringify({ ...defaults, paper: 'ivory' }))
})
test('caption, date and signature trial cannot be saved', async () => {
  await show({ tab: 'text' })
  await fireEvent.changeText(screen.getByLabelText('Caption'), 'In the booth')
  await fireEvent.press(screen.getByText('Date stamp'))
  expect(screen.getByText(state.dateLabel)).toBeTruthy()
  await fireEvent.press(screen.getByText('Clear'))
  await fireEvent.press(screen.getByText('Sinta signature'))
  expect(screen.queryByText(/Preview print/)).toBeNull()
  expect(send).not.toHaveBeenCalled()
  expect(canSave({ ...state, edits: { ...defaults, signature: false } })).toBe(false)
})
test('adjustments respond to accessibility and revert on exit', async () => {
  await show({ tab: 'adjust' })
  await fireEvent(screen.getByLabelText('Warmth'), 'accessibilityAction', {
    nativeEvent: { actionName: 'increment' },
  })
  expect(screen.getByLabelText('Warmth').props.accessibilityValue.now).toBe(1)
  await fireEvent.press(screen.getByText('Back to my strip'))
  expect(screen.getByLabelText('Warmth').props.accessibilityValue.now).toBe(0)
  expect(send).not.toHaveBeenCalled()
})

test.each(['Save image', 'Share print'])(
  '%s has continuous borders for both quality choices',
  async (label) => {
    await show({ tab: 'layout' })
    await fireEvent.press(screen.getByText('Preview print'))
    await fireEvent.press(screen.getByRole('button', { name: label }))
    function check(label: string, color: string) {
      const option = screen.getByLabelText(label)
      const style = StyleSheet.flatten(option.props.style)
      expect(style.borderWidth).toBe(1)
      expect(style.borderColor).toBe(color)
      expect(style.borderBottomColor).toBeUndefined()
    }
    check('Standard · 1080 px', '#A6231E')
    check('HD · 2160 px', '#D9CABB')
    await fireEvent.press(screen.getByText('HD · 2160 px'))
    check('HD · 2160 px', '#A6231E')
    check('Standard · 1080 px', '#D9CABB')
  },
)

test('Free can inspect HD and return to Standard without initiating an export', async () => {
  await show({ tab: 'paper' })
  await fireEvent.press(screen.getByText(/Preview print/))
  await fireEvent.press(screen.getByText('Save image'))
  await fireEvent.press(screen.getByText('HD · 2160 px'))
  expect(screen.getByText(/HD saves a 2160 px PNG/)).toBeTruthy()
  await fireEvent.press(screen.getByText('Unlock HD'))
  await fireEvent.press(await screen.findByText('Keep using Free'))
  await fireEvent.press(screen.getByText('Cancel'))
  expect(send).not.toHaveBeenCalled()
  await fireEvent.press(screen.getByLabelText('Share print'))
  await fireEvent.press(screen.getByText('Share standard'))
  expect(send).toHaveBeenCalledWith('share', 'standard')
})
test('used allowance opens the midnight timer on save and share', async () => {
  await show({ tab: 'paper', allowanceUsed: true })
  await fireEvent.press(screen.getByText(/Preview print/))
  await fireEvent.press(screen.getByText('Save image'))
  expect(screen.getByText(/Free export resets in/)).toBeTruthy()
  await fireEvent.press(screen.getByText('Done'))
  await fireEvent.press(screen.getByLabelText('Share print'))
  expect(screen.getByText('Today’s export is used')).toBeTruthy()
  expect(send).not.toHaveBeenCalled()
})
test('a missing local copy can be repaired without a second Photos request', async () => {
  await show({
    tab: 'layout',
    allowanceUsed: true,
    output: { ...state.output, status: 'repair', repairCount: 1 },
  })
  await fireEvent.press(screen.getByText('Retry local copy'))
  expect(send.mock.calls).toEqual([['repair']])
})
test('the collection toggle changes future copies independently of the draft', async () => {
  await show({ stage: 'settings' })
  await fireEvent.press(screen.getByText('Privacy & storage'))
  await fireEvent.press(screen.getByText('Keep copies in My prints'))
  expect(send).toHaveBeenCalledWith('copies')
  await fireEvent.press(screen.getByText('Manage my prints'))
  expect(send).toHaveBeenCalledWith('collection', 'open')
})
test('archive detail checks repeat export limits independently of the active recipe', async () => {
  await show({
    stage: 'settings',
    count: 0,
    shots: [],
    strip: '',
    output: {
      ...state.output,
      collection: true,
      selected: 'item',
      printCount: 1,
      prints: [
        {
          id: 'item',
          width: 421,
          height: 1080,
          layout: 'duo',
          film: 'sepia',
          paper: 'ivory',
          signed: true,
          premium: false,
          date: 1000,
          quality: 'standard',
          uri: 'file:///print.png',
          thumbnail: 'file:///thumb.png',
        },
      ],
    },
  })
  expect(screen.getByLabelText('Enlarge print').props.accessibilityValue.text).toContain(
    '421 × 1080',
  )
  await fireEvent.press(screen.getByText('Save image'))
  expect(screen.getByText(/Saving or sharing again/)).toBeTruthy()
  expect(screen.queryByText('HD · 2160 px')).toBeNull()
  await fireEvent.press(screen.getByText('Cancel'))
  expect(send).not.toHaveBeenCalled()
})

test('verified access applies a pending film once using the latest session', async () => {
  const store = {
    offer: async () => ({ status: 'available', price: '₱199.00' }),
    purchase: jest.fn(async () => 'purchased'),
  }
  jest.requireMock('./native').purchases.mockReturnValue(store)
  const rendered = await show({ tab: 'film' })
  await fireEvent.press(screen.getByText('Film library'))
  await fireEvent.press(screen.getByLabelText('Manila, Pro'))
  await fireEvent.press(screen.getByText('Use Manila'))
  await fireEvent.press(await screen.findByText('Unlock for ₱199.00 · Lifetime'))
  expect(store.purchase).toHaveBeenCalledTimes(1)
  expect(send).not.toHaveBeenCalled()
  jest.mocked(useSession).mockReturnValue({
    state: { ...state, tab: 'film', revision: 9, output: { ...state.output, pro: true } },
    send,
  })
  await rendered.rerender(<Booth />)
  await fireEvent.press(screen.getByText('Continue'))
  expect(send.mock.calls).toEqual([['film', 'manila']])
})
test('a cancelled purchase preserves Studio and the staged film', async () => {
  jest.requireMock('./native').purchases.mockReturnValue({
    offer: async () => ({ status: 'available', price: '$3.99' }),
    purchase: async () => 'cancelled',
  })
  await show({ tab: 'film' })
  await fireEvent.press(screen.getByText('Film library'))
  await fireEvent.press(screen.getByLabelText('Instant, Pro'))
  await fireEvent.press(screen.getByText('Use Instant'))
  await fireEvent.press(await screen.findByText('Unlock for $3.99 · Lifetime'))
  expect(screen.getByText('Use Instant')).toBeTruthy()
  expect(send).not.toHaveBeenCalled()
})
test('unavailable products suppress purchase and offer comparison and restore', async () => {
  await show({ stage: 'settings' })
  await fireEvent.press(screen.getByText('Upgrade to Pro'))
  expect(await screen.findByText('Pro unavailable')).toBeTruthy()
  expect(screen.queryByText(/Unlock for/)).toBeNull()
  await fireEvent.press(screen.getByText('Compare plans'))
  expect(screen.getByText('Exports per day')).toBeTruthy()
  await fireEvent.press(screen.getByText('Back'))
  await fireEvent.press(screen.getByText('Keep using Free'))
  expect(send).not.toHaveBeenCalled()
})
test('verified Pro can request HD with a premium layout and custom footer after a Free export', async () => {
  const pro: Snapshot = {
    ...state,
    tab: 'layout',
    layout: 'instant',
    film: 'honey',
    wall: 'dots',
    edits: { ...defaults, caption: 'My print', signature: false },
    output: { ...state.output, pro: true },
  }
  expect(canSave(pro)).toBe(true)
  await show(pro)
  await fireEvent.press(screen.getByText(/Preview print/))
  await fireEvent.press(screen.getByText('Save image'))
  await fireEvent.press(screen.getByText('HD · 2160 px'))
  await fireEvent.press(screen.getByText('Save HD'))
  expect(send.mock.calls).toEqual([['save', 'hd']])
})
test('revoked drafts require explicit conversion', async () => {
  await show({ restricted: true, stage: 'paused', film: 'honey' })
  expect(screen.getByText('Pro access changed')).toBeTruthy()
  expect(send).not.toHaveBeenCalled()
  await fireEvent.press(screen.getByText('Use Free options'))
  expect(send).toHaveBeenCalledWith('useFree')
})

test('delayed approval after leaving the offer never applies a previous trial', async () => {
  jest.requireMock('./native').purchases.mockReturnValue({
    offer: async () => ({ status: 'available', price: '$3.99' }),
    purchase: async () => 'pending',
  })
  const rendered = await show({ tab: 'paper' })
  await fireEvent.press(screen.getByLabelText('Cherry, Pro'))
  await fireEvent.press(screen.getByText('Unlock Sinta Pro'))
  await fireEvent.press(await screen.findByText('Unlock for $3.99 · Lifetime'))
  expect(await screen.findByText('Awaiting approval')).toBeTruthy()
  await fireEvent.press(screen.getByText('Keep using Free'))
  await fireEvent.press(screen.getByText('Back to my strip'))
  jest.mocked(useSession).mockReturnValue({
    state: { ...state, tab: 'paper', revision: 9, output: { ...state.output, pro: true } },
    send,
  })
  await rendered.rerender(<Booth />)
  expect(screen.queryByText('Continue')).toBeNull()
  expect(send).not.toHaveBeenCalled()
})
test('Restore only runs on request and no purchase found keeps Free available', async () => {
  const restore = jest.fn(async () => 'missing')
  jest.requireMock('./native').purchases.mockReturnValue({ restore })
  await show({ stage: 'settings' })
  expect(restore).not.toHaveBeenCalled()
  await fireEvent.press(screen.getByText('Restore purchases'))
  expect(await screen.findByText('No purchase found')).toBeTruthy()
  expect(restore).toHaveBeenCalledTimes(1)
  await fireEvent.press(screen.getByText('Keep using Free'))
  expect(screen.getByText('Sinta Free')).toBeTruthy()
})

test('Review uses separate selected and unselected shot faces and an italic next action', async () => {
  await show({ selected: 0 })
  expect(screen.getByText('Review shots')).toHaveStyle({
    fontFamily: 'Georgia',
    fontStyle: 'italic',
    fontSize: 27,
  })
  expect(screen.getByText('Shot 1')).toHaveStyle({
    fontFamily: 'PlayfairDisplay-BoldItalic',
    fontStyle: 'italic',
  })
  expect(screen.getByText('Shot 2')).toHaveStyle({
    fontFamily: 'PlayfairDisplay-Italic',
    fontStyle: 'italic',
  })
  expect(screen.getByText('Edit strip')).toHaveStyle({
    fontFamily: 'Georgia',
    fontStyle: 'italic',
    fontSize: 22,
  })
  expect(screen.getByText('Move right')).toHaveStyle({ fontFamily: 'DMSans-Regular' })
})

test('the Print action and recipe use their own reference styles', async () => {
  await show({ tab: 'layout', film: 'velvet' })
  await fireEvent.press(screen.getByText('Preview print'))
  expect(screen.getByText('Save image')).toHaveStyle({ fontFamily: 'DMSans-Bold', fontSize: 18 })
  expect(screen.getByText(/Velvet · Trio · Ink/)).toHaveStyle({
    fontFamily: 'PlayfairDisplay-Italic',
  })
  await fireEvent.press(screen.getByText('New session'))
  expect(screen.getByText('Start over?')).toBeTruthy()
  await fireEvent.press(screen.getByText('Keep editing'))
  expect(screen.getByText('Save image')).toBeTruthy()
  expect(send).not.toHaveBeenCalled()
})

test('the Booth flip control switches lenses and keeps the rounded film tiles', async () => {
  await show({ stage: 'camera', count: 0, mirror: true })
  expect(screen.getByTestId('film-swatch-velvet')).toHaveStyle({
    width: 66,
    height: 61,
    borderRadius: 9,
  })
  await fireEvent.press(screen.getByLabelText('Switch to rear camera'))
  expect(send.mock.calls).toEqual([['switchCamera']])
})
test('rear preview shows the hardware flash setting and can switch back', async () => {
  await show({
    stage: 'camera',
    count: 0,
    cameraPosition: 'rear',
    supportsRearFlash: true,
    flash: true,
    mirror: true,
  })
  expect(screen.getByLabelText('Live rear camera')).toBeTruthy()
  await fireEvent.press(screen.getByLabelText('Camera controls, flash on'))
  expect(screen.queryByText('Screen flash')).toBeNull()
  await fireEvent.press(screen.getByRole('switch', { name: 'Rear flash', checked: true }))
  expect(send).toHaveBeenCalledWith('flash')
  await fireEvent.press(screen.getByText('Done'))
  await fireEvent.press(screen.getByLabelText('Switch to front camera'))
  expect(send).toHaveBeenCalledWith('switchCamera')
})
test('rear flash is disabled on unsupported hardware', async () => {
  await show({ stage: 'settings', cameraPosition: 'rear', supportsRearFlash: false })
  expect(screen.getByRole('switch', { name: 'Rear flash' })).toBeDisabled()
  expect(screen.getByText(/Rear flash is unavailable/)).toBeTruthy()
})
test('the front camera keeps its screen flash control', async () => {
  await show({ stage: 'camera', count: 0 })
  await fireEvent.press(screen.getByLabelText('Camera controls, flash off'))
  await fireEvent.press(screen.getByText('Screen flash'))
  expect(send).toHaveBeenCalledWith('flash')
  expect(screen.queryByText('Rear flash')).toBeNull()
})
test('lens stays locked during countdown', async () => {
  await show({ stage: 'countdown', count: 0 })
  expect(screen.getByLabelText('Switch to rear camera')).toBeDisabled()
})
test('Settings keeps Mirror independent from lens selection', async () => {
  await show({ stage: 'settings', cameraPosition: 'rear' })
  await fireEvent.press(screen.getByText('Mirror shots'))
  expect(send.mock.calls).toEqual([['mirror']])
})
test('Remove watermark opens the offer without changing the current tab or signature', async () => {
  await show({ tab: 'layout' })
  await fireEvent.press(screen.getByText(/Remove watermark/))
  expect(await screen.findByText('Watermark removal')).toBeTruthy()
  await fireEvent.press(screen.getByText('Keep using Free'))
  expect(screen.getByText('Four')).toBeTruthy()
  expect(send).not.toHaveBeenCalled()
})

function lightingShots(count: number, mask: number) {
  return Array.from({ length: count }, (_, index) => ({
    id: 'id-' + index,
    uri: 'file:///fixture-' + index,
    lowLight: Boolean(mask & (1 << index)),
  }))
}

describe.each(['duo', 'instant', 'trio', 'four'] as const)('%s lighting', (layout) => {
  const count = layout === 'four' ? 4 : layout === 'trio' ? 3 : 2
  test.each(Array.from({ length: 1 << count }, (_, i) => i))('combination %i', async (mask) => {
    const shots = lightingShots(count, mask)
    await show({ layout, count, shots, output: { ...state.output, pro: true } })
    const affected: number[] = []
    for (const [i, shot] of shots.entries()) {
      if (shot.lowLight) affected.push(i + 1)
      const thumb = screen.getByRole('button', { name: 'Shot ' + (i + 1) })
      expect(thumb.props.accessibilityValue?.text).toBe(shot.lowLight ? 'Low light' : undefined)
    }
    if (affected.length === 0) {
      expect(screen.queryByText('Tips')).toBeNull()
      return
    }
    const last = affected[affected.length - 1]!
    const description =
      affected.length === count
        ? 'all shots'
        : affected.length === 1
          ? 'shot ' + last
          : 'shots ' + affected.slice(0, -1).join(', ') + ' and ' + last
    await fireEvent.press(screen.getByLabelText('Low light in ' + description + ', Tips'))
    expect(screen.getByText('Low light in shot ' + affected[0])).toBeTruthy()
    if (affected.length > 1) {
      for (const n of affected) {
        await fireEvent.press(screen.getByRole('button', { name: 'Shot ' + n }))
        expect(screen.getByText('Retake shot ' + n)).toBeTruthy()
      }
    }
    await fireEvent.press(screen.getByText('Keep shot ' + last))
    expect(send.mock.calls).toEqual([['keepLighting', 'id-' + (last - 1)]])
  })
})

test('Tips opens on the selected dim shot and retakes another by ID without moving selection', async () => {
  await show({ shots: lightingShots(3, 5), selected: 2 })
  await fireEvent.press(screen.getByText('Tips'))
  expect(screen.getByText('Low light in shot 3')).toBeTruthy()
  await fireEvent.press(screen.getByText('Screen flash'))
  await fireEvent.press(screen.getByText('Shot 1'))
  await fireEvent.press(screen.getByText('Retake shot 1'))
  expect(send.mock.calls).toEqual([['flash'], ['retake', 'id-0']])
})

test('imported photos never suggest a camera retake', async () => {
  await show({ imported: true, shots: lightingShots(3, 7) })
  expect(screen.queryByText('Tips')).toBeNull()
})

test.each(['front', 'rear'] as const)(
  'Booth offers one tap to enable %s flash',
  async (cameraPosition) => {
    await show({ stage: 'camera', cameraPosition, supportsRearFlash: true, lowLight: true })
    await fireEvent.press(screen.getByText('Low light · Turn on flash'))
    expect(send.mock.calls).toEqual([['flash']])
  },
)

test.each([
  { stage: 'camera', lowLight: false },
  { stage: 'camera', lowLight: true, flash: true },
  { stage: 'camera', lowLight: true, cameraPosition: 'rear', supportsRearFlash: false },
  { stage: 'countdown', lowLight: true },
] satisfies Partial<Snapshot>[])('Booth hides unavailable shortcuts %#', async (props) => {
  await show(props)
  expect(screen.queryByText('Low light · Turn on flash')).toBeNull()
})

test.each([false, true])('Tips respects rear flash availability %s', async (supportsRearFlash) => {
  await show({ cameraPosition: 'rear', supportsRearFlash, shots: lightingShots(3, 2) })
  await fireEvent.press(screen.getByText('Tips'))
  expect(screen.queryByText('Screen flash')).toBeNull()
  expect(!!screen.queryByText('Rear flash')).toBe(supportsRearFlash)
})

test.each([false, true])(
  'fast capture finishes the reveal before Review (Reduce Motion %s)',
  async (reduce) => {
    const setting = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(reduce)
    let finish: ((result: { finished: boolean }) => void) | undefined
    const timing = jest.spyOn(Animated, 'timing').mockImplementation(() => ({
      start: (callback) => {
        finish = callback
      },
      stop: jest.fn(),
      reset: jest.fn(),
    }))
    try {
      await show({
        captureReveal: true,
        proof: 'file:///natural',
        reveal: 'file:///developed',
        total: 3,
        done: 3,
      })
      if (reduce) {
        expect(timing).not.toHaveBeenCalled()
      } else {
        expect(screen.getByText('Developing…')).toBeTruthy()
        expect(screen.queryByText('Review shots')).toBeNull()
        expect(timing).toHaveBeenCalledWith(
          expect.anything(),
          expect.objectContaining({ duration: 2200, toValue: 1 }),
        )
        await act(async () => {
          finish?.({ finished: true })
        })
      }
      expect(screen.getByText('Review shots')).toBeTruthy()
      expect(send).not.toHaveBeenCalled()
    } finally {
      timing.mockRestore()
      setting.mockRestore()
    }
  },
)
