import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { Navigation } from '../../ui/Artwork'
import { Action, ui } from '../../ui/Controls'
import { color, type } from '../../theme/tokens'
import type { ScreenProps } from './session'

export function ImportOrder({ state, send }: ScreenProps) {
  const count = state.shots.length
  return (
    <SafeAreaView style={ui.page}>
      <StatusBar style="dark" />
      <Navigation title="Photo order" label="Cancel" back={() => send('cancelImport')} />
      <ScrollView contentContainerStyle={[ui.content, { paddingHorizontal: 24 }]}>
        <Text style={ui.kicker}>
          {count < 3 ? 'Duo' : 'Trio'} · {count} {count === 1 ? 'photo' : 'photos'}
        </Text>
        <Text style={ui.body}>
          {count === 1
            ? 'Choose at least one more photo.'
            : count === 4
              ? 'Trio uses the first three. Your fourth photo stays in this draft.'
              : 'Tap a photo to change its place.'}
        </Text>
        <View style={s.grid}>
          {state.shots.map(({ id, uri }, index) => (
            <View key={id} style={[s.tile, index === state.selected && s.selected]}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: index === state.selected }}
                accessibilityLabel={'Photo ' + (index + 1)}
                onPress={() => send('select', id)}
                style={s.photo}
              >
                <Image source={{ uri }} style={s.image} />
                <Text style={s.label}>Shot 0{index + 1}</Text>
              </Pressable>
              {index === state.selected && count > 1 && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={index === count - 1 ? 'Move left' : 'Move right'}
                  style={s.move}
                  onPress={() => send('move')}
                >
                  <Text style={s.link}>↕ Move</Text>
                </Pressable>
              )}
            </View>
          ))}
        </View>
        {state.message && (
          <Text accessibilityRole="alert" style={ui.body}>
            {state.message}
          </Text>
        )}
        <View style={{ marginTop: 'auto' }}>
          {count < 4 && <Action quiet label="Add photos" onPress={() => send('photos', 'add')} />}
          <Action label="Create strip" disabled={count < 2} onPress={() => send('create')} />

          <Action quiet label="Change selection" onPress={() => send('photos')} />
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}
const s = StyleSheet.create({
  grid: { gap: 4 },
  tile: {
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderColor: '#8A74652D',
  },
  photo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 24 },
  selected: { borderColor: color.primary },
  image: { aspectRatio: 0.75, width: 94, borderRadius: 2 },
  label: { ...type.journal, fontSize: 18, color: '#271E18', flex: 1 },
  move: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
  link: { fontSize: 15, color: color.primary },
})
