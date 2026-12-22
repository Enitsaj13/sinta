import { useState } from 'react'
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { films } from '../../domain/catalog'
import { Navigation as Header, Curtain } from '../../ui/Artwork'
import { font, spacing, type } from '../../theme/tokens'
import { SymbolView } from './native'
import { Action, Row, ui, useSheet } from '../../ui/Controls'
import { BoothSheet, rearFlashHint, Switches, type Panel } from './Controls'
import { StoryArt } from './StoryArt'
import { AboutSheet } from './AboutSheet'
import { useUpgrade } from './Membership'
import { Collection } from './Print'
import type { ScreenProps } from './session'

const pages = {
  welcome: [
    'Just us, on film.',
    'Take a few shots. Keep a little strip of the moment.',
    'Step inside',
  ],
  how: [
    'Three little poses',
    'Pick a film, tap the shutter and strike a new pose after each countdown.',
    'Next',
  ],
  privacy: [
    'Your photos stay yours',
    'No sign-up. Photos are processed on your device. Choose when to save or share them.',
    'Continue',
  ],
  access: [
    'Ready for a close-up?',
    'Allow camera access to take a strip. You can also make one with photos you already have.',
    'Enable camera',
  ],
} as const

function Privacy({ state, send, back }: ScreenProps & { back: () => void }) {
  return (
    <SafeAreaView style={ui.page}>
      <StatusBar style="dark" />
      <Header title="Privacy" back={back} />
      <ScrollView contentContainerStyle={ui.content}>
        <Text style={ui.kicker}>On this iPhone</Text>
        <View style={ui.group}>
          <Row
            label="Camera access"
            value={state.cameraAccess}
            onPress={() => void Linking.openSettings()}
          />
          <Row
            label="Photos access"
            value={state.photoAccess}
            onPress={() => void Linking.openSettings()}
          />
          <Row
            label="Keep copies in My prints"
            toggle={state.output.keepCopies}
            onPress={() => send('copies')}
          />
          <Row
            label="Remember last film"
            toggle={state.rememberFilm}
            onPress={() => send('remember')}
          />
        </View>
        <Text style={ui.body}>
          Sinta keeps one draft on this iPhone so you can pick up where you left off. Discarding it
          removes its photos and masks. Prints you saved to Photos stay there.
        </Text>
        <Text style={ui.body}>
          Camera access is used for the booth. Sinta only asks to add to Photos when you save a
          print.
        </Text>
        <Text style={ui.body}>
          Disabling local copies only affects future prints. Delete existing copies in My prints.
        </Text>
        {state.stage === 'settings' && (
          <Action quiet label="Manage my prints" onPress={() => send('collection', 'open')} />
        )}
        <Action label="Done" onPress={back} />
      </ScrollView>
    </SafeAreaView>
  )
}

export function Guidance({ state, send, finish }: ScreenProps & { finish?: () => void }) {
  const [page, set] = useState<keyof typeof pages>(finish ? 'how' : 'welcome')
  const [controls, show] = useState(false)
  const { height, width } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const available = height - insets.top - insets.bottom
  const upgrade = useUpgrade({ state, send })
  if (controls) return <Privacy state={state} send={send} back={() => show(false)} />
  const [title, body, primary] = pages[page]
  const cover = page === 'welcome'
  const back = () => {
    if (page === 'access') set('privacy')
    else if (page === 'privacy') set('how')
    else if (finish) finish()
    else set('welcome')
  }
  const advance = () => {
    switch (page) {
      case 'welcome':
        return set('how')
      case 'how':
        return set('privacy')
      case 'privacy':
        return finish ? finish() : set('access')
      case 'access':
        return send('enter')
    }
  }
  return (
    <View style={ui.page}>
      {cover && <Curtain />}
      <SafeAreaView style={{ flex: 1 }}>
        <StatusBar style={cover ? 'light' : 'dark'} />
        <ScrollView key={page} contentContainerStyle={s.page} bounces={false}>
          {cover ? (
            <View style={{ paddingTop: available < 700 ? 8 : 26 }}>
              <Text style={[s.logo, s.light]}>Sinta</Text>
              <Text style={[s.caption, s.light]}>Vintage photo booth</Text>
            </View>
          ) : (
            <Header title="Sinta" back={back} />
          )}
          <View
            style={[
              s.stage,
              {
                height: Math.max(190, Math.min(cover ? 400 : 390, available - (cover ? 368 : 312))),
              },
            ]}
          >
            <StoryArt
              page={page}
              height={
                cover
                  ? Math.max(142, Math.min(322, available - 428))
                  : page === 'how'
                    ? Math.max(160, Math.min(332, available - 379))
                    : Math.min((width - 70) / 1.38, available - 391)
              }
            />
          </View>
          <View style={s.intro}>
            <Text accessibilityRole="header" style={[s.headline, cover && s.light]}>
              {title}
            </Text>
            <Text style={[ui.body, { maxWidth: 311 }, cover && s.light]}>{body}</Text>
          </View>
          <View style={s.foot}>
            {!!state.message && (
              <Text accessibilityRole="alert" style={ui.body}>
                {state.message}
              </Text>
            )}
            <Action
              light={cover}
              label={finish && page === 'privacy' ? 'Back to settings' : primary}
              onPress={advance}
            />
            {cover && !state.output.pro && (
              <Action
                quiet
                light
                label="Restore purchase"
                onPress={() => upgrade.show('Restore lifetime access', undefined, true)}
              />
            )}
            {page === 'access' && (
              <Action quiet label="Choose photos" onPress={() => send('photos')} />
            )}
            {page === 'how' && (
              <Action
                quiet
                label={finish ? 'Back to settings' : 'Skip to camera'}
                onPress={() => (finish ? finish() : set('access'))}
              />
            )}
            {page === 'privacy' && (
              <Action quiet label="Privacy controls" onPress={() => show(true)} />
            )}
          </View>
        </ScrollView>
        {upgrade.dialog}
      </SafeAreaView>
    </View>
  )
}

