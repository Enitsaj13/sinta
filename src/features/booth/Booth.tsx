import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import {
  AccessibilityInfo,
  Alert,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { films, trialFilms, walls } from '../../domain/catalog'
import { color, font } from '../../theme/tokens'
import { Surface, useSession } from './native'
import { progress, type ScreenProps, type Send } from './session'
import { Review } from './Review'

export function confirmDiscard(send: Send) {
  Alert.alert('Discard this session?', 'Your shots and edits will be removed from Sinta.', [
    { text: 'Keep editing', style: 'cancel' },
    { text: 'Discard', style: 'destructive', onPress: () => send('discard') },
  ])
}
export default function Booth() {
  const { state, send } = useSession()

  const body = () => {
    if (!state)
      return (
        <View style={s.center}>
          <Text style={s.brand}>Sinta</Text>
        </View>
      )
    const props = { state, send }
    switch (state.stage) {
      case 'camera':
      case 'countdown':
        return <Camera {...props} />
      case 'developing':
        return <Developing {...props} />
      case 'review':
      case 'saving':
      case 'saved':
        return <Review {...props} onDiscard={() => confirmDiscard(send)} />
      case 'paused':
      case 'denied':
      case 'unavailable':
      case 'failed':
        return <Recovery {...props} />
      default:
        return state.stage satisfies never
    }
  }
  if (state && ['review', 'saving', 'saved'].includes(state.stage)) return body()
  return (
    <SafeAreaView style={[s.fill, { backgroundColor: color.booth }]}>
      <StatusBar style="light" />
      {body()}
    </SafeAreaView>
  )
}

function Camera({ state, send }: ScreenProps) {
  const { width, height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const shooting = state.stage === 'countdown'
  const cameraWidth = Math.min(
    width - 24,
    Math.max(210, (height - insets.top - insets.bottom - 263) * 0.75),
  )
  const label = shooting ? 'Stop capture' : state.replacing ? 'Capture replacement' : 'Start Trio'
  useEffect(() => {
    if (shooting && state.seconds)
      AccessibilityInfo.announceForAccessibility('Shot ' + (state.slot + 1) + ', ' + state.seconds)
  }, [shooting, state.seconds, state.slot])
  return (
    <ScrollView contentContainerStyle={s.page} bounces={false}>
      <View style={s.header}>
        {state.replacing ? (
          <Button label="Cancel" onPress={() => send('cancel')} />
        ) : state.count > 0 && !shooting ? (
          <Button label="Discard" onPress={() => confirmDiscard(send)} />
        ) : (
          <Text style={s.mini}>Flash off</Text>
        )}
        <Text style={s.brand}>Sinta</Text>
        <Button
          label={state.timer + 's'}
          hint="Change timer"
          disabled={shooting}
          onPress={() => send('timer')}
        />
      </View>
      <View style={[s.frame, { width: cameraWidth }]}>
        <Surface
          index={-1}
          style={StyleSheet.absoluteFill}
          accessible
          accessibilityLabel="Live front camera"
        />
        <View style={s.badge}>
          <Text style={s.badgeText}>FREE</Text>
        </View>
        {shooting && <Text style={s.countdown}>{state.seconds || '•'}</Text>}
        <View style={s.hint}>
          <Text style={s.hintText}>
            {shooting || state.replacing ? 'Shot ' + (state.slot + 1) + ' / 3' : 'Trio'}
          </Text>
          <Text style={s.hintText}>
            {state.replacing ? walls[state.wall].name : 'Velvet'} after capture
          </Text>
        </View>
      </View>
      <View style={s.row}>
        {trialFilms.map((film, index) => (
          <Pressable
            key={film}
            accessibilityRole="button"
            accessibilityState={{ selected: film === state.film }}
            disabled={shooting || state.replacing}
            onPress={() => send('film', film)}
            style={s.tile}
          >
            <View style={[s.thumb, film === state.film && s.active]}>
              <Surface index={index} style={s.fill} />
            </View>
            <Text style={[s.mini, film === state.film && s.bold]}>{films[film].name}</Text>
          </Pressable>
        ))}
      </View>
      {!!state.message && <Text style={s.copy}>{state.message}</Text>}
      <View style={s.header}>
        <Text style={s.mini}>{state.replacing ? 'Retake' : state.count + ' / 3'}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={() => send(shooting ? 'stop' : 'start')}
          style={({ pressed }) => [s.shutter, pressed && { opacity: 0.65 }]}
        >
          <View style={shooting ? s.stop : s.capture} />
        </Pressable>
        <Button
          label={state.mirror ? 'Mirror on' : 'Mirror off'}
          onPress={() => send('mirror')}
          disabled={shooting || state.replacing}
        />
      </View>
    </ScrollView>
  )
}

function Developing({ state, send }: ScreenProps) {
  const [reduce, setReduce] = useState(true)
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduce)
    const event = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce)
    return () => event.remove()
  }, [])
  const fraction = progress(state)
  const copy =
    'Applying ' + walls[state.wall].name + ' to ' + (state.replacing ? 'your retake' : '3 shots')
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility('Developing, ' + state.done + ' of ' + state.total)
  }, [state.done, state.total])
  const width = Math.min(265, useWindowDimensions().width - 80)
  const height = ((width - 14) * 4) / 3
  return (
    <ScrollView contentContainerStyle={s.center}>
      <Text style={s.brand}>Sinta</Text>
      <View style={[s.proof, { width }]}>
        <View style={{ height, backgroundColor: color.booth }}>
          {state.proof ? (
            <Image style={StyleSheet.absoluteFill} source={{ uri: state.proof }} />
          ) : (
            <Text style={s.brand}>Sinta</Text>
          )}
          {!!state.reveal && (
            <View style={{ overflow: 'hidden', height: height * (reduce ? 1 : fraction) }}>
              <Image source={{ uri: state.reveal }} style={{ height, width: width - 14 }} />
            </View>
          )}
        </View>
      </View>
      <Text style={s.title}>Developing…</Text>
      <Text style={s.copy}>{copy}</Text>
      {state.replacing && <Button label="Cancel retake" onPress={() => send('cancel')} />}
      <View
        style={s.track}
        accessibilityRole="progressbar"
        accessible
        accessibilityLabel={copy}
        accessibilityValue={{ min: 0, max: state.total, now: state.done }}
      >
        <View style={[s.bar, { width: 166 * fraction }]} />
      </View>
    </ScrollView>
  )
}

