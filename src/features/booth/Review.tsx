import { useState } from 'react'
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { BackdropPicker } from './Looks'
import { affectedShots, lightSummary, LightBadge, LightTips, LightWarning } from './Lighting'
import { LayoutOptions, Studio } from './Studio'
import { Glyph, Navigation } from '../../ui/Artwork'
import { mountRatio } from '../../domain/studio'
import { films, layouts, walls } from '../../domain/catalog'
import { Action, Sheet, ui, useSheet } from '../../ui/Controls'
import { color, font, type } from '../../theme/tokens'
import { StatusBar } from 'expo-status-bar'
import { Print, Collection } from './Print'
import { SymbolView } from './native'
import { ShotInspector } from './ShotInspector'
import { type ScreenProps } from './session'

type Picker = 'layout' | 'wall' | 'light'
export function Review({ state, send, onDiscard }: ScreenProps & { onDiscard: () => void }) {
  const sheet = useSheet<Picker>()
  const picker = sheet.page
  const [compare, setCompare] = useState(false)
  const [printing, setPrinting] = useState(false)
  const [zoom, setZoom] = useState(false)
  const [inspect, setInspect] = useState(false)
  const [tipID, setTipID] = useState('')
  const affected = affectedShots(state)
  const lightingSummary = lightSummary(affected, state.shots.length)
  const layout = layouts[state.layout]
  const print = printing || state.output.status !== 'idle'
  const insets = useSafeAreaInsets()
  const { height, width } = useWindowDimensions()
  const available = height - insets.top - insets.bottom
  const hero = Math.max(144, available - (lightingSummary ? 419 : 372))
  const ratio = mountRatio(state.layout, state.edits)
  const printHeight = Math.min(hero * 0.89, Math.min(width - 56, 310) / ratio)
  const summary =
    films[state.film].name +
    ' film · ' +
    (state.imported ? 'Photos' : walls[state.wall].name) +
    ' · ' +
    layout.name
  const thumbWidth = Math.min(74, (width - 48) / state.shots.length - 10)
  if (state.output.collection) return <Collection state={state} send={send} />
  if (print)
    return <Print state={state} send={send} edit={() => setPrinting(false)} onDiscard={onDiscard} />
  if (state.tab)
    return (
      <Studio state={state} send={send} onBooth={onDiscard} onPrint={() => setPrinting(true)} />
    )
  const buttons = [
    {
      symbol: undefined,
      icon: require('../../../assets/icons/move.png'),
      label: state.selected >= layout.shots - 1 ? 'Move left' : 'Move right',
      press: () => send('move'),
    },
    {
      icon: require('../../../assets/icons/camera.png'),
      symbol: state.imported ? 'pic' : undefined,
      label: state.imported ? 'Replace' : 'Retake',
      press: () => (state.imported ? send('photos', 'replace') : send('retake')),
    },
    { icon: undefined, symbol: 'grid', label: 'Layout', press: sheet.show('layout') },
    {
      symbol: state.imported ? 'pic' : undefined,
      icon: require('../../../assets/icons/curtain.png'),
      label: state.imported ? 'Photos' : 'Backdrop',
      press: (event: import('react-native').GestureResponderEvent) => {
        if (state.imported) {
          send('photos')
          return
        }
        setCompare(false)
        sheet.show('wall')(event)
      },
    },
  ] as const
  return (
    <SafeAreaView style={ui.page}>
      <StatusBar style="dark" />
      <ScrollView
        accessibilityElementsHidden={picker === 'layout' || picker === 'light'}
        contentContainerStyle={s.page}
      >
        <Navigation
          title="Review shots"
          label="Discard session"
          back={onDiscard}
          end={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={inspect ? 'Show photo strip' : 'Inspect selected shot'}
              style={({ pressed }) => [s.mode, pressed && ui.dim]}
              onPress={() => setInspect((active) => !active)}
            >
              {inspect ? (
                <Glyph name="strip" tint={color.primary} size={23} />
              ) : (
                <SymbolView
                  symbol="plus.magnifyingglass"
                  dark
                  accessible={false}
                  style={s.magnifier}
                />
              )}
            </Pressable>
          }
        />
        <View style={[s.stage, { height: hero }]}>
          {inspect ? (
            <ShotInspector
              key={state.shots[state.selected]?.id}
              state={state}
              send={send}
              width={width}
              height={hero}
            />
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Enlarge print"
              accessibilityValue={{ text: summary }}
              style={[s.mount, { height: printHeight, aspectRatio: ratio }]}
              onPress={() => setZoom(true)}
            >
              <Image source={{ uri: state.strip }} style={s.image} onLoad={() => send('visible')} />
            </Pressable>
          )}
        </View>
        <View style={s.row}>
          {state.shots.map(({ id, uri, lowLight }, index) => (
            <Pressable
              accessibilityRole="button"
              accessibilityValue={lowLight && !state.imported ? { text: 'Low light' } : undefined}
              accessibilityState={{ selected: state.selected === index }}
              key={id}
              onPress={() => send('select', id)}
              style={s.shot}
            >
              <View
                style={[
                  s.outline,
                  state.selected === index && s.selected,
                  index >= layout.shots && { opacity: 0.6 },
                ]}
              >
                <Image
                  source={{ uri }}
                  style={[s.thumb, { width: thumbWidth, height: Math.min(88, thumbWidth * 1.2) }]}
                />
                {lowLight && !state.imported && <LightBadge />}
              </View>
              <Text style={[s.label, state.selected === index && s.activeLabel]}>
                {index >= layout.shots ? 'Extra ' : 'Shot '}
                {index + 1}
              </Text>
            </Pressable>
          ))}
        </View>
        {!!lightingSummary && (
          <LightWarning
            summary={lightingSummary}
            open={(event) => {
              setTipID(state.shots[state.selected]?.id ?? '')
              sheet.show('light')(event)
            }}
          />
        )}
        <View style={s.actions}>
          {buttons.map(({ icon, label, press, symbol }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={label}
              key={label}
              style={s.action}
              onPress={press}
            >
              {symbol ? (
                <Glyph name={symbol} size={25} tint="#854542" />
              ) : (
                <Image
                  accessible={false}
                  source={icon}
                  style={[s.icon, label === 'Move left' && { transform: [{ scaleX: -1 }] }]}
                />
              )}
              <Text style={s.actionText}>{label}</Text>
            </Pressable>
          ))}
        </View>
        {!!state.message && (
          <Text accessibilityRole="alert" style={s.note}>
            {state.message}
          </Text>
        )}
        <Action next label="Edit strip" onPress={() => send('studio', 'layout')} />
        {picker === 'wall' && (
          <BackdropPicker
            state={state}
            send={send}
            compare={compare}
            setCompare={setCompare}
            close={sheet.close}
          />
        )}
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
      <LightTips
        state={state}
        send={send}
        affected={affected}
        selectedID={picker === 'light' ? tipID : ''}
        select={setTipID}
        close={sheet.close}
        restore={sheet.restore}
      />
      <Sheet
        title="Choose a layout"
        visible={picker === 'layout'}
        close={sheet.close}
        restore={sheet.restore}
        copy="The number of shots follows your layout."
      >
        <LayoutOptions state={state} send={send} close={sheet.close} />
      </Sheet>
    </SafeAreaView>
  )
}