export function Settings({ state, send }: ScreenProps) {
  const [section, set] = useState<'privacy' | 'how' | null>(null)
  const sheet = useSheet<Panel>()
  const about = useSheet<'about'>()
  const upgrade = useUpgrade({ state, send })
  const back = () => set(null)
  const showGuide = () => set('how')
  if (state.output.collection) return <Collection state={state} send={send} />
  if (section === 'privacy') return <Privacy state={state} send={send} back={back} />
  if (section === 'how') return <Guidance state={state} send={send} finish={back} />
  return (
    <SafeAreaView style={ui.page}>
      <StatusBar style="dark" />
      <Header
        title="Settings"
        back={() => send('closeSettings')}
        end={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sinta info"
            accessibilityHint="Opens About Sinta with details about backdrops, exports and privacy"
            onPress={about.show('about')}
            style={({ pressed }) => [s.info, pressed && ui.dim]}
          >
            <SymbolView symbol="info.circle" dark accessible={false} style={s.infoIcon} />
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={ui.content}>
        <Text style={ui.kicker}>Membership</Text>
        <View style={ui.group}>
          <Row
            label={state.output.pro ? 'Sinta Pro · Lifetime' : 'Sinta Free'}
            value={state.output.pro ? 'PRO' : 'FREE'}
          />
          <Row
            label="Daily exports"
            value={
              state.output.pro ? 'Unlimited' : state.allowanceUsed ? 'Used today' : '1 left today'
            }
          />
          <Row
            label={state.output.pro ? 'View benefits' : 'Upgrade to Pro'}
            onPress={() => upgrade.show('Lifetime access')}
          />
          {!state.output.pro && (
            <Row
              label="Restore purchases"
              onPress={() => upgrade.show('Restore lifetime access', undefined, true)}
            />
          )}
        </View>
        <Text style={ui.kicker}>Camera</Text>
        <View style={ui.group}>
          <Row
            label="Timer"
            value={state.timer + (state.timer === 1 ? ' second' : ' seconds')}
            onPress={sheet.show('timer')}
          />
          <Switches state={state} send={send} />
          <Row
            label="Film library"
            value={films[state.film].name}
            disabled={state.count > 0}
            onPress={sheet.show('film')}
          />
        </View>
        {state.cameraPosition === 'rear' && (
          <Text style={s.cameraHint}>{rearFlashHint(state.supportsRearFlash)}</Text>
        )}
        <Text style={ui.kicker}>About</Text>
        <View style={ui.group}>
          <Row
            label="My prints"
            value={String(state.output.printCount)}
            onPress={() => send('collection', 'open')}
          />
          <Row label="Privacy & storage" onPress={() => set('privacy')} />
          <Row label="How to use Sinta" onPress={showGuide} />
        </View>
        {!!state.message && (
          <Text accessibilityRole="alert" style={ui.body}>
            {state.message}
          </Text>
        )}
        <Text style={ui.body}>Sinta for iOS · 0.1</Text>
      </ScrollView>
      {upgrade.dialog}
      <BoothSheet sheet={sheet} state={state} send={send} />
      <AboutSheet sheet={about} pro={state.output.pro} />
    </SafeAreaView>
  )
}

const s = StyleSheet.create({
  info: {
    width: spacing.touch,
    height: spacing.touch,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoIcon: { width: 22, height: 22 },
  cameraHint: {
    fontFamily: font.normal,
    fontSize: 13,
    lineHeight: 18,
    color: '#66564A',
    paddingHorizontal: 1,
  },
  page: { flexGrow: 1, paddingBottom: 2 },
  light: { color: '#FFF8EB' },
  logo: { ...type.display, fontSize: 79, letterSpacing: -2, textAlign: 'center' },
  caption: { ...type.mono, fontSize: 11, textAlign: 'center', marginTop: 8 },
  stage: { alignItems: 'center', justifyContent: 'center' },
  headline: {
    ...type.display,
    fontSize: 32,
    color: '#271E18',
    textAlign: 'center',
    paddingHorizontal: 4,
  },
  intro: { gap: 13, marginHorizontal: 19, alignItems: 'center' },
  foot: { marginTop: 'auto', paddingTop: 16, paddingHorizontal: 28 },
})
