import { useUpgrade } from './Membership'
import { View } from 'react-native'
import { type Film, layoutOrder, layouts, permitted, timers } from '../../domain/catalog'
import { Choice, Diagram, choices } from './Choices'
import { FilmLibrary } from './Looks'
import { Action, Row, Sheet, ui, useSheet } from '../../ui/Controls'
import type { ScreenProps } from './session'

const sheets = {
  timer: ['Countdown', 'Choose how long to hold each pose.'],
  controls: ['Camera controls', 'Use the screen as a soft light for selfies.'],
  layout: ['Choose a layout', 'The number of shots follows your layout.'],
  film: ['Film library', 'Choose the look for this session.'],
  framing: [
    'In the frame',
    'Leave a little space above your hair. For two people, sit shoulder to shoulder with both faces in view. Face a window or try flash in low light.',
  ],
} as const
export type Panel = keyof typeof sheets

export function rearFlashHint(supported: boolean) {
  return supported
    ? 'Rear flash fires with each photo. Mirroring applies only to selfies.'
    : 'Rear flash is unavailable on this camera. Mirroring applies only to selfies.'
}

export function Switches({ state, send }: ScreenProps) {
  const rear = state.cameraPosition === 'rear'
  const unavailable = rear && !state.supportsRearFlash
  return (
    <>
      <Row
        label={rear ? 'Rear flash' : 'Screen flash'}
        toggle={!unavailable && state.flash}
        disabled={unavailable}
        onPress={() => send('flash')}
      />
      <Row
        label="Mirror shots"
        toggle={state.mirror}
        disabled={state.replacing}
        onPress={() => send('mirror')}
      />
    </>
  )
}

export function BoothSheet({
  state,
  send,
  sheet,
  initial,
}: ScreenProps & { initial?: Film; sheet: ReturnType<typeof useSheet<Panel>> }) {
  const upgrade = useUpgrade({ state, send })
  const { page, close, restore } = sheet
  const [title, description] = sheets[page ?? 'timer']
  const copy =
    page === 'controls' && state.cameraPosition === 'rear'
      ? rearFlashHint(state.supportsRearFlash)
      : description
  return (
    <Sheet title={title} copy={copy} visible={page !== null} close={close} restore={restore}>
      {page === 'film' ? (
        <FilmLibrary state={state} send={send} initial={initial} close={close} />
      ) : (
        <>
          <View style={ui.group}>
            {page === 'timer' &&
              timers.map((n) => (
                <Row
                  key={n}
                  label={n === 1 ? '1 second' : n + ' seconds'}
                  selected={state.timer === n}
                  onPress={() => {
                    send('timer', String(n))
                    close()
                  }}
                />
              ))}
            {page === 'layout' && (
              <View style={[choices.row, choices.inSheet]}>
                {layoutOrder.map((id) => {
                  const option = layouts[id]
                  const locked = !permitted(option, state.output.pro ? 'pro' : 'free')
                  return (
                    <Choice
                      key={id}
                      name={option.name}
                      locked={locked}
                      label={option.name + ' · ' + option.shots + ' shots'}
                      selected={id === state.layout}
                      press={() => {
                        if (locked)
                          upgrade.show(option.name + ' layout', (next) => {
                            next('layout', id)
                            close()
                          })
                        else {
                          send('layout', id)
                          close()
                        }
                      }}
                    >
                      <Diagram id={id} />
                    </Choice>
                  )
                })}
              </View>
            )}
            {page === 'controls' && <Switches state={state} send={send} />}
          </View>
          <Action label="Done" onPress={close} />
        </>
      )}
      {upgrade.dialog}
    </Sheet>
  )
}