const s = StyleSheet.create({
  page: { flexGrow: 1, paddingBottom: 5 },
  mode: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  magnifier: { width: 22, height: 22 },
  stage: { justifyContent: 'center', alignItems: 'center' },
  mount: {
    backgroundColor: '#11100F',
    transform: [{ rotate: '-3deg' }],
    shadowColor: '#241208',
    shadowRadius: 7,
    shadowOpacity: 0.32,
    shadowOffset: { width: 0, height: 5 },
  },
  image: { width: '100%', height: '100%' },
  note: { fontSize: 15, fontFamily: font.normal, color: color.muted, textAlign: 'center' },
  row: { flexDirection: 'row', justifyContent: 'center', gap: 5, paddingTop: 6, marginBottom: 16 },
  actions: {
    flexDirection: 'row',
    marginHorizontal: 17,
    paddingTop: 10,
    borderTopColor: '#4E291424',
    borderTopWidth: 1,
    marginBottom: 16,
    marginTop: 'auto',
  },
  shot: { alignItems: 'center', gap: 5 },
  outline: { padding: 2, borderRadius: 13, borderWidth: 2, borderColor: 'transparent' },
  thumb: { width: 72, height: 78, borderRadius: 9 },
  selected: { borderColor: color.primary },
  label: { ...type.journal, fontSize: 15, color: '#685445', paddingHorizontal: 3 },
  activeLabel: { ...type.display, letterSpacing: 0, color: '#8C211B' },
  icon: { height: 25, width: 25 },
  action: { flex: 1, gap: 6, minHeight: 61, alignItems: 'center', justifyContent: 'center' },
  actionText: {
    fontFamily: font.normal,
    fontSize: 15,
    letterSpacing: -0.25,
    color: '#573B33',
    textAlign: 'center',
  },
  zoom: { backgroundColor: '#181614EE', flex: 1, paddingVertical: 64 },
})
