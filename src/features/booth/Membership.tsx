import { useState, useRef, useEffect } from 'react'
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { color, font, type } from '../../theme/tokens'
import { Action, Sheet, ui } from '../../ui/Controls'
import { purchases, type StoreResult } from './native'
import type { ScreenProps, Send } from './session'

type Choice = { feature: string; origin: string; apply?: (send: Send) => void; restore?: boolean }
const details = {
  loading: ['Unlock Sinta Pro', 'Checking the App Store…'],
  buying: ['Confirming…', 'Waiting for the App Store.'],
  restoring: ['Checking purchases…', 'Looking for your lifetime purchase.'],
  ready: ['Unlock Sinta Pro', 'One purchase. Keep your prints on this iPhone.'],
  purchased: ['Welcome to Pro', 'Your lifetime purchase is verified.'],
  restored: ['Purchase restored', 'Your lifetime access is active.'],
  missing: [
    'No purchase found',
    'Check that you’re using the Apple Account that purchased Sinta Pro.',
  ],
  pending: [
    'Awaiting approval',
    'You can keep using Free. Sinta will unlock Pro when the App Store approves the purchase.',
  ],
  cancelled: ['Purchase cancelled', 'Your edits are unchanged.'],
  unverified: ['Couldn’t verify purchase', 'Try restoring purchases before buying again.'],
  unavailable: [
    'Pro unavailable',
    'The lifetime offer isn’t available in this storefront right now.',
  ],
  offline: [
    'You’re offline',
    'Reconnect to reach the App Store. Your current editing tools still work offline.',
  ],
  failed: ['Something went wrong', 'The App Store couldn’t complete this request. Try again.'],
  busy: ['Already processing', 'An App Store request is in progress.'],
} as const
type Step = StoreResult | 'loading' | 'ready' | 'buying' | 'restoring'
const benefits = [
  ['Captures', '∞', '∞'],
  ['Exports per day', '1', 'Unlimited'],
  ['Long edge', '1080 px', '2160 px'],
  ['Films', '3', '9'],
  ['Backdrops', '3', '8'],
  ['Layouts', '2', '4'],
  ['Papers', '2', '4'],
  ['Signature', 'Included', 'Optional'],
  ['Text & tuning', '—', 'Included'],
]

// The choice belongs to its presenting screen. Leaving it clears the callback.
// A native access event, never a purchase promise, authorizes the continuation.
export function useUpgrade({ state, send }: ScreenProps) {
  const [choice, set] = useState<Choice | null>(null)
  const consumed = useRef(false)
  const origin = [
    state.session,
    state.stage,
    state.tab,
    state.output.selected,
    state.shots.map((s) => s.id).join(','),
    state.selected,
    state.layout,
    state.film,
    state.wall,
  ].join('|')
  function show(feature: string, apply?: Choice['apply'], restore = false) {
    consumed.current = false
    set({ feature, apply, origin, restore })
  }
  function finish(apply = false) {
    if (consumed.current) return
    consumed.current = true
    set(null)
    if (apply && state.output.pro && origin === choice?.origin) choice.apply?.(send)
  }
  return {
    show,
    dialog:
      choice && origin === choice.origin ? (
        <Offer choice={choice} pro={state.output.pro} finish={finish} />
      ) : null,
  }
}

