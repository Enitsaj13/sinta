import { Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native'
import { color, font, type } from '../../theme/tokens'
import { Action, Row, Sheet, ui } from '../../ui/Controls'
import { Glyph } from '../../ui/Artwork'
import { SymbolView } from './native'
import type { ScreenProps, Snapshot } from './session'

export function affectedShots(state: Snapshot) {
  if (state.imported) return []
  return state.shots.flatMap((shot, index) =>
    shot.lowLight ? [{ id: shot.id, number: index + 1 }] : [],
  )
}

type Affected = ReturnType<typeof affectedShots>

export function lightSummary(shots: Affected, count: number) {
  if (!shots.length) return ''
  if (shots.length === count) return 'Low light in all shots'
  if (shots.length === 1) return 'Low light in shot ' + shots[0]!.number
  const numbers = shots.map((shot) => shot.number)
  return 'Low light in shots ' + numbers.slice(0, -1).join(', ') + ' and ' + numbers.at(-1)
}

function Sun({ dark = false }: { dark?: boolean }) {
  return <SymbolView symbol="sun.max" dark={dark} accessible={false} style={s.sun} />
}

export function LightHint({ state, send }: ScreenProps) {
  if (!state.lowLight || state.stage !== 'camera' || state.flash) return null
  const rear = state.cameraPosition === 'rear'
  const available = !rear || state.supportsRearFlash
  return (
    <Pressable
      style={s.shortcut}
      disabled={!available}
      accessibilityRole={available ? 'button' : 'text'}
      accessibilityLabel={
        available
          ? 'Low light, turn on ' + (rear ? 'rear flash' : 'screen flash')
          : 'Low light, face a window'
      }
      onPress={() => send('flash')}
    >
      <View style={s.pill}>
        <Sun />
        <Text style={s.hint}>Low light · {available ? 'Turn on flash' : 'Face a window'}</Text>
      </View>
    </Pressable>
  )
}

export function LightBadge() {
  return (
    <View style={s.badge} pointerEvents="none">
      <Sun />
    </View>
  )
}

export function LightWarning({
  summary,
  open,
}: {
  summary: string
  open: (event: GestureResponderEvent) => void
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={summary + ', Tips'}
      onPress={open}
      style={({ pressed }) => [s.banner, pressed && ui.dim]}
    >
      <Sun dark />
      <Text style={s.summary}>{summary}</Text>
      <Text style={s.tips}>Tips</Text>
      <Glyph name="next" tint={color.primary} size={13} />
    </Pressable>
  )
}

type TipsProps = ScreenProps & {
  affected: Affected
  selectedID: string
  select: (id: string) => void
  close: () => void
  restore: () => void
}

export function LightTips({
  state,
  send,
  affected,
  selectedID,
  select,
  close,
  restore,
}: TipsProps) {
  const shot = affected.find(({ id }) => id === selectedID) ?? affected[0]
  const rear = state.cameraPosition === 'rear'
  const flash = rear ? 'Rear flash' : 'Screen flash'
  const supported = !rear || state.supportsRearFlash
  const tip =
    supported && !state.flash
      ? 'Face a window or turn on ' + flash.toLowerCase() + ' for clearer edges.'
      : 'Face a window or move closer to a light for clearer edges.'
  return (
    <Sheet
      title={shot ? 'Low light in shot ' + shot.number : 'Low light'}
      titleStyle={{ ...type.title, fontWeight: '400' }}
      visible={!!selectedID && !!shot}
      close={close}
      restore={restore}
      copy={tip + ' You can also keep the photo as it is.'}
    >
      {shot && (
        <>
          {affected.length > 1 && (
            <View style={s.choices}>
              {affected.map(({ id, number }) => (
                <Pressable
                  key={id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: id === shot.id }}
                  style={[s.choice, id === shot.id && ui.picked]}
                  onPress={() => select(id)}
                >
                  <Text style={[s.choiceLabel, id === shot.id && ui.selected]}>Shot {number}</Text>
                </Pressable>
              ))}
            </View>
          )}
          {supported && <Row label={flash} toggle={state.flash} onPress={() => send('flash')} />}
          <Action
            label={'Retake shot ' + shot.number}
            onPress={() => {
              close()
              send('retake', shot.id)
            }}
          />
          <Action
            quiet
            label={'Keep shot ' + shot.number}
            onPress={() => {
              close()
              send('keepLighting', shot.id)
            }}
          />
        </>
      )}
    </Sheet>
  )
}

const s = StyleSheet.create({
  sun: { width: 17, height: 17 },
  shortcut: {
    position: 'absolute',
    top: 10,
    right: 14,
    maxWidth: '70%',
    minHeight: 44,
    justifyContent: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#25180CCD',
    borderRadius: 22,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  hint: { fontFamily: font.normal, fontSize: 13, color: color.cream, flexShrink: 1 },
  badge: {
    position: 'absolute',
    top: 6,
    left: 6,
    padding: 3,
    borderRadius: 12,
    backgroundColor: '#29190DCC',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginHorizontal: 22,
    minHeight: 44,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#F3E6D3',
    borderRadius: 12,
    marginBottom: 12,
  },
  summary: { flex: 1, fontFamily: font.normal, color: '#614528', fontSize: 14 },
  tips: { fontFamily: font.bold, color: color.primary, fontSize: 14 },
  choices: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginVertical: 5 },
  choice: {
    flex: 1,
    minWidth: 68,
    minHeight: 44,
    borderRadius: 23,
    borderWidth: 1,
    borderColor: '#D9CABB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceLabel: { fontFamily: font.normal, fontSize: 14, color: color.ink },
})
