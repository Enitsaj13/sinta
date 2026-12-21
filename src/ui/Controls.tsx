import { useRef, useState, type ReactNode } from 'react'
import {
  AccessibilityInfo,
  Animated,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  type GestureResponderEvent,
  type TextStyle,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Glyph, Tag } from './Artwork'
import { color, font, radius, spacing, type } from '../theme/tokens'

type Tap = (event: GestureResponderEvent) => void
type Trigger = Parameters<typeof AccessibilityInfo.sendAccessibilityEvent>[0]

export function useSheet<K extends string>() {
  const [page, set] = useState<K | null>(null)
  const origin = useRef<Trigger | number | null>(null)
  return {
    page,
    show: (key: K) => (event?: GestureResponderEvent) => {
      origin.current = event?.currentTarget ?? null
      set(key)
    },
    close: () => set(null),
    restore: () => {
      if (typeof origin.current === 'number')
        AccessibilityInfo.setAccessibilityFocus(origin.current)
      else if (origin.current?.isConnected)
        AccessibilityInfo.sendAccessibilityEvent(origin.current, 'focus')
      origin.current = null
    },
  }
}

export function Action({
  label,
  onPress,
  light,
  quiet,
  disabled,
  next,
}: {
  label: string
  onPress: Tap
  light?: boolean
  quiet?: boolean
  next?: boolean
  disabled?: boolean
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        quiet ? ui.quiet : ui.action,
        next && ui.next,
        light && !quiet && { backgroundColor: color.cream },
        (pressed || disabled) && ui.dim,
      ]}
    >
      <Text
        style={[
          quiet ? ui.link : ui.actionText,
          next && ui.nextLabel,
          light && { color: quiet ? color.cream : '#611B14' },
        ]}
      >
        {label}
      </Text>
      {next && <Glyph name="next" size={16} />}
    </Pressable>
  )
}

export function Row({
  label,
  value,
  onPress,
  selected,
  disabled,
  toggle,
  option,
  children,
}: {
  label: string
  value?: string
  onPress?: Tap
  selected?: boolean
  disabled?: boolean
  option?: boolean
  toggle?: boolean
  children?: ReactNode
}) {
  return (
    <Pressable
      accessibilityRole={toggle !== undefined ? 'switch' : onPress ? 'button' : 'text'}
      accessibilityLabel={label}
      accessibilityValue={value ? { text: value } : undefined}
      accessibilityState={{ selected, checked: toggle, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        ui.row,
        option ? ui.option : ui.separator,
        option && selected && ui.picked,
        (pressed || disabled) && ui.dim,
      ]}
    >
      {children}
      <Text style={[ui.label, option && selected && ui.selected]}>{label}</Text>
      {toggle !== undefined ? (
        <Switch
          accessible={false}
          pointerEvents="none"
          value={toggle}
          trackColor={{ true: color.primary }}
        />
      ) : value === 'PRO' || value === 'FREE' ? (
        <Tag pro={value === 'PRO'} />
      ) : selected ? (
        <Text style={ui.check}>✓</Text>
      ) : (
        <Text style={ui.detail}>
          {value}
          {onPress && selected === undefined && !disabled ? '  ›' : ''}
        </Text>
      )}
    </Pressable>
  )
}

export function Sheet({
  title,
  copy,
  kicker,
  draggable = false,
  titleStyle,
  visible,
  close,
  restore,
  children,
}: {
  title: string
  kicker?: string
  draggable?: boolean
  titleStyle?: TextStyle
  copy?: string
  visible: boolean
  close: () => void
  restore: () => void
  children: ReactNode
}) {
  const [slide] = useState(() => new Animated.Value(0))
  const heading = useRef<Trigger>(null)
  const insets = useSafeAreaInsets()
  const drag = draggable
    ? PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderMove: (_, { dy }) => slide.setValue(Math.max(0, dy)),
        onPanResponderRelease: (_, { dy, vy }) => {
          if (dy > 72 || (dy > 20 && vy > 0.6)) close()
          else slide.setValue(0)
        },
        onPanResponderTerminate: () => slide.setValue(0),
      })
    : null
  const header = (
    <>
      <View style={ui.handle} />
      {kicker && <Text style={ui.eyebrow}>{kicker}</Text>}
      <Text accessibilityRole="header" accessible ref={heading} style={[ui.sheetTitle, titleStyle]}>
        {title}
      </Text>
    </>
  )
  return (
    <Modal
      transparent
      visible={visible}
      animationType="none"
      onRequestClose={close}
      onDismiss={restore}
      onShow={() => {
        slide.setValue(0)
        void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
          if (!reduced && heading.current) {
            slide.setValue(30)
            Animated.timing(slide, { toValue: 0, duration: 190, useNativeDriver: true }).start()
          }
        })
        if (heading.current) AccessibilityInfo.sendAccessibilityEvent(heading.current, 'focus')
      }}
    >
      <View
        style={[ui.scrim, { paddingTop: insets.top + 12 }]}
        accessibilityViewIsModal
        onAccessibilityEscape={close}
      >
        <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={close} />
        <Animated.View style={[ui.sheet, { transform: [{ translateY: slide }] }]}>
          {drag && (
            <View style={ui.sheetContent} {...drag.panHandlers}>
              {header}
            </View>
          )}
          <ScrollView
            bounces={false}
            contentContainerStyle={[
              ui.sheetContent,
              { paddingBottom: Math.max(24, insets.bottom) },
            ]}
          >
            {!drag && header}
            {copy && <Text style={ui.sheetBody}>{copy}</Text>}
            {children}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  )
}

