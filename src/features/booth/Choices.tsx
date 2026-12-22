import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { color, font } from '../../theme/tokens'
import { layouts, type Layout } from '../../domain/catalog'
import { Tag } from '../../ui/Artwork'

const frameSize = { trio: [13, 13], duo: [15, 20], instant: [18, 23], four: [15, 17] } as const

export function Diagram({ id }: { id: Layout }) {
  const [width, height] = frameSize[id]
  const two = id === 'instant' || id === 'four'
  return (
    <View style={[s.print, { width: (two ? width * 2 + 2 : width) + 6 }]}>
      {Array.from({ length: layouts[id].shots }, (_, i) => (
        <View key={i} style={{ width, height, backgroundColor: '#E1D2B8' }} />
      ))}
    </View>
  )
}

export function ChoiceName({ name, selected }: { name: string; selected: boolean }) {
  return <Text style={[s.name, selected && s.selected]}>{name}</Text>
}

export function Choice({
  selected,
  locked,
  name,
  label,
  press,
  children,
}: {
  selected: boolean
  locked: boolean
  name: string
  label: string
  press: () => void
  children: ReactNode
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={press}
      style={s.choice}
    >
      <View style={[s.tile, selected && s.active]}>{children}</View>
      {locked && (
        <View style={s.badge}>
          <Tag />
        </View>
      )}
      <ChoiceName name={name} selected={selected} />
    </Pressable>
  )
}

export const choices = StyleSheet.create({
  row: {
    minHeight: 152,
    alignItems: 'center',
    flexDirection: 'row',
    marginHorizontal: 10,
    justifyContent: 'space-evenly',
  },
  inSheet: { marginHorizontal: -12, minHeight: 115 },
  sample: {
    width: 34,
    height: 45,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 2 },
  },
})
const s = StyleSheet.create({
  choice: { flex: 1, alignItems: 'center', gap: 9 },
  tile: {
    backgroundColor: '#EAE1D2',
    width: '88%',
    maxWidth: 70,
    height: 66,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  active: { outlineColor: color.primary, outlineWidth: 2, backgroundColor: '#EBD6C6' },
  badge: { position: 'absolute', right: 1, top: 0 },
  print: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 2,
    backgroundColor: '#27211D',
    padding: 3,
    paddingBottom: 7,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 2 },
  },
  name: {
    fontFamily: font.normal,
    fontSize: 15,
    letterSpacing: -0.2,
    color: '#271E18',
    textAlign: 'center',
  },
  selected: { fontFamily: font.bold, color: color.primary },
})
