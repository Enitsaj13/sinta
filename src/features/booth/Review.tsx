import { useState } from 'react'
import {
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { films, trialFilms, trialWalls, walls } from '../../domain/catalog'
import { color, font } from '../../theme/tokens'
import { StatusBar } from 'expo-status-bar'
import { canSave, type ScreenProps } from './session'

type Picker = 'film' | 'wall'
export function Review({ state, send, onDiscard }: ScreenProps & { onDiscard: () => void }) {
  const [picker, setPicker] = useState<Picker | null>(null)
  const [trial, setTrial] = useState('')
  const [printing, setPrinting] = useState(false)
  const [zoom, setZoom] = useState(false)
  const saved = state.stage === 'saved'
  const saving = state.stage === 'saving'
  const print = printing || saved || saving
  const needsSettings = state.message.includes('Settings')
  const insets = useSafeAreaInsets()
  const height = Math.max(210, useWindowDimensions().height - insets.top - insets.bottom - 393)
  const open = (kind: Picker) => {
    setTrial(state[kind])
    setPicker(kind)
  }
  const buttons = [
    {
      icon: require('../../../assets/icons/move.png'),
      label: state.selected === 2 ? 'Move left' : 'Move right',
      press: () => send('move'),
    },
    { icon: require('../../../assets/icons/camera.png'), label: 'Retake', press: () => send('retake') },
    { icon: require('../../../assets/icons/film.png'), label: 'Film', press: () => open('film') },
    { icon: require('../../../assets/icons/curtain.png'), label: 'Backdrop', press: () => open('wall') },
  ]
  const choices = picker === 'film' ? trialFilms : trialWalls
  return (
    <SafeAreaView style={[{ flex: 1, backgroundColor: color.ivory }, print && s.curtain]}>
      <StatusBar style={print ? 'light' : 'dark'} />
      <ScrollView contentContainerStyle={[s.page, print && s.curtain]}>
        <View style={s.nav}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={print ? 'Back to Review' : 'Discard session'}
            style={s.back}
            disabled={saving}
            onPress={
              print
                ? () => {
                    setPrinting(false)
                    if (saved) send('back')
                  }
                : onDiscard
            }
          >
            <Text style={[s.chevron, print && s.light]}>‹</Text>
          </Pressable>
          <Text accessibilityRole="header" style={[s.heading, print && s.light]}>
            {saved ? 'Saved to Photos' : print ? 'Your print' : 'Review shots'}
          </Text>
        </View>
        <View style={[s.stage, print && s.curtain, { height: height + (print ? 154 : 0) }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Enlarge print"
            style={s.mount}
            onPress={() => setZoom(true)}
          >
            <Image source={{ uri: state.strip }} style={s.image} onLoad={() => send('visible')} />
          </Pressable>
        </View>
        <Text style={[s.note, print && s.light]}>
          {films[state.film].name} film · {walls[state.wall].name} · Trio
        </Text>
        {print && !saved && (
          <Text style={[s.note, s.light]}>Standard · 361 × 1080 PNG · 1 free save per day</Text>
        )}
        {!print && (
          <>
            <View style={s.row}>
              {state.shots.map(({ id, uri }, index) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: state.selected === index }}
                  key={id}
                  disabled={saving}
                  onPress={() => send('select', id)}
                  style={s.shot}
                >
                  <View style={[s.outline, state.selected === index && s.selected]}>
                    <Image source={{ uri }} style={s.thumb} />
                  </View>
                  <Text style={s.label}>Shot {index + 1}</Text>
                </Pressable>
              ))}
            </View>
            <View style={s.row}>
              {buttons.map(({ icon, label, press }) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  key={label}
                  style={s.action}
                  disabled={saving}
                  onPress={press}
                >
                  <Image
                    accessible={false}
                    source={icon}
                    style={[s.icon, label === 'Move left' && { transform: [{ scaleX: -1 }] }]}
                  />
                  <Text style={s.actionText}>{label}</Text>
                </Pressable>
              ))}
            </View>
          </>
        )}
        {!!state.message && (print || !needsSettings) && (
          <Text accessibilityRole="alert" style={[s.note, print && s.light]}>
            {state.message}
          </Text>
        )}
        {print && needsSettings && (
          <Pressable
            style={s.settings}
            accessibilityRole="button"
            onPress={() => void Linking.openSettings()}
          >
            <Text style={[s.note, s.light, { fontFamily: font.bold }]}>Open Settings</Text>
          </Pressable>
        )}
        <Pressable
          accessibilityRole="button"
          style={({ pressed }) => [s.cta, print && s.ivory, (pressed || saving) && { opacity: 0.65 }]}
          disabled={print && !saved && !canSave(state)}
          onPress={!print ? () => setPrinting(true) : saved ? onDiscard : () => send('save')}
        >
          <Text style={[s.ctaText, print ? s.red : s.italic]}>
            {!print
              ? 'Preview print  ›'
              : saved
                ? 'New session'
                : saving
                  ? 'Saving…'
                  : state.allowanceUsed
                    ? 'Free print used today'
                    : 'Save image'}
          </Text>
        </Pressable>
        <Modal transparent visible={picker !== null} onRequestClose={() => setPicker(null)}>
          <View style={s.scrim}>
            <View style={[s.sheet, { paddingBottom: insets.bottom + 16 }]} accessibilityViewIsModal>
              <Text style={s.heading}>{picker === 'film' ? 'Film' : 'Backdrops'}</Text>
              <View style={s.row}>
                {choices.map((id) => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: trial === id }}
                    key={id}
                    style={[s.option, trial === id && s.selected]}
                    onPress={() => setTrial(id)}
                  >
                    <Text style={s.label}>
                      {id[0]?.toUpperCase()}
                      {id.slice(1)}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Pressable
                accessibilityRole="button"
                style={s.cta}
                onPress={() => {
                  if (picker) send(picker, trial)
                  setPicker(null)
                }}
              >
                <Text style={s.ctaText}>
                  Use {trial[0]?.toUpperCase()}
                  {trial.slice(1)}
                </Text>
              </Pressable>
              <Pressable accessibilityRole="button" style={s.settings} onPress={() => setPicker(null)}>
                <Text style={s.note}>Cancel</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
        <Modal transparent visible={zoom} onRequestClose={() => setZoom(false)}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close enlarged print"
            style={s.zoom}
            onPress={() => setZoom(false)}
          >
            <Image source={{ uri: state.strip }} resizeMode="contain" style={s.image} />
          </Pressable>
        </Modal>
      </ScrollView>
    </SafeAreaView>
  )
}

