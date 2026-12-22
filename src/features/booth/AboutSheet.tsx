import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { filmOrder, layoutOrder, papers, wallOrder } from '../../domain/catalog'
import { color, font, type } from '../../theme/tokens'
import { Glyph } from '../../ui/Artwork'
import { Sheet, ui, type useSheet } from '../../ui/Controls'
import { SymbolView } from './native'

type Props = {
  sheet: ReturnType<typeof useSheet<'about'>>
  pro: boolean
}

export function AboutSheet({ sheet, pro }: Props) {
  const { width } = useWindowDimensions()
  const sections = [
    {
      icon: 'curtain',
      title: 'How backdrops work',
      text: 'Velvet appears after the last shot. To change it, tap Backdrop in Review shots or Print studio.',
    },
    {
      icon: 'save',
      title: pro ? 'Unlimited exports' : 'Your free export',
      text: pro
        ? 'Save or share as often as you like. Choose Standard (1080 px) or HD (2160 px), with or without the Sinta signature.'
        : 'Save or share one 1080 px print with the Sinta signature each day. Your free export resets at local midnight.',
    },
    {
      icon: 'film',
      title: pro ? 'Your Pro tools' : 'Sinta Pro',
      text: pro
        ? `All ${filmOrder.length} films, ${wallOrder.length} backdrops, ${layoutOrder.length} layouts and ${Object.keys(papers).length} papers are yours for life. Add captions and fine-tune your film in Print studio.`
        : 'One purchase unlocks all films, backdrops, layouts and papers. Export in HD as often as you like, with or without a signature.',
    },
    {
      icon: 'lock',
      title: 'Photo privacy',
      text: 'Sinta edits photos on your iPhone without uploading them. Manage local copies in Privacy & storage.',
    },
  ] as const
  return (
    <Sheet
      title="About Sinta"
      titleStyle={s.title}
      draggable
      visible={sheet.page === 'about'}
      close={sheet.close}
      restore={sheet.restore}
    >
      <View>
        {sections.map(({ icon, title, text }, index) => (
          <View
            key={icon}
            style={[
              s.section,
              width < 390 && s.compact,
              index < sections.length - 1 && ui.separator,
            ]}
          >
            {icon === 'lock' ? (
              <SymbolView symbol="lock" dark accessible={false} style={s.lock} />
            ) : (
              <Glyph name={icon} tint={color.primary} size={22} />
            )}
            <View style={s.copy}>
              <Text accessibilityRole="header" style={s.heading}>
                {title}
              </Text>
              <Text style={s.body}>{text}</Text>
            </View>
          </View>
        ))}
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={sheet.close}
        style={({ pressed }) => [ui.action, pressed && ui.dim]}
      >
        <Text style={[ui.actionText, ui.nextLabel]}>Done</Text>
      </Pressable>
    </Sheet>
  )
}

const s = StyleSheet.create({
  title: { ...type.italic, fontWeight: '400', letterSpacing: -1 },
  section: { flexDirection: 'row', gap: 14, paddingVertical: 16 },
  compact: { paddingVertical: 13 },
  lock: { width: 22, height: 22 },
  copy: { flex: 1, gap: 5 },
  heading: { fontFamily: font.bold, fontSize: 16, lineHeight: 21, color: '#291E19' },
  body: { fontFamily: font.normal, fontSize: 15, lineHeight: 21, color: '#624E43' },
})
