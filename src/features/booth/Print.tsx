import { useEffect, useMemo, useState } from 'react'
import {
  Alert,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { films, layouts, papers } from '../../domain/catalog'
import {
  countdown,
  months,
  type Destination,
  type Quality,
  type SavedPrint,
} from '../../domain/printing'
import { Curtain, Glyph } from '../../ui/Artwork'
import { color, font, type } from '../../theme/tokens'
import { Action, Row, Sheet, ui, useSheet } from '../../ui/Controls'
import { useUpgrade } from './Membership'
import { StoryArt } from './StoryArt'
import { canSave, type ScreenProps, type Send } from './session'

function Reset({ at }: { at: number }) {
  const [now, tick] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  return (
    <Text style={s.clock}>
      Free export resets in{'\n'}
      {countdown(at, now)}
    </Text>
  )
}

function Waiting({ send }: { send: Send }) {
  const [late, setLate] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), 60000)
    return () => clearTimeout(timer)
  }, [])
  return late ? (
    <Action light quiet label="Stop waiting" onPress={() => send('stopWaiting')} />
  ) : null
}

type Panel = Destination | 'limit' | 'locked'
export function Print({
  state,
  send,
  edit,
  onDiscard,
  item,
}: ScreenProps & { edit: () => void; onDiscard?: () => void; item?: SavedPrint }) {
  const o = state.output
  const sheet = useSheet<Panel>()
  const upgrade = useUpgrade({ state, send })
  const [zoom, setZoom] = useState(false)
  const [requested, setRequested] = useState<Destination>(o.destination)
  const [quality, select] = useState<Quality>(item?.quality ?? (o.pro ? o.quality : 'standard'))
  const layout = layouts[item?.layout ?? state.layout]
  const signed = item?.signed ?? state.edits.signature
  const uri = item?.uri ?? state.strip
  const { width, height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const available = Math.max(196, height - insets.top - insets.bottom - 304)
  const w = item?.width ?? o.width ?? layout.width
  const h = item?.height ?? o.height ?? layout.height
  const frame = Math.min(available * (420 / 454), (Math.min(310, width - 64) * h) / w)
  const working = o.status === 'working'
  const result = o.status === 'idle' || o.status === 'working' ? null : o.status
  const current = sheet.page ?? result
  const panel = current === 'limit' && !state.allowanceUsed ? requested : current
  const allowed = item ? o.pro || !item.premium : canSave({ ...state, allowanceUsed: false })
  function open(target: Destination) {
    return () => {
      setRequested(target)
      select(item?.quality ?? (o.pro ? o.quality : 'standard'))
      sheet.show(!allowed ? 'locked' : state.allowanceUsed ? 'limit' : target)()
    }
  }
  function close() {
    sheet.close()
    if (result) send('dismissExport')
  }
  function run(target: Destination, size = quality) {
    sheet.close()
    send(target, size)
  }
  const locked = quality === 'hd' && !o.pro
  const saved = o.destination === 'save'
  const resultText = saved ? 'Saved to Photos.' : 'iOS marked your share complete.'
  function content() {
    switch (panel) {
      case 'share':
      case 'save': {
        const verb = panel === 'save' ? 'Save' : 'Share'
        const description = locked
          ? 'HD saves a 2160 px PNG. Pro includes unlimited exports and an optional signature.'
          : (quality === 'hd' ? '2160' : '1080') +
            ' px PNG ' +
            (signed ? 'with the Sinta signature.' : 'without a signature.') +
            (o.pro
              ? ' Unlimited exports.'
              : item
                ? ' Saving or sharing again uses today’s free export.'
                : ' One free save or share per day.')
        return {
          title: verb + ' your print',
          body: (
            <>
              <Text accessibilityLiveRegion="polite" style={ui.body}>
                {description}
              </Text>
              <View style={ui.group}>
                {(!item || item.quality === 'standard') && (
                  <Row
                    option
                    label="Standard · 1080 px"
                    selected={quality === 'standard'}
                    onPress={() => select('standard')}
                  />
                )}
                {(!item || item.quality === 'hd') && (
                  <Row
                    option
                    label="HD · 2160 px"
                    value={o.pro ? '' : 'PRO'}
                    selected={quality === 'hd'}
                    onPress={() => select('hd')}
                  />
                )}
              </View>
              {locked ? (
                <Action
                  label="Unlock HD"
                  onPress={() => upgrade.show('HD · 2160 px', () => select('hd'))}
                />
              ) : (
                <Action
                  label={verb + (quality === 'hd' ? ' HD' : ' standard')}
                  onPress={() => run(panel)}
                />
              )}
              <Action label="Cancel" quiet onPress={close} />
            </>
          ),
        }
      }
      case 'limit':
        return {
          title: 'Today’s export is used',
          copy: 'You’ve used your free save or share. Keep editing and export again at midnight.',
          body: (
            <>
              <Reset at={o.resetAt} />
              <Action
                label="Unlock Sinta Pro"
                onPress={() => upgrade.show('Unlimited exports', () => sheet.show(requested)())}
              />
              <Action quiet label="Done" onPress={close} />
            </>
          ),
        }
      case 'locked':
        return {
          title: 'Sinta Pro',
          copy: 'Restore your lifetime purchase or unlock Sinta Pro to export this print.',
          body: (
            <>
              <Action
                label="Unlock Sinta Pro"
                onPress={() => upgrade.show('Pro print', () => sheet.show(requested)())}
              />
              <Action quiet label="Done" onPress={close} />
            </>
          ),
        }
      case 'saved':
      case 'shared':
        return {
          title: 'Print ready',
          copy:
            resultText +
            (o.kept ? ' Find your copy in My prints.' : '') +
            (!o.pro && state.allowanceUsed
              ? ' Your next free export is available at midnight.'
              : ''),
          body: (
            <>
              {o.kept && <Action label="My prints" onPress={() => send('collection', 'open')} />}
              <Action quiet={o.kept} label="Done" onPress={close} />
            </>
          ),
        }
      case 'unsynced':
      case 'repair':
        return {
          title: 'Print ready',
          copy:
            resultText +
            (panel === 'repair'
              ? ' Your local copy needs repair.'
              : ' Sinta couldn’t update the local record.') +
            ' Free up space and retry without exporting again.',
          body: (
            <>
              <Action label="Retry local copy" onPress={() => send('repair')} />
              <Action quiet label="Done" onPress={close} />
            </>
          ),
        }
      case 'denied':
        return {
          title: 'Photos access is off',
          copy: 'Allow Sinta to add photos in Settings, or share your print instead. Your allowance is unchanged.',
          body: (
            <>
              <Action label="Open Settings" onPress={() => void Linking.openSettings()} />
              <Action quiet label="Share instead" onPress={() => run('share', o.quality)} />
              <Action quiet label="Try again" onPress={() => run('save', o.quality)} />
              <Action quiet label="Cancel" onPress={close} />
            </>
          ),
        }
      case 'storage':
      case 'failed':
      case 'interrupted':
        return {
          title:
            panel === 'interrupted'
              ? 'Export interrupted'
              : panel === 'storage'
                ? 'Couldn’t save your print'
                : 'Export failed',
          copy:
            (panel === 'interrupted'
              ? 'iOS didn’t confirm the result. Check your destination before trying again. '
              : panel === 'storage'
                ? 'Check available storage and try again. '
                : 'Your print is still here. ') + 'Your allowance is unchanged.',
          body: (
            <>
              <Action
                label="Retry export"
                onPress={() => run(o.destination, item?.quality ?? o.quality)}
              />
              {saved && (
                <Action quiet label="Share instead" onPress={() => run('share', o.quality)} />
              )}
              <Action quiet label="Cancel" onPress={close} />
            </>
          ),
        }
      case null:
        return null
      default:
        return panel satisfies never
    }
  }
  const modal = content()
  return (
    <View style={s.curtain}>
      <Curtain />
      <SafeAreaView style={s.fill}>
        <StatusBar style="light" />
        <ScrollView contentContainerStyle={s.page} accessibilityElementsHidden={!!modal}>
          <View style={s.nav}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item ? 'Back to My prints' : 'Edit'}
              style={s.side}
              disabled={working}
              onPress={edit}
            >
              <Glyph name="back" size={19} />
              <Text style={s.navText}>{item ? 'Back' : 'Edit'}</Text>
            </Pressable>
            <Text accessibilityRole="header" style={[ui.title, s.title]}>
              Your print
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Share print"
              disabled={working}
              style={[s.side, s.right]}
              onPress={open('share')}
            >
              <Glyph name="share" />
            </Pressable>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Enlarge print"
            accessibilityValue={{
              text: w + ' × ' + h + ' PNG · ' + (signed ? 'Sinta signature' : 'No signature'),
            }}
            style={[s.center, { height: available }]}
            onPress={() => setZoom(true)}
          >
            <View
              style={[
                s.mount,
                {
                  backgroundColor: papers[item?.paper ?? state.edits.paper].color,
                  height: frame,
                  width: (frame * w) / h,
                },
              ]}
            >
              <Image source={{ uri }} style={s.picture} resizeMode="contain" />
            </View>
          </Pressable>
          <Pressable
            accessibilityRole={item ? 'text' : 'button'}
            accessibilityLabel={item ? undefined : 'My prints'}
            accessibilityValue={
              item
                ? undefined
                : {
                    text:
                      films[state.film].name +
                      ' film · ' +
                      layout.name +
                      ' · ' +
                      papers[state.edits.paper].name,
                  }
            }
            disabled={working || !!item}
            onPress={() => send('collection', 'open')}
            style={s.metadata}
          >
            <Text style={s.recipe}>
              {films[item?.film ?? state.film].name} · {layout.name} ·{' '}
              {papers[item?.paper ?? state.edits.paper].name}
            </Text>
          </Pressable>
          {!o.pro && (
            <Text style={s.note}>
              {state.allowanceUsed
                ? '0 of 1 left · Resets at midnight'
                : '1 free export left today'}
            </Text>
          )}
          <Pressable
            accessibilityRole="button"
            disabled={working}
            accessibilityLabel={working ? (saved ? 'Saving…' : 'Sharing…') : 'Save image'}
            style={({ pressed }) => [ui.action, s.save, pressed && ui.dim]}
            onPress={open('save')}
          >
            <Glyph name="save" size={19} tint="#713A36" />
            <Text style={s.saveText}>
              {working ? (saved ? 'Saving…' : 'Sharing…') : 'Save image'}
            </Text>
          </Pressable>
          {working ? (
            <Waiting send={send} />
          ) : (
            <View style={s.links}>
              {item ? (
                <Action
                  quiet
                  light
                  label="Delete print"
                  onPress={() => confirmDelete([item.id], send)}
                />
              ) : (
                <Pressable accessibilityRole="button" onPress={onDiscard} style={s.again}>
                  <Glyph name="booth" size={19} />
                  <Text style={s.againText}>New session</Text>
                </Pressable>
              )}
            </View>
          )}
        </ScrollView>
        <Sheet
          visible={!!modal}
          title={modal?.title ?? ''}
          copy={modal?.copy}
          close={close}
          restore={sheet.restore}
        >
          {modal?.body}
          {upgrade.dialog}
        </Sheet>
        <Modal visible={zoom} onRequestClose={() => setZoom(false)} transparent>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close enlarged print"
            style={s.zoom}
            onPress={() => setZoom(false)}
          >
            <Image style={s.picture} resizeMode="contain" source={{ uri }} />
          </Pressable>
        </Modal>
      </SafeAreaView>
    </View>
  )
}