const s = StyleSheet.create({
  page: {
    flexGrow: 1,
    paddingHorizontal: 18,
    paddingBottom: 10,
    gap: 10,
    justifyContent: 'space-evenly',
  },
  nav: { alignItems: 'center', justifyContent: 'center', minHeight: 48 },
  back: { position: 'absolute', left: 0, width: 48, height: 48, justifyContent: 'center' },
  chevron: { color: color.ink, fontSize: 36 },
  heading: { fontFamily: font.heading, fontSize: 28, color: color.ink, textAlign: 'center' },
  stage: {
    backgroundColor: color.stage,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 23,
  },
  mount: {
    backgroundColor: '#11100F',
    height: '90%',
    aspectRatio: 361 / 1080,
    transform: [{ rotate: '-3deg' }],
    shadowColor: color.ink,
    shadowOpacity: 0.36,
    shadowRadius: 10,
    shadowOffset: { width: 1, height: 7 },
  },
  curtain: { backgroundColor: '#671B20' },
  ivory: { backgroundColor: color.cream },
  red: { color: '#713A36' },
  italic: { fontFamily: font.heading, fontSize: 22 },
  image: { width: '100%', height: '100%' },
  note: { fontSize: 15, fontFamily: font.normal, color: color.muted, textAlign: 'center' },
  light: { color: color.cream },
  row: { flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'center', gap: 5 },
  shot: { alignItems: 'center', gap: 5 },
  outline: { padding: 2, borderRadius: 13, borderWidth: 2, borderColor: 'transparent' },
  thumb: { width: 72, height: 78, borderRadius: 9 },
  selected: { borderColor: color.primary },
  label: { fontFamily: font.heading, fontSize: 16, color: color.ink },
  icon: { height: 25, width: 25 },
  action: { flex: 1, gap: 6, minHeight: 58, alignItems: 'center', justifyContent: 'center' },
  actionText: { fontFamily: font.normal, fontSize: 14, color: color.muted, textAlign: 'center' },
  cta: {
    borderRadius: 27,
    backgroundColor: color.primary,
    minHeight: 54,
    justifyContent: 'center',
    alignItems: 'center',
  },
  ctaText: { fontFamily: font.bold, fontSize: 18, color: color.cream },
  settings: { minHeight: 44, justifyContent: 'center' },
  option: {
    borderWidth: 2,
    borderColor: color.stage,
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
    flex: 1,
  },
  sheet: {
    backgroundColor: color.ivory,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    padding: 22,
    gap: 18,
  },
  scrim: { backgroundColor: '#18161488', flex: 1, justifyContent: 'flex-end' },
  zoom: { backgroundColor: '#181614EE', flex: 1, paddingVertical: 64 },
})