export const ui = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.ivory },
  content: { flexGrow: 1, paddingHorizontal: spacing.page, paddingBottom: 16, gap: spacing.gap },
  title: { ...type.title, textAlign: 'center', color: color.ink },
  body: {
    fontFamily: font.normal,
    fontSize: 16,
    lineHeight: 23,
    color: '#66564A',
    textAlign: 'center',
  },
  kicker: {
    ...type.mono,
    fontSize: 12,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
    color: '#9A2921',
    marginTop: 12,
    marginLeft: 4,
  },
  group: { alignSelf: 'stretch' },
  row: {
    minHeight: 49,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 1,
    paddingVertical: 10,
    gap: 10,
  },
  separator: {
    borderBottomColor: '#8A74652D',
    borderBottomWidth: 1,
  },
  option: {
    minHeight: 55,
    borderColor: '#D9CABB',
    borderRadius: 13,
    borderWidth: 1,
    marginVertical: 4,
    paddingHorizontal: 12,
  },
  picked: { backgroundColor: '#F5E5D9', borderColor: color.primary },
  selected: { color: '#8E211A', fontFamily: font.bold },
  label: { flex: 1, fontFamily: font.normal, fontSize: 15, color: '#271E18' },
  detail: { fontFamily: font.normal, fontSize: 14, color: '#94291F', flexShrink: 1 },
  check: { color: color.primary, fontSize: 20, fontWeight: '600' },
  action: {
    alignSelf: 'stretch',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: color.primary,
    borderRadius: radius.button,
    minHeight: 55,
    padding: 12,
  },
  actionText: { fontSize: 16, fontWeight: '600', color: color.white, textAlign: 'center' },
  next: {
    minHeight: 54,
    flexDirection: 'row',
    gap: 9,
    marginHorizontal: 28,
    shadowColor: '#5B2A21',
    shadowOpacity: 0.07,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 3 },
  },
  nextLabel: { ...type.italic, fontWeight: '400', fontSize: 22, letterSpacing: -0.5 },
  quiet: { justifyContent: 'center', minHeight: spacing.touch, paddingHorizontal: 8 },
  link: { textAlign: 'center', fontSize: 15, fontFamily: font.normal, color: '#961D19' },
  dim: { opacity: 0.55 },
  scrim: { flex: 1, backgroundColor: '#13090388', justifyContent: 'flex-end' },
  sheet: {
    flexShrink: 1,
    overflow: 'hidden',
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    backgroundColor: '#FAF4E9',
  },
  sheetTitle: {
    ...type.display,
    color: '#251A14',
    fontSize: 29,
    textAlign: 'center',
    paddingHorizontal: 4,
  },
  sheetBody: {
    fontSize: 15,
    lineHeight: 22,
    maxWidth: 311,
    color: '#66564A',
    textAlign: 'center',
    alignSelf: 'center',
    marginBottom: 6,
  },
  eyebrow: { ...type.mono, fontSize: 11, color: '#89231E', textAlign: 'center' },
  sheetContent: { paddingTop: 13, paddingHorizontal: 24, gap: 12 },
  handle: {
    alignSelf: 'center',
    height: 5,
    width: 42,
    marginBottom: 9,
    borderRadius: 2,
    backgroundColor: '#C9BFB4',
  },
})
