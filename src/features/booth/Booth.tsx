import { Collection } from './Print'
import { ChangedAccess } from './Membership'
import { ImportOrder } from './ImportOrder'
import { Camera } from './Camera'
import { Guidance, Settings } from './Guidance'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import {
  AccessibilityInfo,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { layouts, walls } from '../../domain/catalog'
import { Action, Sheet, ui, useSheet } from '../../ui/Controls'
import { Navigation } from '../../ui/Artwork'
import { StoryArt } from './StoryArt'
import { color, font, type } from '../../theme/tokens'
import { useSession } from './native'
import { progress, type ScreenProps } from './session'
import { Review } from './Review'

export default function Booth() {
  const { state, send } = useSession()
  const discard = useSheet<'discard' | 'new'>()
  const requestDiscard = () => discard.show(state?.tab ? 'new' : 'discard')()

  const body = () => {
    if (!state)
      return (
        <View style={s.center}>
          <Text style={s.brand}>Sinta</Text>
        </View>
      )
    if (!state.output || !state.cameraPosition)
      return (
        <SafeAreaView style={s.center}>
          <Text style={s.brand}>Sinta</Text>
          <Text style={s.copy}>
            This update needs the latest iPhone development build. Your draft stays on this device.
          </Text>
        </SafeAreaView>
      )
    const props = { state, send }
    if (state.restricted)
      return state.output.collection ? <Collection {...props} /> : <ChangedAccess {...props} />
    switch (state.stage) {
      case 'ordering':
        return <ImportOrder {...props} />
      case 'picking':
        return (
          <View style={s.center}>
            <Text style={s.title}>Choosing photos…</Text>
            <Button label="Cancel" onPress={() => send('cancelImport')} />
          </View>
        )
      case 'welcome':
        return <Guidance {...props} />
      case 'settings':
        return <Settings {...props} />
      case 'requesting':
        return (
          <View style={s.center}>
            <Text style={s.brand}>Sinta</Text>
            <Text style={s.copy}>Camera access</Text>
          </View>
        )
      case 'camera':
      case 'countdown':
        return <Camera {...props} discard={requestDiscard} />
      case 'developing':
        return <Developing {...props} />
      case 'review':
        return <Review {...props} onDiscard={requestDiscard} />
      case 'paused':
      case 'denied':
      case 'unavailable':
      case 'failed':
        return <Recovery {...props} discard={requestDiscard} />
      default:
        return state.stage satisfies never
    }
  }
  const fullscreen =
    state?.restricted ||
    (state && ['welcome', 'settings', 'review', 'ordering', 'denied'].includes(state.stage))
  const fresh = discard.page === 'new'
  return (
    <>
      {fullscreen ? (
        body()
      ) : (
        <SafeAreaView style={[s.fill, { backgroundColor: color.booth }]}>
          <StatusBar style="light" />
          {body()}
        </SafeAreaView>
      )}
      {discard.page && (
        <Sheet
          visible
          title={fresh ? 'Start over?' : 'Discard these shots?'}
          copy={
            fresh
              ? 'Your saved prints will stay on this iPhone. Unsaved edits will be discarded.'
              : 'Unsaved shots and edits will be deleted from this session.'
          }
          close={discard.close}
          restore={discard.restore}
        >
          <Action
            label={fresh ? 'New session' : 'Discard session'}
            onPress={() => {
              discard.close()
              send('discard')
            }}
          />
          <Action label="Keep editing" quiet onPress={discard.close} />
        </Sheet>
      )}
    </>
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
    'Applying ' +
    walls[state.wall].name +
    ' to ' +
    (state.replacing ? 'your retake' : state.total + ' shots')
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility('Developing, ' + state.done + ' of ' + state.total)
  }, [state.done, state.total])
  const window = useWindowDimensions()
  const width = Math.min(265, window.width - 80, Math.max(165, (window.height - 393) * 0.75))
  const height = (width * 4) / 3 - 36
  return (
    <ScrollView contentContainerStyle={s.develop}>
      <View style={s.nav}>
        <Text style={s.brand}>Sinta</Text>
      </View>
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
      <Text style={[s.title, { marginTop: 52, marginBottom: 8 }]}>Developing…</Text>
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

function Recovery({ state, send, discard }: ScreenProps & { discard: () => void }) {
  const { width, height } = useWindowDimensions()
  const failed = state.stage === 'failed'
  const paused = state.stage === 'paused'
  const denied = state.stage === 'denied'
  const title = failed
    ? 'Shot ' + (state.slot + 1) + ' needs help'
    : paused
      ? 'Session paused'
      : denied
        ? 'Camera access is off'
        : state.loaded
          ? 'Camera unavailable'
          : 'Session unavailable'
  if (denied)
    return (
      <SafeAreaView style={ui.page}>
        <StatusBar style="dark" />
        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingBottom: 4 }}>
          <Navigation
            title="Sinta"
            label={state.replacing ? 'Cancel retake' : 'Settings'}
            back={() => send(state.replacing ? 'cancel' : 'settings')}
          />
          <View
            style={{
              minHeight: Math.min(height * 0.46, 390),
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <StoryArt page="access" height={Math.min((width - 76) / 1.38, height * 0.28)} />
          </View>
          <Text accessibilityRole="header" style={s.intro}>
            Camera access is off
          </Text>
          <Text style={[ui.body, { marginHorizontal: 40, marginVertical: 14 }]}>
            {state.cameraAccess === 'Restricted'
              ? 'Camera access is restricted on this iPhone. Check the device restrictions or contact the person who manages it.'
              : 'In Settings, allow camera access for Sinta. You can keep using photos from your library.'}
          </Text>
          <View style={{ marginTop: 'auto', marginHorizontal: 28 }}>
            {state.cameraAccess !== 'Restricted' && (
              <Action label="Open Settings" onPress={() => void Linking.openSettings()} />
            )}
            {state.replacing ? (
              <Action quiet label="Cancel retake" onPress={() => send('cancel')} />
            ) : (
              <Action quiet label="Choose photos" onPress={() => send('photos')} />
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    )
  return (
    <ScrollView contentContainerStyle={s.center}>
      <Text style={s.brand}>Sinta</Text>
      <Text accessibilityRole="header" style={s.title}>
        {title}
      </Text>
      <Text style={s.copy}>
        {failed && state.lowLight && (
          <Text style={s.copy}>Try facing a light source and leave room around your hair.</Text>
        )}
        {state.message || state.count + ' of ' + layouts[state.layout].shots + ' shots saved'}
      </Text>
      <Button
        primary
        label={paused ? 'Resume' : 'Retry'}
        onPress={() => send(paused ? 'resume' : 'retry')}
      />
      {!state.replacing && state.loaded && !failed && (
        <Button label="Settings" onPress={() => send('settings')} />
      )}
      {!state.replacing && state.loaded && (failed || state.stage === 'unavailable') && (
        <Button label="Choose photos" onPress={() => send('photos')} />
      )}
      {failed && !state.imported && <Button label="Retake shot" onPress={() => send('retake')} />}
      {state.replacing ? (
        <Button label="Cancel retake" onPress={() => send('cancel')} />
      ) : (
        (failed || paused) && <Button label="Discard session" onPress={discard} />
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
  center: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 },
  intro: { ...type.display, color: '#271E18', fontSize: 32, textAlign: 'center' },
  nav: { minHeight: 62, justifyContent: 'center' },
  develop: { alignItems: 'center', flexGrow: 1 },
  brand: {
    ...type.display,
    letterSpacing: -2,
    paddingHorizontal: 6,
    fontSize: 38,
    color: color.cream,
    textAlign: 'center',
  },
  mini: {
    fontFamily: font.normal,
    fontSize: 14,
    color: color.cream,
    textAlign: 'center',
    minWidth: 68,
  },
  button: { minWidth: 68, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  primary: {
    backgroundColor: color.primary,
    borderRadius: 28,
    paddingHorizontal: 40,
    minHeight: 54,
    marginTop: 14,
  },
  primaryLabel: { ...type.italic, fontSize: 22, color: color.white },
  title: {
    ...type.italic,
    fontSize: 34,
    color: color.cream,
    marginTop: 16,
    textAlign: 'center',
  },
  copy: { fontFamily: font.normal, fontSize: 16, color: '#ECDCC8', textAlign: 'center' },
  proof: {
    backgroundColor: '#FFF4DF',
    marginTop: 56,
    padding: 7,
    paddingBottom: 29,
    transform: [{ rotate: '-3deg' }],
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 8 },
  },
  track: { height: 3, width: 166, borderRadius: 8, backgroundColor: '#FFFFFF22', marginTop: 28 },
  bar: { height: 3, backgroundColor: color.blush },
})
