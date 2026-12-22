import { useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Image,
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
} from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import {
  layouts,
  layoutOrder,
  papers,
  permitted,
  type Layout,
  type Film,
} from '../../domain/catalog'
import {
  mountRatio,
  paperOrder,
  requiresPro,
  slots,
  tabs,
  type Edits,
  type Tab,
} from '../../domain/studio'
import { Glyph, Navigation, Texture } from '../../ui/Artwork'
import { Choice, Diagram, choices } from './Choices'
import { color, font, type } from '../../theme/tokens'
import { useUpgrade } from './Membership'
import { Action, Row, Sheet, ui, useSheet } from '../../ui/Controls'
import { BackdropPicker, FilmLibrary, FilmRail } from './Looks'
import { captionText, studioPreview } from './native'
import type { ScreenProps } from './session'

type Link = (event: GestureResponderEvent) => void
function LinkButton({ label, onPress }: { label: string; onPress: Link }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      style={s.link}
      onPress={onPress}
    >
      {label === 'Film library' && <Glyph name="library" size={17} tint={color.primary} />}
      {label === 'Booth' && <Glyph name="booth" tint="#271E18" />}
      <Text style={[s.linkText, label === 'Booth' && { color: '#271E18', fontWeight: '400' }]}>
        {label}
      </Text>
      {label === 'Film library' && <Text style={s.linkText}>›</Text>}
    </Pressable>
  )
}

export function LayoutOptions({
  state,
  send,
  close,
  trial,
}: ScreenProps & { close?: () => void; trial?: (layout: Layout) => void }) {
  const upgrade = useUpgrade({ state, send })
  return (
    <View>
      {upgrade.dialog}
      <View style={[choices.row, !!close && choices.inSheet]}>
        {layoutOrder.map((id) => {
          const item = layouts[id]
          const locked = !permitted(item, state.output.pro ? 'pro' : 'free')
          const { missing, extra } = slots(id, state.count)
          const hint = locked
            ? 'PRO'
            : missing
              ? (state.imported ? 'Add ' : 'Capture ') + missing
              : extra
                ? extra + ' extra'
                : ''
          return (
            <Choice
              name={item.name}
              locked={locked}
              label={item.name + (hint ? ', ' + hint : '')}
              selected={state.layout === id}
              key={id}
              press={() => {
                if (locked) {
                  if (trial) trial(id)
                  else
                    upgrade.show(item.name + ' layout', (next) => {
                      close?.()
                      next('layout', id)
                    })
                  return
                }
                close?.()
                send('layout', id)
              }}
            >
              <Diagram id={id} />
            </Choice>
          )
        })}
      </View>
      {close && (
        <>
          <Text style={[ui.body, { marginTop: 14 }]}>
            Extra shots stay in your draft. Empty frames need a photo before you can print.
          </Text>
          <Action label="Cancel" quiet onPress={close} />
        </>
      )}
    </View>
  )
}

type Setting = 'strength' | 'grain' | 'warmth'
function Slider({
  name,
  value,
  min,
  max,
  change,
}: {
  name: Setting
  value: number
  min: number
  max: number
  change: (v: number) => void
}) {
  const [width, setWidth] = useState(0)
  const percent = (value - min) / (max - min)
  const set = (number: number) => change(Math.max(min, Math.min(max, Math.round(number))))
  const drag = (event: GestureResponderEvent) => {
    if (width > 0) set(min + ((max - min) * event.nativeEvent.locationX) / width)
  }
  const title = name.charAt(0).toUpperCase() + name.slice(1)
  return (
    <View style={s.row}>
      <Text style={[s.label, { width: 72, textAlign: 'left' }]}>{title}</Text>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={title}
        accessibilityValue={{ min, max, now: value }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) =>
          set(value + (e.nativeEvent.actionName === 'increment' ? 1 : -1))
        }
        style={s.slider}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onResponderGrant={drag}
        onResponderMove={drag}
        onResponderTerminationRequest={() => false}
      >
        <View style={s.track} pointerEvents="none">
          <View style={[s.progress, { width: percent * width }]} />
          <View style={[s.dot, { left: percent * width - 10 }]} />
        </View>
      </View>
      <Text style={[s.label, { width: 42 }]}>{value}</Text>
    </View>
  )
}

