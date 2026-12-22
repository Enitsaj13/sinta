import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { Glyph, Navigation, Tag } from '../../ui/Artwork'
import { ChoiceName } from './Choices'
import { useUpgrade } from './Membership'
import { useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Modal,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
} from 'react-native'
import {
  filmOrder,
  films,
  wallOrder,
  walls,
  permitted,
  type Film,
  type Wall,
} from '../../domain/catalog'
import { color, filmSwatch, font, type } from '../../theme/tokens'
import { Action, Sheet, useSheet, ui } from '../../ui/Controls'
import { getBackdropPreviews } from './native'
import type { ScreenProps, Snapshot } from './session'

type Files = Record<string, string>
function completePreviews(files: Files): files is Record<Wall, string> {
  return wallOrder.every((id) => !!files[id])
}
type PickerProps = ScreenProps & { close: () => void }

function useBackdropPreviews(state: Snapshot, film: Film) {
  const shot =
    state.stage === 'review' && !state.imported ? state.shots[state.selected]?.id : undefined
  const revision = state.revision
  const [attempt, retry] = useState(0)
  const key = [shot, revision, film, attempt].join(':')
  const [batch, setBatch] = useState<{ key: string; files: Files }>()
  useEffect(() => {
    if (!shot) return
    let current = true
    const receive = (files: Files) => {
      if (current) setBatch({ key, files })
    }
    void getBackdropPreviews(film, shot, revision).then(receive, () => receive({}))
    return () => {
      current = false
    }
  }, [shot, revision, film, key])
  const files = batch?.key === key ? batch.files : undefined
  const ready = files && completePreviews(files)
  return {
    files: ready ? files : undefined,
    failed: !!files && !ready,
    retry: () => retry((n) => n + 1),
  }
}

const filmPitch = 80

function Badge() {
  return <Text style={s.badge}>PRO</Text>
}

function FilmTile({
  pro,
  id,
  selected,
  disabled,
  dark,
  studio,
  grid,
  press,
}: {
  id: Film
  pro: boolean
  selected: boolean
  disabled?: boolean
  dark?: boolean
  studio: boolean
  grid?: number
  press: (event: GestureResponderEvent) => void
}) {
  const item = films[id]
  const locked = !permitted(item, pro ? 'pro' : 'free')
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.name + (locked ? ', Pro' : '')}
      accessibilityState={{ selected }}
      disabled={disabled}
      onPress={press}
      style={[s.tile, grid ? { width: '33.33%' } : s.quick]}
    >
      <View style={[s.ring, selected && { borderColor: dark ? color.blush : color.primary }]}>
        <View
          testID={'film-swatch-' + id}
          style={{
            width: grid ?? 66,
            height: grid ?? (dark ? 61 : 69),
            borderRadius: 9,
            overflow: 'hidden',
            backgroundColor: filmSwatch[id][1],
            backgroundImage: 'linear-gradient(145deg, ' + filmSwatch[id].join(', ') + ')',
          }}
        />
        {locked && <Badge />}
      </View>
      {studio ? (
        <ChoiceName name={item.name} selected={selected} />
      ) : (
        <Text
          style={[
            s.label,
            dark && s.light,
            selected && s.selected,
            !dark && s.book,
            !dark && selected && s.logo,
            selected && dark && { color: color.blush },
          ]}
        >
          {item.name}
        </Text>
      )}
    </Pressable>
  )
}

export function FilmRail({
  state,
  send,
  disabled,
  open,
}: ScreenProps & {
  disabled?: boolean
  open: (id: Film, event: GestureResponderEvent) => void
}) {
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null)
  const [width, setWidth] = useState(0)
  const dark = state.stage !== 'review'
  useEffect(() => {
    if (width)
      ref.current?.scrollTo({
        x: Math.max(
          0,
          Math.min(
            filmOrder.length * filmPitch - width,
            (filmOrder.indexOf(state.film) + 0.5) * filmPitch - width / 2,
          ),
        ),
        animated: false,
      })
  }, [state.film, width])
  return (
    <View style={s.rail} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <ScrollView
        ref={ref}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={s.track}
      >
        {filmOrder.map((id) => (
          <FilmTile
            pro={state.output.pro}
            key={id}
            id={id}
            selected={state.film === id}
            dark={dark}
            studio={!dark}
            disabled={disabled}
            press={(event) =>
              permitted(films[id], state.output.pro ? 'pro' : 'free')
                ? send('film', id)
                : open(id, event)
            }
          />
        ))}
      </ScrollView>
    </View>
  )
}

