import { Image, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native'
import type { ReactNode } from 'react'
import { color, type } from '../theme/tokens'

// Rasterized from the prototype's 24-unit line drawings, tinted at the point of use.
const drawings = {
  back: require('../../assets/icons/back.png'),
  next: require('../../assets/icons/next.png'),
  booth: require('../../assets/icons/booth.png'),
  curtain: require('../../assets/icons/curtain.png'),
  film: require('../../assets/icons/film.png'),
  grid: require('../../assets/icons/grid.png'),
  eye: require('../../assets/icons/eye.png'),
  timer: require('../../assets/icons/timer.png'),
  flash: require('../../assets/icons/flash.png'),
  flashOff: require('../../assets/icons/flashOff.png'),
  pic: require('../../assets/icons/pic.png'),
  flip: require('../../assets/icons/flip.png'),
  strip: require('../../assets/icons/strip.png'),
  landscape: require('../../assets/icons/landscape.png'),
  library: require('../../assets/icons/library.png'),
  save: require('../../assets/icons/save.png'),
  share: require('../../assets/icons/share.png'),
}
export type Drawing = keyof typeof drawings

export function Glyph({
  name,
  size = 23,
  tint = '#FFF8EB',
}: {
  name: Drawing
  size?: number
  tint?: string
}) {
  return (
    <Image
      accessible={false}
      source={drawings[name]}
      resizeMode="contain"
      style={{ width: name === 'next' ? 14 : size, height: size, tintColor: tint }}
    />
  )
}

export function Navigation({
  title,
  back,
  label = 'Back',
  dark = false,
  end,
}: {
  title: string
  back: (e: GestureResponderEvent) => void
  label?: string
  dark?: boolean
  end?: ReactNode
}) {
  const tint = dark ? '#FFF8EB' : '#271E18'
  return (
    <View style={s.nav}>
      <View style={s.wing}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={back}
          style={s.back}
        >
          <Glyph name="back" tint={tint} />
        </Pressable>
      </View>
      <Text style={[s.title, { color: tint }]} accessibilityRole="header">
        {title}
      </Text>
      <View style={[s.wing, s.end]}>{end}</View>
    </View>
  )
}

export function Tag({ pro = true, dark = false }: { pro?: boolean; dark?: boolean }) {
  return <Text style={[s.tag, !pro && (dark ? s.darkFree : s.free)]}>{pro ? 'PRO' : 'FREE'}</Text>
}
export function Texture({ surface }: { surface: 'curtain' | 'paper' }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Image
        source={
          surface === 'curtain'
            ? require('../../assets/surfaces/curtain.png')
            : require('../../assets/surfaces/paper.png')
        }
        accessible={false}
        resizeMode="stretch"
        style={s.texture}
      />
    </View>
  )
}
export function Curtain() {
  return <Texture surface="curtain" />
}

const s = StyleSheet.create({
  texture: { width: '100%', height: '100%' },
  nav: { minHeight: 62, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  wing: { flex: 1, minWidth: 44 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  end: { alignItems: 'flex-end' },
  title: { ...type.title, textAlign: 'center', flexShrink: 1 },
  tag: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1,
    backgroundColor: '#F2D9AA',
    color: '#6B3212',
    paddingVertical: 4,
    paddingHorizontal: 6,
    borderRadius: 6,
    overflow: 'hidden',
  },
  free: { backgroundColor: '#E7DFD1', color: '#643C2B' },
  darkFree: {
    backgroundColor: '#16100DBB',
    color: color.cream,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 11,
  },
})