function confirmDelete(ids: string[], send: Send) {
  const one = ids.length === 1
  Alert.alert(
    one ? 'Delete this print?' : 'Delete ' + ids.length + ' prints?',
    'This removes only the selected copies from Sinta. Copies in Photos will stay there.',
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: one ? 'Delete print' : 'Delete prints',
        style: 'destructive',
        onPress: () => send('deletePrints', ids.join(',')),
      },
    ],
  )
}

export function Collection({ state, send }: ScreenProps) {
  const { output: o } = state
  const [selecting, setSelecting] = useState(false)
  const [selection, setSelection] = useState<string[]>([])
  const sections = useMemo(() => months(o.prints), [o.prints])
  const ids = selection.filter((id) => o.prints.some((item) => item.id === id))
  const item = o.prints.find((p) => p.id === o.selected)
  const back = () => send('collection', 'close')
  function choose(id: string) {
    if (!selecting) send('selectPrint', id)
    else setSelection(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id])
  }
  if (item)
    return (
      <Print
        key={item.id}
        item={item}
        state={state}
        send={send}
        edit={() => send('selectPrint', '')}
      />
    )
  return (
    <SafeAreaView style={ui.page}>
      <StatusBar style="dark" />
      <View style={s.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          style={s.side}
          onPress={back}
        >
          <Glyph name="back" tint="#271E18" />
        </Pressable>
        <Text style={[ui.title, s.fill, { fontSize: 26 }]} accessibilityRole="header">
          My prints
        </Text>
        <View style={s.side}>
          {!!o.printCount && (
            <Action
              quiet
              label={selecting ? 'Done' : 'Select'}
              onPress={() => {
                setSelecting(!selecting)
                setSelection([])
              }}
            />
          )}
        </View>
      </View>
      {!!state.message && (
        <Text accessibilityRole="alert" style={ui.body}>
          {state.message}
        </Text>
      )}
      {!!o.repairCount && (
        <View style={s.repair}>
          <Text style={ui.body}>
            A local copy needs repair. Check free space and try again. This won’t use another
            export.
          </Text>
          <Action quiet label="Retry local copy" onPress={() => send('repair')} />
        </View>
      )}
      <SectionList
        sections={sections}
        keyExtractor={(row) => row[0]!.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={s.list}
        ListEmptyComponent={
          <View style={[s.fill, s.center, s.empty]}>
            <StoryArt height={178} page="privacy" />
            <Text style={s.emptyTitle}>Your first print awaits</Text>
            <Text style={ui.body}>
              {o.keepCopies
                ? 'Prints you save or share will appear here on this iPhone.'
                : 'Turn on Keep copies in Privacy & storage to save future prints here.'}
            </Text>
            {state.count > 0 || state.stage === 'welcome' ? (
              <Action label={state.stage === 'review' ? 'Back to print' : 'Back'} onPress={back} />
            ) : (
              <>
                <Action label="Open the booth" onPress={() => send('discard')} />
                <Action quiet label="Import photos" onPress={() => send('photos')} />
              </>
            )}
          </View>
        }
        renderSectionHeader={({ section }) => (
          <Text style={ui.kicker}>
            {section.title} · {section.count} {section.count === 1 ? 'print' : 'prints'}
          </Text>
        )}
        renderItem={({ item: row }) => (
          <View style={s.row}>
            {row.map((p, i) => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  films[p.film].name +
                  ' ' +
                  layouts[p.layout].name +
                  ', ' +
                  new Date(p.date).toLocaleDateString()
                }
                accessibilityState={{ selected: ids.includes(p.id) }}
                key={p.id}
                style={[s.tile, ids.includes(p.id) && s.selected]}
                onPress={() => choose(p.id)}
              >
                <Image
                  source={{ uri: p.thumbnail }}
                  style={[s.picture, { transform: [{ rotate: i ? '4deg' : '-4deg' }] }]}
                  resizeMode="contain"
                />
                {ids.includes(p.id) && <Text style={s.tick}>✓</Text>}
              </Pressable>
            ))}
            {row.length === 1 && <View style={s.fill} />}
          </View>
        )}
      />
      {selecting && !!o.printCount && (
        <View style={s.footer}>
          <Action
            disabled={!ids.length}
            label={'Delete selected (' + ids.length + ')'}
            onPress={() => confirmDelete(ids, send)}
          />
        </View>
      )}
    </SafeAreaView>
  )
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  curtain: { flex: 1, backgroundColor: '#611919' },
  page: { flexGrow: 1, paddingHorizontal: 16, paddingBottom: 2 },
  center: { alignItems: 'center', justifyContent: 'center' },
  nav: { minHeight: 62, flexDirection: 'row', alignItems: 'center' },
  title: { color: '#FFF8EB', flex: 1 },
  side: { width: 77, minHeight: 44, alignItems: 'center', flexDirection: 'row' },
  right: { justifyContent: 'flex-end', paddingRight: 10 },
  navText: { color: '#FFEFDC', ...type.journal, fontSize: 17, paddingHorizontal: 2 },
  mount: {
    shadowColor: '#241208',
    shadowRadius: 7,
    shadowOpacity: 0.32,
    shadowOffset: { width: 0, height: 5 },
    transform: [{ rotate: '-3deg' }],
  },
  picture: { height: '100%', width: '100%' },
  metadata: { minHeight: 44, justifyContent: 'center' },
  recipe: {
    color: '#FFE9D2',
    ...type.journal,
    fontSize: 17,
    letterSpacing: 0.1,
    textAlign: 'center',
  },
  note: { color: '#FFEBCE', fontSize: 13, textAlign: 'center' },
  save: {
    marginTop: 'auto',
    marginHorizontal: 12,
    minHeight: 54,
    backgroundColor: '#FFF3E2',
    flexDirection: 'row',
    gap: 9,
  },
  saveText: {
    fontFamily: font.bold,
    fontWeight: '700',
    fontSize: 18,
    color: '#713A36',
    letterSpacing: -0.3,
  },
  links: { marginTop: 13, alignItems: 'center' },
  again: { minHeight: 46, flexDirection: 'row', gap: 9, alignItems: 'center' },
  againText: { color: '#FFEFDC', fontFamily: font.normal, fontSize: 16 },
  zoom: { flex: 1, backgroundColor: color.booth, paddingVertical: 50 },
  clock: {
    fontFamily: 'Menlo',
    fontSize: 17,
    color: color.primary,
    textAlign: 'center',
    backgroundColor: color.stage,
    padding: 14,
    borderRadius: 14,
  },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, minHeight: 60 },

  list: { paddingHorizontal: 20, paddingBottom: 20, flexGrow: 1, gap: 12 },
  empty: { gap: 18, paddingHorizontal: 12 },
  row: { flexDirection: 'row', gap: 12 },
  tile: {
    flex: 1,
    backgroundColor: color.stage,
    padding: 20,
    height: 225,
    borderWidth: 2,
    borderColor: 'transparent',
    borderRadius: 18,
  },
  selected: { borderColor: color.primary },
  tick: { position: 'absolute', right: 8, top: 8, fontSize: 20, color: color.primary },
  emptyTitle: { ...type.display, fontSize: 32, textAlign: 'center', color: '#271E18' },
  footer: { padding: 16 },
  repair: { padding: 12, backgroundColor: color.white },
})