// At most one native render in flight. Only the most recent request can
// replace the display. Trial files are never sent to the save command.
function useTrial(json: string, layout: Layout, revision: number) {
  const [image, setImage] = useState({ key: '', uri: '' })
  const key = JSON.stringify([json, layout, revision])
  const pending = useRef<(() => void) | null>(null)
  const running = useRef(false)
  useEffect(() => {
    if (!json) return
    let current = true
    const run = () => {
      running.current = true
      const finish = (uri: string) => {
        if (current) setImage({ key, uri })
        running.current = false
        const next = pending.current
        pending.current = null
        next?.()
      }
      void studioPreview(json, layout, revision).then(finish, () => finish(''))
    }
    const timer = setTimeout(() => {
      if (running.current) pending.current = run
      else run()
    }, 60)
    return () => {
      clearTimeout(timer)
      current = false
      pending.current = null
    }
  }, [json, key, layout, revision])
  return {
    uri: image.uri,
    busy: !!json && key !== image.key,
    failed: !!json && key === image.key && !image.uri,
  }
}

export function Studio({
  state,
  send,
  onBooth,
  onPrint,
}: ScreenProps & { onBooth: () => void; onPrint: () => void }) {
  const sheet = useSheet<'film' | 'wall' | 'photos'>()
  const [initial, setInitial] = useState<Film>()
  const [compare, setCompare] = useState(false)
  const [zoom, setZoom] = useState(false)
  const [trial, setTrial] = useState<Edits | null>(null)
  const [layoutTrial, setLayoutTrial] = useState<Layout | null>(null)
  const edits = trial ?? state.edits
  const layout = layoutTrial ?? state.layout
  const upgrade = useUpgrade({ state, send })
  const locked = (!!trial && (state.output.pro || requiresPro(edits))) || !!layoutTrial
  const missing = slots(layout, state.count).missing
  const preview = useTrial(locked && !missing ? JSON.stringify(edits) : '', layout, state.revision)
  const uri = locked && !missing && preview.uri ? preview.uri : state.strip
  const tab = state.tab || 'layout'
  const { height, width } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const available = height - insets.top - insets.bottom
  const stageHeight = Math.max(
    192,
    available - (locked ? 448 : tab === 'text' || tab === 'adjust' ? 392 : 362),
  )
  const ratio = mountRatio(missing ? state.layout : layout, edits)
  const printHeight = Math.min(
    stageHeight - (state.output.pro ? 86 : 124),
    Math.min(307, width - 62) / ratio,
  )
  const reset = () => {
    setTrial(null)
    setLayoutTrial(null)
  }
  const selectTab = (next: Tab | '') => {
    Keyboard.dismiss()
    reset()
    send('studio', next)
  }
  const update = (patch: Partial<Edits>) => setTrial({ ...edits, ...patch })
  function apply(next: ScreenProps['send']) {
    Keyboard.dismiss()
    if (layoutTrial) next('layout', layoutTrial)
    else next('edit', JSON.stringify(edits))
    reset()
  }
  const openFilms = (event: GestureResponderEvent, id?: Film) => {
    setInitial(id)
    sheet.show('film')(event)
  }
  const title =
    sheet.page === 'film'
      ? 'Film library'
      : sheet.page === 'photos'
        ? 'From Photos'
        : compare
          ? 'Compare'
          : 'Backdrops'
  return (
    <SafeAreaView style={ui.page}>
      <StatusBar style="dark" />
      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={s.page}
      >
        <Navigation
          title="Print studio"
          label="Review"
          back={() => selectTab('')}
          end={<LinkButton label="Booth" onPress={onBooth} />}
        />
        <View style={[s.stage, { height: stageHeight, paddingTop: state.output.pro ? 0 : 40 }]}>
          <Texture surface="paper" />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Enlarge print"
            onPress={() => setZoom(true)}
            style={[
              s.mount,
              {
                backgroundColor: papers[edits.paper].color,
                height: printHeight,
                aspectRatio: ratio,
              },
            ]}
          >
            <Image source={{ uri }} resizeMode="contain" style={StyleSheet.absoluteFill} />
          </Pressable>
          {!state.output.pro && (
            <Pressable
              accessibilityRole="button"
              style={[s.pill, s.watermark]}
              onPress={() => upgrade.show('Watermark removal')}
            >
              <Text style={s.watermarkText}>✦ Remove watermark</Text>
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            style={[s.pill, { bottom: 10, left: 10 }]}
            onPress={(event) => {
              reset()
              setCompare(false)
              sheet.show(state.imported ? 'photos' : 'wall')(event)
            }}
          >
            <Glyph name="landscape" size={18} />
            <Text style={s.pillText}>Backdrop</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            style={[s.pill, { bottom: 10, right: 10 }]}
            onPress={() => selectTab('')}
          >
            <Text style={s.pillText}>{layouts[state.layout].shots} shots</Text>
          </Pressable>
          {preview.busy && (
            <ActivityIndicator
              style={s.spinner}
              accessibilityLabel="Updating preview"
              color={color.primary}
            />
          )}
        </View>
        <View style={s.tabs}>
          {tabs.map((id) => (
            <Pressable
              key={id}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === id }}
              style={[s.tab, tab === id && s.on]}
              onPress={() => selectTab(id)}
            >
              <Text style={[s.label, s.tabLabel, tab === id && s.chosen]}>
                {id.charAt(0).toUpperCase() + id.slice(1)}
                {!state.output.pro && (id === 'adjust' || id === 'text') ? (
                  <Text style={s.star}> ✦</Text>
                ) : (
                  ''
                )}
              </Text>
            </Pressable>
          ))}
        </View>
        {tab === 'layout' && (
          <LayoutOptions
            state={state}
            send={(cmd, id) => {
              reset()
              send(cmd, id)
            }}
            trial={setLayoutTrial}
          />
        )}
        {tab === 'paper' && (
          <View style={choices.row}>
            {paperOrder.map((id) => {
              const item = papers[id]
              const free = permitted(item, state.output.pro ? 'pro' : 'free')
              return (
                <Choice
                  name={item.name}
                  label={item.name + (free ? '' : ', Pro')}
                  locked={!free}
                  selected={edits.paper === id}
                  key={id}
                  paper
                  press={() => {
                    if (free) {
                      reset()
                      send('edit', JSON.stringify({ ...state.edits, paper: id }))
                    } else update({ paper: id })
                  }}
                >
                  <View style={[choices.sample, { backgroundColor: item.color }]} />
                </Choice>
              )
            })}
          </View>
        )}
        {tab === 'film' && (
          <View
            style={{ paddingHorizontal: 13, paddingTop: 6 }}
            accessibilityElementsHidden={sheet.page !== null}
          >
            <View style={[s.row, { marginHorizontal: 20 }]}>
              <Text style={s.quick}>Quick picks</Text>
              <LinkButton label="Film library" onPress={(event) => openFilms(event)} />
            </View>
            <FilmRail state={state} send={send} open={(id, event) => openFilms(event, id)} />
          </View>
        )}
        {tab === 'adjust' && (
          <View style={s.card}>
            {(['strength', 'grain', 'warmth'] as const).map((name) => (
              <Slider
                key={name}
                name={name}
                min={name === 'warmth' ? -50 : 0}
                max={name === 'warmth' ? 50 : name === 'grain' ? 35 : 100}
                value={edits[name]}
                change={(value) => update({ [name]: value })}
              />
            ))}
          </View>
        )}
        {tab === 'text' && (
          <View style={[ui.group, s.card]}>
            <View style={s.row}>
              <TextInput
                accessibilityLabel="Caption"
                placeholder="Write a caption…"
                placeholderTextColor={color.muted}
                style={s.input}
                value={edits.caption}
                onChangeText={(text) => update({ caption: captionText(text) })}
                returnKeyType="done"
                autoCorrect={false}
              />
              {edits.caption ? (
                <LinkButton
                  label="Clear"
                  onPress={() => {
                    Keyboard.dismiss()
                    update({ caption: '' })
                  }}
                />
              ) : (
                <Text style={s.hint}>30 max</Text>
              )}
            </View>
            <Row
              label="Date stamp"
              toggle={edits.date}
              onPress={() => update({ date: !edits.date })}
            />
            {edits.date && <Text style={s.hint}>{state.dateLabel}</Text>}
            <Row
              label="Sinta signature"
              toggle={edits.signature}
              onPress={() => update({ signature: !edits.signature })}
            />
          </View>
        )}
        <View style={{ marginTop: 'auto' }}>
          {locked ? (
            <View style={{ marginHorizontal: 26 }}>
              <Text accessibilityRole="alert" style={ui.body}>
                {preview.failed
                  ? 'Preview unavailable.'
                  : missing
                    ? layouts[layout].name + ' needs ' + missing + ' more photo.'
                    : state.output.pro
                      ? 'Preview · Apply to keep these edits.'
                      : 'Sinta Pro preview · Your saved edits are unchanged.'}
              </Text>
              <Action
                label={state.output.pro ? 'Apply edits' : 'Unlock Sinta Pro'}
                onPress={() => {
                  Keyboard.dismiss()
                  if (state.output.pro) apply(send)
                  else
                    upgrade.show(
                      layoutTrial
                        ? layouts[layoutTrial].name + ' layout'
                        : tab === 'paper'
                          ? papers[edits.paper].name + ' paper'
                          : tab === 'text'
                            ? 'Custom text and signature'
                            : 'Film adjustments',
                      apply,
                    )
                }}
              />
              <Action quiet label="Back to my strip" onPress={reset} />
            </View>
          ) : (
            <>
              {!state.output.pro && (tab === 'text' || tab === 'adjust') && (
                <Text style={s.hint}>
                  ✦ Try Sinta Pro edits here. Free prints keep the signature.
                </Text>
              )}
              {!!state.message && (
                <Text accessibilityRole="alert" style={ui.body}>
                  {state.message}
                </Text>
              )}
              <Action next label="Preview print" onPress={onPrint} />
            </>
          )}
        </View>
      </ScrollView>
      {upgrade.dialog}
      {sheet.page === 'wall' && (
        <BackdropPicker
          state={state}
          send={send}
          compare={compare}
          setCompare={setCompare}
          close={sheet.close}
        />
      )}
      <Sheet
        title={title}
        visible={sheet.page === 'film' || sheet.page === 'photos'}
        restore={sheet.restore}
        close={compare ? () => setCompare(false) : sheet.close}
      >
        {sheet.page === 'film' && (
          <FilmLibrary initial={initial} state={state} send={send} close={sheet.close} />
        )}
        {sheet.page === 'photos' && (
          <>
            <Text style={ui.body}>
              Imported photos keep their original scenery. Start a Booth session to use Sinta
              backdrops.
            </Text>
            <Action label="Done" onPress={sheet.close} />
          </>
        )}
      </Sheet>
      <Modal visible={zoom} transparent onRequestClose={() => setZoom(false)}>
        <Pressable
          style={s.zoom}
          accessibilityRole="button"
          accessibilityLabel="Close enlarged print"
          onPress={() => setZoom(false)}
        >
          <Image style={StyleSheet.absoluteFill} resizeMode="contain" source={{ uri }} />
        </Pressable>
      </Modal>
    </SafeAreaView>
  )
}

