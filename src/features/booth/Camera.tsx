import { useEffect, useState } from 'react'
import {
  AccessibilityInfo,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { FilmRail } from './Looks'
import { LightHint } from './Lighting'
import { type Film, layouts, walls } from '../../domain/catalog'
import { Glyph, type Drawing, Tag } from '../../ui/Artwork'
import { color, font, type } from '../../theme/tokens'
import { useSheet } from '../../ui/Controls'
import { BoothSheet, type Panel } from './Controls'
import { Surface, SymbolView } from './native'
import type { ScreenProps } from './session'

function Icon({
  label,
  symbol,
  text,
  onPress,
  disabled,
}: {
  label: string
  symbol: Drawing | 'trash' | 'xmark' | 'films'
  text?: string
  onPress: (event: GestureResponderEvent) => void
  disabled?: boolean
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.icon,
        (symbol === 'films' || symbol === 'strip') && s.pill,
        (symbol === 'flip' || symbol === 'pic' || symbol === 'xmark' || symbol === 'trash') &&
          s.round,
        (pressed || disabled) && s.dim,
      ]}
    >
      {symbol === 'trash' || symbol === 'xmark' ? (
        <SymbolView symbol={symbol} style={s.glyph} accessible={false} />
      ) : (
        symbol !== 'films' && <Glyph name={symbol} />
      )}
      {text && (
        <Text
          style={[
            s.mini,
            symbol === 'timer' && { fontSize: 16 },
            symbol === 'strip' && { fontSize: 13 },
          ]}
        >
          {text}
        </Text>
      )}
    </Pressable>
  )
}

