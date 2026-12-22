import { Image, StyleSheet, Text, View } from 'react-native'
import { demoPoses } from '../../../assets/development/poses'
import { color, type } from '../../theme/tokens'

// Prototype portraits stay in development. The release artwork uses the original landscapes until portrait licensing is confirmed.
const studies = [
  ['#8C4548', '#F2A05E', '#B55234', '#672825'],
  ['#394F59', '#E6C297', '#667371', '#213F41'],
  ['#AD4540', '#FFD49B', '#C96441', '#7E2829'],
] as const

type Story = 'welcome' | 'how' | 'privacy' | 'access'
function Strip({ back, height, page }: { back?: boolean; height: number; page: Story }) {
  const paired = page === 'welcome',
    trio = page === 'how',
    wide = !paired && !trio
  const width = wide ? height * 1.38 : height * (paired ? 0.394 : 0.325)
  const ink = trio || back
  const sepia = !!back,
    mono = page === 'privacy'
  const frameWidth = (width - 16 - (wide ? 4 : 0)) / (wide ? 2 : 1)
  const frameHeight = (height - 40 - (trio ? 8 : wide ? 0 : 4)) / (trio ? 3 : wide ? 1 : 2)
  const sourceWidth = Math.max(frameWidth, frameHeight * 0.75) + 1
  const sourceHeight = (sourceWidth * 4) / 3
  return (
    <View
      style={[
        s.strip,
        {
          height,
          width,
          padding: 8,
          backgroundColor: ink ? '#11100F' : '#FFF9E9',
          transform: [
            { translateX: paired ? width * (back ? -0.45 : 0.45) : 0 },
            { translateY: paired ? (back ? -9 : 11) : 0 },
            { rotate: paired ? (back ? '-10deg' : '9deg') : '-5deg' },
          ],
        },
      ]}
    >
      <View style={{ flex: 1, gap: 4, flexDirection: wide ? 'row' : 'column' }}>
        {studies.slice(0, trio ? 3 : 2).map((_, i) => {
          const pose = i + (paired && !back ? 2 : 0)
          if (__DEV__ && demoPoses)
            return (
              <View key={i} style={s.pose}>
                <Image
                  accessible={false}
                  source={demoPoses}
                  style={{
                    position: 'absolute',
                    width: sourceWidth * 2,
                    height: sourceHeight * 2,
                    left: (frameWidth - sourceWidth) / 2 - (pose % 2) * sourceWidth,
                    top: (frameHeight - sourceHeight) / 2 - Math.floor(pose / 2) * sourceHeight,
                  }}
                />
                {sepia && (
                  <View
                    style={[
                      StyleSheet.absoluteFill,
                      { backgroundColor: '#C68D51', mixBlendMode: 'color' },
                    ]}
                  />
                )}
                {mono && (
                  <View
                    style={[
                      StyleSheet.absoluteFill,
                      { backgroundColor: '#666666', mixBlendMode: 'color' },
                    ]}
                  />
                )}
              </View>
            )
          const [sky, light, far, near] = studies[(i + (back ? 1 : 0)) % 3]!
          return (
            <View
              key={sky}
              style={[
                s.pose,
                {
                  backgroundColor: light,
                  backgroundImage: 'linear-gradient(180deg, ' + sky + ', ' + light + ')',
                },
              ]}
            >
              <View
                style={[s.sun, { left: i === 1 ? '17%' : '54%', top: i === 2 ? '14%' : '24%' }]}
              />
              <View
                style={[
                  s.hill,
                  { left: '-50%', bottom: i === 1 ? '-59%' : '-52%', backgroundColor: far },
                ]}
              />
              <View
                style={[
                  s.hill,
                  { right: '-55%', bottom: i === 0 ? '-63%' : '-46%', backgroundColor: near },
                ]}
              />
              <Text style={[s.star, { left: i === 1 ? '70%' : '15%', fontSize: width * 0.21 }]}>
                ✦
              </Text>
            </View>
          )
        })}
      </View>
      <Text
        allowFontScaling={false}
        style={{
          ...type.display,
          fontSize: 19,
          letterSpacing: -1,
          height: 24,
          textAlign: 'left',
          paddingHorizontal: 2,
          color: ink ? '#F3D7AA' : '#4A231A',
        }}
      >
        Sinta
      </Text>
    </View>
  )
}

export function StoryArt({ height, page = 'welcome' }: { height: number; page?: Story }) {
  return (
    <View style={[s.art, { height: height + 32 }]} accessibilityElementsHidden>
      {page === 'welcome' && <Strip page={page} height={height} back />}
      <Strip page={page} height={height} />
    </View>
  )
}
const s = StyleSheet.create({
  art: { alignItems: 'center', justifyContent: 'center' },
  strip: {
    position: 'absolute',
    shadowColor: '#210700',
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.32,
    shadowRadius: 10,
  },
  pose: { flex: 1, overflow: 'hidden' },
  sun: {
    width: '31%',
    aspectRatio: 1,
    borderRadius: 100,
    position: 'absolute',
    backgroundColor: '#FFF0C0',
  },
  hill: { position: 'absolute', width: '148%', height: '96%', borderRadius: 100 },
  star: { position: 'absolute', top: '8%', color: color.cream },
})