const s = StyleSheet.create({
  page: { flexGrow: 1, paddingBottom: 3 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5 },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 44,
    minWidth: 44,
    justifyContent: 'center',
  },
  linkText: { fontSize: 15, fontWeight: '500', color: color.primary },
  stage: {
    marginTop: 5,
    marginHorizontal: 13,
    borderRadius: 19,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 52,
    backgroundColor: '#DED1BF',
  },
  mount: {
    shadowColor: '#241208',
    shadowOpacity: 0.32,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 5 },
    transform: [{ rotate: '-3deg' }],
  },
  pill: {
    position: 'absolute',
    paddingHorizontal: 12,
    backgroundColor: '#18120EC9',
    minHeight: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  pillText: { color: '#FFF7E8', fontSize: 14 },
  watermark: {
    backgroundColor: '#FFF8ECF5',
    top: 10,
    left: 12,
    paddingHorizontal: 10,
    shadowColor: '#301204',
    shadowOpacity: 0.12,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  watermarkText: { ...type.journal, color: '#732417', fontSize: 14, paddingHorizontal: 2 },
  quick: { ...type.italic, fontSize: 18, color: '#594437' },
  spinner: { position: 'absolute', right: 20, top: 22 },
  tabs: {
    marginTop: 3,
    paddingHorizontal: 15,
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderBottomColor: '#29120320',
    borderBottomWidth: 1,
  },
  tab: {
    minWidth: 44,
    flexShrink: 1,
    minHeight: 48,
    justifyContent: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  on: { borderBottomColor: color.primary },
  tabLabel: { color: '#74675D', letterSpacing: -0.2 },
  star: { fontSize: 11, color: '#9B531E' },
  label: { fontFamily: font.normal, fontSize: 15, color: color.ink, textAlign: 'center' },
  chosen: { fontFamily: font.bold, color: color.primary },
  hint: { fontSize: 12, fontFamily: font.bold, color: color.primary, textAlign: 'center' },
  card: { marginHorizontal: 24, marginTop: 10 },
  slider: {
    flex: 1,
    justifyContent: 'center',
    minHeight: 46,
    paddingVertical: 8,
    marginHorizontal: 12,
  },
  track: { height: 4, backgroundColor: color.stage, borderRadius: 3 },
  progress: { height: 4, backgroundColor: color.primary },
  dot: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderRadius: 10,
    top: -8,
    backgroundColor: color.primary,
  },
  input: {
    flex: 1,
    minHeight: 50,
    color: '#291C17',
    fontSize: 17,
    fontFamily: 'Georgia',
    paddingHorizontal: 14,
    backgroundColor: '#FFFAF2',
    borderWidth: 1,
    borderColor: '#C4AD98',
    borderRadius: 10,
  },
  zoom: { backgroundColor: '#181614F5', flex: 1, padding: 12 },
})