export function FilmLibrary({ state, send, close, initial }: PickerProps & { initial?: Film }) {
  const [film, setFilm] = useState(initial ?? state.film)
  const item = films[film]
  const upgrade = useUpgrade({ state, send })
  const locked = !permitted(item, state.output.pro ? 'pro' : 'free')
  const { height, width } = useWindowDimensions()
  const size = Math.floor(Math.min(94, (width - 96) / 3, Math.max(44, (height - 462) / 3)))
  return (
    <View style={s.panel}>
      <View style={s.grid}>
        {filmOrder.map((id) => (
          <FilmTile
            pro={state.output.pro}
            key={id}
            id={id}
            studio={state.tab === 'film'}
            grid={size}
            selected={film === id}
            press={() => setFilm(id)}
          />
        ))}
      </View>
      {locked && (
        <Text accessibilityRole="alert" style={ui.body}>
          {item.name} is a Sinta Pro film.
        </Text>
      )}
      <Action
        label={'Use ' + item.name}
        onPress={() => {
          if (locked)
            upgrade.show(item.name + ' film', (next) => {
              next('film', film)
              close()
            })
          else {
            send('film', film)
            close()
          }
        }}
      />
      <Action quiet label="Cancel" onPress={close} />
      {upgrade.dialog}
    </View>
  )
}

// Keep the same face position on both sides of the divider. The reference
// anchors the 3:4 photo 29% down the available vertical crop.
function BackdropPhoto({ uri, width, height }: { uri: string; width: number; height: number }) {
  const full = Math.max(height, (width * 4) / 3)
  return (
    <Image
      source={{ uri }}
      style={{ position: 'absolute', left: 0, width, height: full, top: (height - full) * 0.29 }}
    />
  )
}

function Comparison({
  wall,
  files,
  width,
  height,
}: {
  wall: Wall
  files: Record<Wall, string>
  width: number
  height: number
}) {
  const base = wall === 'velvet' ? 'walnut' : 'velvet'
  const [fraction, setFraction] = useState(0.5)
  const move = (value: number) => setFraction(Math.max(0, Math.min(1, value)))
  const drag = (event: GestureResponderEvent) => move(event.nativeEvent.locationX / width)
  const left = width * fraction
  return (
    <View
      style={StyleSheet.absoluteFill}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={walls[base].name + ' versus ' + walls[wall].name}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(100 * fraction) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) =>
        move(fraction + (e.nativeEvent.actionName === 'increment' ? 0.1 : -0.1))
      }
      onStartShouldSetResponder={() => true}
      onResponderGrant={drag}
      onResponderMove={drag}
      onResponderTerminationRequest={() => false}
    >
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View style={{ width: left, height: '100%', overflow: 'hidden' }}>
          <BackdropPhoto uri={files[base]} width={width} height={height} />
        </View>
        <View style={[s.divider, { left: left - 1 }]}>
          <Text style={s.grip}>↔</Text>
        </View>
        <Text style={[s.tag, { left: 14 }]}>{walls[base].name}</Text>
        <Text style={[s.tag, { right: 14 }]}>{walls[wall].name}</Text>
      </View>
    </View>
  )
}