function Offer({
  choice,
  pro,
  finish,
}: {
  choice: Choice
  pro: boolean
  finish: (apply?: boolean) => void
}) {
  const [step, setStep] = useState<Step>(choice.restore ? 'restoring' : 'loading')
  const [price, setPrice] = useState('')
  const [compare, setCompare] = useState(false)
  const [last, setLast] = useState<'offer' | 'purchase' | 'restore'>(
    choice.restore ? 'restore' : 'offer',
  )
  const busy = useRef(false)
  async function perform(action: 'offer' | 'purchase' | 'restore') {
    if (busy.current) return
    busy.current = true
    setLast(action)
    setStep(action === 'offer' ? 'loading' : action === 'restore' ? 'restoring' : 'buying')
    try {
      const store = purchases()
      if (action === 'offer') {
        const result = await store.offer()
        if (result.status === 'available' && result.price) {
          setPrice(result.price)
          setStep('ready')
        } else setStep(result.status === 'available' ? 'unavailable' : result.status)
      } else {
        const outcome = await store[action]()
        if (outcome === 'cancelled') finish()
        else setStep(outcome)
      }
    } catch {
      setStep('failed')
    } finally {
      busy.current = false
    }
  }
  useEffect(() => {
    let mounted = true
    void Promise.resolve().then(() => {
      if (mounted && !pro) void perform(choice.restore ? 'restore' : 'offer')
    })
    return () => {
      mounted = false
    }
    // One request for this mounted choice. Transactions can update access independently.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const waiting = !pro && (step === 'buying' || step === 'restoring')
  const verifying = !pro && (step === 'purchased' || step === 'restored')
  const member = pro && !choice.apply && !choice.restore && step === 'loading'
  const [title, copy] = pro
    ? member
      ? ['Sinta Pro · Lifetime', 'Your lifetime access is active on this iPhone.']
      : details[last === 'restore' ? 'restored' : 'purchased']
    : verifying
      ? details.buying
      : details[step]
  const close = () => {
    if (!waiting) finish()
  }
  return (
    <Sheet
      title={compare ? 'Compare plans' : title}
      kicker={
        compare
          ? 'Your membership'
          : !pro && step === 'ready'
            ? '✦ Sinta Pro · One payment'
            : undefined
      }
      copy={compare ? undefined : copy}
      visible
      close={close}
      restore={() => {}}
    >
      {compare ? (
        <View style={ui.group}>
          {[['Features', 'Free', 'Pro'], ...benefits].map(([a, b, c]) => (
            <View key={a} style={s.row}>
              <Text style={s.key}>{a}</Text>
              <Text style={s.value}>{b}</Text>
              <Text style={[s.value, s.pro]}>{c}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {compare ? (
        <Action label="Back" onPress={() => setCompare(false)} />
      ) : pro ? (
        <>
          {member && <Action quiet label="View benefits" onPress={() => setCompare(true)} />}
          <Action label={choice.apply ? 'Continue' : 'Done'} onPress={() => finish(true)} />
        </>
      ) : waiting || verifying ? (
        <ActivityIndicator color={color.primary} />
      ) : (
        <>
          <Text style={s.feature}>{choice.feature}</Text>
          <Text style={ui.body}>
            All 9 films, 8 backdrops, 4 layouts and 4 papers. Add text, adjust the film and export
            unlimited HD prints with or without the signature.
          </Text>
          {step === 'ready' && !!price ? (
            <Action
              label={'Unlock for ' + price + ' · Lifetime'}
              onPress={() => void perform('purchase')}
            />
          ) : step === 'loading' ? (
            <ActivityIndicator color={color.primary} />
          ) : (
            step !== 'pending' && (
              <Action
                label={last === 'restore' ? 'Retry restore' : 'Reload offer'}
                onPress={() => void perform(last === 'restore' ? 'restore' : 'offer')}
              />
            )
          )}
          <Action quiet label="Compare plans" onPress={() => setCompare(true)} />
          {last !== 'restore' && step !== 'loading' && (
            <Action quiet label="Restore purchases" onPress={() => void perform('restore')} />
          )}
          <Action quiet label="Keep using Free" onPress={close} />
        </>
      )}
    </Sheet>
  )
}

export function ChangedAccess(props: ScreenProps) {
  const upgrade = useUpgrade(props)
  return (
    <SafeAreaView style={ui.page}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={[s.page, { flexGrow: 1 }]}>
        <Text style={ui.title}>Pro access changed</Text>
        <Text style={ui.body}>
          Your original photos and saved prints are still here. Restore Pro to keep this edit, or
          switch the draft to Free. This replaces Pro choices, removes custom text and adjustments,
          and restores the Sinta signature. Extra shots stay in the draft.
        </Text>
        <Action
          label="Restore purchases"
          onPress={() => upgrade.show('Restore lifetime access', undefined, true)}
        />
        <Action quiet label="Use Free options" onPress={() => props.send('useFree')} />
        <Action quiet label="My prints" onPress={() => props.send('collection', 'open')} />
        {props.state.message && <Text style={ui.body}>{props.state.message}</Text>}
      </ScrollView>
      {upgrade.dialog}
    </SafeAreaView>
  )
}
const s = StyleSheet.create({
  page: { justifyContent: 'center', padding: 24, gap: 16 },
  feature: { ...type.italic, fontSize: 23, textAlign: 'center', color: color.primary },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 47,
    paddingVertical: 8,
    borderBottomColor: color.stage,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  key: { flex: 1.3, fontFamily: font.normal, fontSize: 14, color: color.ink },
  value: {
    flex: 1,
    fontFamily: font.normal,
    fontSize: 14,
    textAlign: 'center',
    color: color.muted,
  },
  pro: { fontFamily: font.bold, color: color.primary },
})