export function Camera({ state, send, discard }: ScreenProps & { discard: () => void }) {
  const { width, height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const sheet = useSheet<Panel>()
  const [initial, setInitial] = useState<Film>()
  const shooting = state.stage === 'countdown'
  const rear = state.cameraPosition === 'rear'
  const flash = state.flash && (!rear || state.supportsRearFlash)
  const fixed = shooting || state.replacing || state.count > 0
  const layout = layouts[state.layout]
  const available = height - insets.top - insets.bottom
  const cameraHeight = Math.min(((width - 24) * 4) / 3, Math.max(280, available - 288))
  const label = shooting
    ? 'Stop capture'
    : state.replacing
      ? state.adding
        ? 'Capture missing shot'
        : 'Capture replacement'
      : 'Start ' + layout.name
  useEffect(() => {
    if (shooting && state.seconds) {
      AccessibilityInfo.announceForAccessibility(
        'Shot ' + (state.slot + 1) + ' of ' + layout.shots + ', ' + state.seconds,
      )
    }
  }, [shooting, state.seconds, state.slot, layout.shots])
  return (
    <ScrollView contentContainerStyle={s.page} bounces={false}>
      <View style={s.header}>
        <View style={s.side}>
          <Icon
            symbol={flash ? 'flash' : 'flashOff'}
            label={'Camera controls, flash ' + (flash ? 'on' : 'off')}
            onPress={sheet.show('controls')}
            disabled={shooting}
          />
        </View>
        <Text style={s.brand}>Sinta</Text>
        <View style={[s.side, s.right]}>
          <Icon
            symbol="timer"
            text={state.timer + 's'}
            label={'Timer, ' + state.timer + ' seconds'}
            disabled={shooting}
            onPress={sheet.show('timer')}
          />
        </View>
      </View>
      <View style={[s.frame, { width: width - 24, height: cameraHeight }]}>
        <Surface
          index={-1}
          style={StyleSheet.absoluteFill}
          accessible
          accessibilityLabel={rear ? 'Live rear camera' : 'Live front camera'}
        />
        {!shooting && !state.replacing && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Settings"
            style={s.badge}
            onPress={() => send('settings')}
          >
            <Tag dark pro={state.output.pro} />
          </Pressable>
        )}
        <LightHint state={state} send={send} />
        {shooting && <Text style={s.countdown}>{state.seconds || '•'}</Text>}
        <View style={s.hint}>
          {shooting || state.replacing ? (
            <Text style={s.hintText}>
              Shot {state.slot + 1} / {layout.shots}
            </Text>
          ) : (
            <Icon
              symbol="strip"
              label={'Choose layout, ' + layout.name}
              text={layout.name}
              disabled={fixed}
              onPress={sheet.show('layout')}
            />
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityHint="Show framing tips"
            disabled={shooting}
            onPress={sheet.show('framing')}
            style={s.icon}
          >
            <Glyph name="curtain" size={17} />
            <Text style={s.hintText}>{walls[state.wall].name} after capture</Text>
          </Pressable>
          {!fixed && (
            <Icon
              symbol="films"
              text="Films"
              label="Film library"
              onPress={(event) => {
                setInitial(undefined)
                sheet.show('film')(event)
              }}
            />
          )}
        </View>
      </View>
      <FilmRail
        state={state}
        send={send}
        disabled={fixed}
        open={(id, event) => {
          setInitial(id)
          sheet.show('film')(event)
        }}
      />
      {!!state.message && (
        <Text accessibilityRole="alert" style={s.mini}>
          {state.message}
        </Text>
      )}
      <View style={[s.header, s.footer]}>
        <View style={s.side}>
          {state.replacing ? (
            <Icon
              symbol="xmark"
              label={state.adding ? 'Cancel new shot' : 'Cancel retake'}
              onPress={() => send('cancel')}
            />
          ) : state.count > 0 && !shooting ? (
            <Icon symbol="trash" label="Discard session" onPress={discard} />
          ) : !shooting ? (
            <Icon symbol="pic" label="Choose photos" onPress={() => send('photos')} />
          ) : (
            <Text
              accessibilityLabel={state.count + ' of ' + layout.shots + ' shots saved'}
              style={s.mini}
            >
              {state.count} / {layout.shots}
            </Text>
          )}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={() => send(shooting ? 'stop' : 'start')}
          style={({ pressed }) => [s.shutter, shooting && { borderWidth: 0 }, pressed && s.dim]}
        >
          <View style={shooting ? s.stop : s.capture} />
        </Pressable>
        <View style={[s.side, s.right]}>
          <Icon
            symbol="flip"
            label={rear ? 'Switch to front camera' : 'Switch to rear camera'}
            onPress={() => send('switchCamera')}
            disabled={shooting}
          />
        </View>
      </View>
      <BoothSheet initial={initial} sheet={sheet} state={state} send={send} />
    </ScrollView>
  )
}

const s = StyleSheet.create({
  page: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingHorizontal: 12,
    paddingBottom: 6,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    minHeight: 62,
    paddingHorizontal: 4,
  },
  footer: { marginTop: 23, paddingHorizontal: 29 },
  pill: { paddingHorizontal: 12, backgroundColor: '#21151088', borderRadius: 24 },
  round: { width: 50, height: 50, backgroundColor: '#FFFFFF12', borderRadius: 25 },
  brand: {
    ...type.display,
    letterSpacing: -2,
    marginTop: -8,
    paddingHorizontal: 5,
    fontSize: 38,
    color: color.cream,
    textAlign: 'center',
  },
  mini: { fontFamily: font.normal, fontSize: 14, color: color.cream, textAlign: 'center' },

  frame: {
    marginTop: 5,
    marginBottom: 18,
    borderRadius: 20,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#302925',
  },
  badge: {
    position: 'absolute',
    top: 10,
    left: 16,
    minHeight: 44,
    justifyContent: 'center',
  },
  countdown: {
    ...type.display,
    position: 'absolute',
    top: '30%',
    fontSize: 100,
    color: color.cream,
    textShadowColor: '#0008',
    textShadowRadius: 10,
  },
  hint: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundImage: 'linear-gradient(180deg, #10060400, #100604C9)',
    paddingTop: 50,
    paddingHorizontal: 14,
    paddingBottom: 14,
    minHeight: 48,
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  hintText: { fontFamily: font.normal, fontSize: 13, color: color.cream },
  shutter: {
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 3,
    borderColor: color.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  capture: { width: 66, height: 66, borderRadius: 33, backgroundColor: '#FFF6E4' },
  stop: { width: 54, height: 54, borderRadius: 25, backgroundColor: '#F24632' },

  icon: {
    flexDirection: 'row',
    gap: 5,
    minHeight: 44,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyph: { width: 23, height: 23 },
  side: { flex: 1, alignItems: 'flex-start', paddingHorizontal: 4 },
  right: { alignItems: 'flex-end' },
  dim: { opacity: 0.48 },
})