const materials = {
  velvet: require('../../../assets/swatches/velvet.jpg'),
  walnut: require('../../../assets/swatches/walnut.jpg'),
  onyx: require('../../../assets/swatches/onyx.jpg'),
  mocha: require('../../../assets/swatches/mocha.jpg'),
  sunset: require('../../../assets/swatches/sunset.jpg'),
  ivory: require('../../../assets/swatches/ivory.jpg'),
  dots: require('../../../assets/swatches/dots.jpg'),
  stars: require('../../../assets/swatches/stars.jpg'),
} satisfies Record<Wall, number>
export function BackdropPicker({
  state,
  send,
  close,
  compare,
  setCompare,
}: PickerProps & { compare: boolean; setCompare: (on: boolean) => void }) {
  const [wall, setWall] = useState(state.wall)
  const [film, setFilm] = useState(state.film)
  const { files, failed, retry } = useBackdropPreviews(state, film)
  const { height, width } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const size = width - 30
  const sceneHeight = Math.max(166, height - insets.top - insets.bottom - 391)
  const info = useSheet<'help'>()
  const pair = film === 'sepia' ? 'Undo sepia' : 'Try sepia'
  const back = compare ? () => setCompare(false) : close
  const upgrade = useUpgrade({ state, send })
  const tier = state.output.pro ? 'pro' : 'free'
  const locked = !permitted(walls[wall], tier)
  return (
    <Modal visible onRequestClose={back}>
      <SafeAreaView style={{ flex: 1, backgroundColor: color.booth }} onAccessibilityEscape={back}>
        <StatusBar style="light" />
        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingBottom: 2 }}>
          <Navigation
            title={compare ? 'Compare' : 'Backdrops'}
            dark
            back={back}
            end={
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="About backdrops"
                onPress={info.show('help')}
                style={s.help}
              >
                {state.output.pro ? <Tag /> : <Text style={s.free}>FREE</Text>}
              </Pressable>
            }
          />
          <View style={[s.scene, { width: size, height: sceneHeight }]}>
            {files ? (
              <>
                <BackdropPhoto uri={files[wall]} width={size} height={sceneHeight} />
                {compare ? (
                  <Comparison wall={wall} files={files} width={size} height={sceneHeight} />
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Compare"
                    style={s.compare}
                    onPress={() => setCompare(true)}
                  >
                    <Glyph name="eye" size={20} />
                    <Text style={s.light}>Compare</Text>
                  </Pressable>
                )}
              </>
            ) : failed ? (
              <Action label="Retry previews" onPress={retry} />
            ) : (
              <ActivityIndicator accessibilityLabel="Preparing backdrops" color={color.primary} />
            )}
          </View>
          {compare ? (
            <Text style={s.note}>Drag the divider to compare both backgrounds.</Text>
          ) : (
            <>
              <View style={s.tools}>
                <Text
                  accessibilityRole="header"
                  accessibilityValue={{
                    text: films[film].name + ' film · Applies to all ' + state.count + ' shots',
                  }}
                  style={s.wallName}
                >
                  {walls[wall].name}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={pair}
                  style={s.pair}
                  onPress={() =>
                    setFilm(
                      film === 'sepia' ? (state.film === 'sepia' ? 'velvet' : state.film) : 'sepia',
                    )
                  }
                >
                  <Text style={s.pairText}>{pair}</Text>
                  <Text style={s.pairText}> ›</Text>
                </Pressable>
              </View>
              <View style={[s.grid, { marginHorizontal: 14, rowGap: 10 }]}>
                {wallOrder.map((id) => (
                  <Pressable
                    key={id}
                    accessibilityRole="button"
                    accessibilityLabel={
                      walls[id].name + (permitted(walls[id], tier) ? '' : ', Pro')
                    }
                    accessibilityState={{ selected: id === wall }}
                    onPress={() => setWall(id)}
                    style={[s.tile, { width: '25%', gap: 6 }]}
                  >
                    <View style={[s.square, id === wall && s.chosenWall]}>
                      <Image source={materials[id]} resizeMode="cover" style={s.wall} />
                    </View>
                    {!permitted(walls[id], tier) && <Text style={s.wallBadge}>PRO</Text>}
                    <Text style={[s.wallLabel, id === wall && { color: '#FFD299' }]}>
                      {walls[id].name}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}
          {upgrade.dialog}
          <Sheet
            visible={info.page === 'help'}
            title="Backdrops"
            copy="Shoot with your surroundings visible. Velvet is applied after capture. Tap Backdrop in Review shots to change it."
            close={info.close}
            restore={info.restore}
          >
            <Action label="Done" onPress={info.close} />
            <Action
              quiet
              label="Reset"
              onPress={() => {
                setWall('velvet')
                setFilm(state.film)
                setCompare(false)
                info.close()
              }}
            />
          </Sheet>
          <View style={s.footer}>
            <Action
              light
              label={'Use ' + walls[wall].name}
              disabled={!files}
              onPress={() => {
                if (!files) return
                if (locked)
                  upgrade.show(walls[wall].name + ' backdrop', (next) => {
                    next('recipe', wall + ':' + film)
                    close()
                  })
                else {
                  send('recipe', wall + ':' + film)
                  close()
                }
              }}
            />
            <Action quiet light label={compare ? 'Back to collection' : 'Cancel'} onPress={back} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  )
}

const s = StyleSheet.create({
  rail: { width: '100%', flexGrow: 0 },
  track: { alignItems: 'flex-start' },
  quick: { width: filmPitch },
  tile: { alignItems: 'center', gap: 3, minHeight: 44 },
  ring: { padding: 2, borderWidth: 2, borderRadius: 13, borderColor: 'transparent' },
  square: { borderRadius: 10 },
  chosenWall: { outlineWidth: 2, outlineColor: '#FFD299', outlineOffset: 3 },
  label: { fontSize: 13, color: color.ink, fontFamily: font.normal, textAlign: 'center' },
  selected: { color: color.primary, fontFamily: font.bold },
  book: { fontFamily: font.book, fontSize: 14 },
  logo: { ...type.display, fontSize: 15, letterSpacing: 0 },
  light: { color: color.cream, fontFamily: font.normal },
  badge: {
    position: 'absolute',
    top: 5,
    right: 4,
    fontFamily: font.bold,
    fontSize: 9,
    color: '#6B3212',
    backgroundColor: '#F2D9AA',
    paddingHorizontal: 4,
    paddingVertical: 3,
    borderRadius: 5,
    overflow: 'hidden',
  },
  panel: { gap: 8 },
  footer: { marginTop: 'auto', marginHorizontal: 28, paddingTop: 10 },
  wallName: { ...type.italic, fontSize: 23, color: '#FFF8EB', flex: 1 },
  wallLabel: { fontSize: 12, color: '#FFF8EB' },
  wallBadge: {
    position: 'absolute',
    top: 1,
    right: 5,
    fontSize: 8,
    letterSpacing: 1.1,
    fontWeight: '600',
    paddingVertical: 3,
    paddingHorizontal: 4,
    backgroundColor: '#F2D9AA',
    color: '#6B3212',
    borderRadius: 7,
    overflow: 'hidden',
  },
  free: {
    fontWeight: '600',
    letterSpacing: 1.1,
    fontSize: 11,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 7,
    backgroundColor: '#FFFFFF23',
    overflow: 'hidden',
    color: '#FFF1DE',
  },
  help: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' },
  pair: { minHeight: 44, flexDirection: 'row', alignItems: 'center' },
  pairText: { color: '#FFDBAC', fontSize: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 },
  tools: {
    flexDirection: 'row',
    marginHorizontal: 21,
    marginTop: 14,
    marginBottom: 9,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  scene: {
    backgroundColor: '#30251D',
    marginTop: 3,
    overflow: 'hidden',
    borderRadius: 21,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wall: {
    width: 74,
    height: 49,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: color.stage,
  },
  compare: {
    position: 'absolute',
    bottom: 14,
    right: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    minHeight: 44,
    justifyContent: 'center',
    backgroundColor: '#18120EC9',
    borderRadius: 26,
  },
  tag: {
    position: 'absolute',
    top: 14,
    fontSize: 13,
    color: color.cream,
    backgroundColor: '#1A110EC7',
    borderRadius: 24,
    paddingHorizontal: 14,
    paddingVertical: 10,
    overflow: 'hidden',
  },
  divider: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: color.cream,
    justifyContent: 'center',
    alignItems: 'center',
  },
  grip: {
    width: 36,
    lineHeight: 36,
    textAlign: 'center',
    borderRadius: 18,
    overflow: 'hidden',
    fontSize: 20,
    fontFamily: font.bold,
    color: color.ink,
    backgroundColor: color.cream,
  },
  note: {
    color: '#DFD6CB',
    marginTop: 18,
    marginHorizontal: 26,
    fontSize: 14,
    fontFamily: font.normal,
    textAlign: 'center',
  },
})