function Recovery({ state, send }: ScreenProps) {
  const failed = state.stage === 'failed'
  const paused = state.stage === 'paused'
  const denied = state.stage === 'denied'
  const title = failed
    ? 'Shot ' + (state.slot + 1) + ' needs help'
    : paused
      ? 'Session paused'
      : denied
        ? 'Camera access'
        : state.loaded
          ? 'Camera unavailable'
          : 'Session unavailable'
  return (
    <ScrollView contentContainerStyle={s.center}>
      <Text style={s.brand}>Sinta</Text>
      <Text accessibilityRole="header" style={s.title}>
        {title}
      </Text>
      <Text style={s.copy}>{state.message || state.count + ' of 3 shots saved'}</Text>
      {denied && <Button label="Open Settings" onPress={() => void Linking.openSettings()} />}
      <Button
        primary
        label={paused ? 'Resume' : 'Retry'}
        onPress={() => send(paused ? 'resume' : 'retry')}
      />
      {failed && <Button label="Retake shot" onPress={() => send('retake')} />}
      {state.replacing ? (
        <Button label="Cancel retake" onPress={() => send('cancel')} />
      ) : (
        (failed || paused) && <Button label="Discard session" onPress={() => confirmDiscard(send)} />
      )}
    </ScrollView>
  )
}

function Button({
  label,
  onPress,
  disabled,
  primary,
  hint,
}: {
  label: string
  onPress: () => void
  disabled?: boolean
  primary?: boolean
  hint?: string
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={hint}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        primary && s.primary,
        (disabled || pressed) && { opacity: 0.55 },
      ]}
    >
      <Text style={primary ? s.primaryLabel : s.mini}>{label}</Text>
    </Pressable>
  )
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  page: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingHorizontal: 12,
    gap: 8,
    paddingBottom: 8,
  },
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 8,
  },
  brand: { fontFamily: font.logo, fontSize: 36, color: color.cream, textAlign: 'center' },
  mini: { fontFamily: font.normal, fontSize: 14, color: color.cream, textAlign: 'center', minWidth: 68 },
  bold: { fontFamily: font.bold, color: color.blush },
  button: { minWidth: 68, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  primary: {
    backgroundColor: color.primary,
    borderRadius: 28,
    paddingHorizontal: 40,
    minHeight: 54,
    marginTop: 14,
  },
  primaryLabel: { fontFamily: font.heading, fontSize: 22, color: color.white },
  frame: {
    aspectRatio: 3 / 4,
    borderRadius: 22,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#302925',
  },
  badge: {
    position: 'absolute',
    top: 14,
    left: 14,
    borderRadius: 18,
    backgroundColor: '#18161499',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  badgeText: { fontSize: 11, fontFamily: font.bold, color: color.white, letterSpacing: 1.5 },
  countdown: {
    fontFamily: font.heading,
    fontSize: 108,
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
    backgroundColor: '#18161466',
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexWrap: 'wrap',
  },
  hintText: { fontFamily: font.normal, fontSize: 13, color: color.cream },
  row: { flexDirection: 'row', gap: 16, alignItems: 'center', justifyContent: 'center' },
  tile: { alignItems: 'center', gap: 4, minHeight: 72 },
  thumb: {
    width: 62,
    height: 62,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: 'transparent',
    overflow: 'hidden',
  },
  active: { borderColor: color.blush },
  shutter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 2,
    borderColor: color.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  capture: { width: 62, height: 62, borderRadius: 31, backgroundColor: color.cream },
  stop: { width: 30, height: 30, borderRadius: 6, backgroundColor: color.primary },
  title: {
    fontFamily: font.heading,
    fontSize: 34,
    color: color.cream,
    marginTop: 16,
    textAlign: 'center',
  },
  copy: { fontFamily: font.normal, fontSize: 16, color: '#ECDCC8', textAlign: 'center' },
  proof: {
    backgroundColor: '#FFF4DF',
    marginVertical: 26,
    padding: 7,
    paddingBottom: 29,
    transform: [{ rotate: '-3deg' }],
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 8 },
  },
  track: { height: 3, width: 166, borderRadius: 8, backgroundColor: '#FFFFFF22', marginTop: 14 },
  bar: { height: 3, backgroundColor: color.blush },
})
