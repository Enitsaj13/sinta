import { type ComponentRef, useRef } from 'react'
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import type { ScreenProps } from './session'

type Size = { width: number; height: number }

// UIScrollView expects the rectangle in the unscaled photo's coordinates.
export function zoomRect({ width, height }: Size, x: number, y: number, reset: boolean) {
  if (reset) return { x: 0, y: 0, width, height }
  return {
    x: Math.max(0, Math.min(x - width / 4, width / 2)),
    y: Math.max(0, Math.min(y - height / 4, height / 2)),
    width: width / 2,
    height: height / 2,
  }
}

function ZoomPhoto({ size, uri, number }: { size: Size; uri: string; number: number }) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null)
  const zoomed = useRef(false)
  const tap = useRef<{ time: number; x: number; y: number } | null>(null)
  function zoom(x: number, y: number) {
    scroll.current?.scrollResponderZoomTo({
      ...zoomRect(size, x, y, zoomed.current),
      animated: true,
    })
  }
  function updateZoom(scale: number) {
    zoomed.current = scale > 1.01
  }

  return (
    <ScrollView
      ref={scroll}
      testID="shot-zoom"
      style={[s.photo, size]}
      minimumZoomScale={1}
      maximumZoomScale={4}
      bounces={false}
      bouncesZoom={false}
      showsVerticalScrollIndicator={false}
      showsHorizontalScrollIndicator={false}
      contentInsetAdjustmentBehavior="never"
      scrollEventThrottle={16}
      onScroll={({ nativeEvent }) => updateZoom(nativeEvent.zoomScale ?? 1)}
      onScrollEndDrag={({ nativeEvent }) => updateZoom(nativeEvent.zoomScale ?? 1)}
    >
      <Pressable
        accessibilityRole="imagebutton"
        accessibilityLabel={'Enlarged shot ' + number}
        accessibilityHint="Zoom in or return to the whole photo"
        onAccessibilityTap={() => zoom(size.width / 2, size.height / 2)}
        onPress={({ nativeEvent: { timestamp: time, locationX: x, locationY: y } }) => {
          const previous = tap.current
          if (
            previous &&
            time - previous.time < 450 &&
            Math.hypot(previous.x - x, previous.y - y) < 32
          ) {
            tap.current = null
            zoom(x, y)
          } else {
            tap.current = { time, x, y }
          }
        }}
      >
        <Image source={{ uri }} style={size} resizeMode="contain" accessible={false} />
      </Pressable>
    </ScrollView>
  )
}

export function ShotInspector({ state, send, width, height }: ScreenProps & Size) {
  const selectedID = state.shots[state.selected]?.id
  const unit = Math.floor(Math.min((width - 36) / 3, (height - 16) / 4))
  const size = { width: unit * 3, height: unit * 4 }

  return (
    <ScrollView
      testID="shot-pager"
      horizontal
      pagingEnabled
      directionalLockEnabled
      contentOffset={{ x: state.selected * width, y: 0 }}
      showsHorizontalScrollIndicator={false}
      onMomentumScrollEnd={({ nativeEvent }) => {
        const index = Math.round(nativeEvent.contentOffset.x / width)
        const shot = state.shots[index]
        if (shot && shot.id !== selectedID) send('select', shot.id)
      }}
      style={{ width, height }}
    >
      {state.shots.map(({ id, uri }, index) => (
        <View key={id} style={[s.page, { width, height }]}>
          {index === state.selected ? (
            <ZoomPhoto size={size} uri={uri} number={index + 1} />
          ) : (
            <Image source={{ uri }} style={size} resizeMode="contain" accessible={false} />
          )}
        </View>
      ))}
    </ScrollView>
  )
}

const s = StyleSheet.create({
  page: { justifyContent: 'center', alignItems: 'center' },
  photo: { flexGrow: 0, borderRadius: 10, overflow: 'hidden' },
})
