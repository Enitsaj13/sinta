import { render, fireEvent, screen } from '@testing-library/react-native'
import { walls } from '../../domain/catalog'
import Booth from './Booth'
import { useSession } from './native'
import { canSave, latest, progress, type Snapshot } from './session'

jest.mock('./native', () => ({ useSession: jest.fn(), Surface: 'View' }))
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: 'View',
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}))
const state: Snapshot = {
  revision: 8,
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
  done: 3,
  total: 3,
  proof: '',
  reveal: '',
  message: '',
  strip: 'file:///strip.png',
  shots: ['b', 'a', 'c'].map((id) => ({ id, uri: 'file:///' + id })),
  allowanceUsed: false,
  loaded: true,
  requests: {},
}
const send = jest.fn()
beforeEach(() => {
  send.mockClear()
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
test('cancelling a pending backdrop leaves the recipe unchanged', async () => {
  await show()
  await fireEvent.press(screen.getByText('Backdrop'))
  await fireEvent.press(screen.getByText('Walnut'))
  await fireEvent.press(screen.getByText('Cancel'))
  expect(send).not.toHaveBeenCalled()
  await fireEvent.press(screen.getByText('Film'))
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
  await show()
  await fireEvent.press(screen.getByText(/Preview print/))
  expect(screen.getByText(/361 × 1080 PNG/)).toBeTruthy()
  expect(send).not.toHaveBeenCalled()
  await fireEvent.press(screen.getByText('Save image'))
  expect(send).toHaveBeenCalledWith('save')
})

test('Photos denial keeps Settings on the print screen and preserves Review', async () => {
  await show({ message: 'Allow access in Settings.' })
  await fireEvent.press(screen.getByText(/Preview print/))
  expect(screen.getByText('Open Settings')).toBeTruthy()
  await fireEvent.press(screen.getByLabelText('Back to Review'))
  expect(screen.queryByText('Open Settings')).toBeNull()
  expect(screen.getByText('Shot 3')).toBeTruthy()
  expect(send).not.toHaveBeenCalled()
})
