import { requireNativeModule, requireNativeView, NativeModule } from 'expo'
import { useEffect, useState } from 'react'
import type { ViewProps } from 'react-native'
import { defaults } from '../../domain/studio'
import { latest, type Snapshot, type Command, type Send } from './session'

declare class Imaging extends NativeModule<{ onSession: (snapshot: Snapshot) => void }> {
  caption(value: string): string
  studioPreview(json: string, layout: string, revision: number): Promise<string>
  previews(
    kind: 'walls',
    film: string,
    shotID: string,
    revision: number,
  ): Promise<Record<string, string>>
  command(command: Command, value: string, revision: number): void
}
const imaging = requireNativeModule<Imaging>('SintaImaging')
export function getBackdropPreviews(film: string, shotID: string, revision: number) {
  return imaging.previews('walls', film, shotID, revision)
}
export function captionText(value: string) {
  return imaging.caption(value)
}
export function studioPreview(json: string, layout: string, revision: number) {
  return imaging.studioPreview(json, layout, revision)
}
export const Surface = requireNativeView<ViewProps & { index: number }>('SintaImaging')

export function useSession() {
  const [state, setState] = useState<Snapshot | null>(null)
  useEffect(() => {
    const subscription = imaging.addListener('onSession', (next) =>
      setState((old) => latest(old, { ...next, edits: next.edits ?? defaults })),
    )
    imaging.command('open', '', -1)
    return () => {
      subscription.remove()
      imaging.command('exit', '', -1)
    }
  }, [])
  const resetAt = state?.output?.resetAt
  useEffect(() => {
    if (!resetAt) return
    const timer = setTimeout(
      () => imaging.command('clock', '', -1),
      Math.max(50, resetAt - Date.now() + 50),
    )
    return () => clearTimeout(timer)
  }, [resetAt])
  const send: Send = (command, value = '') => imaging.command(command, value, state?.revision ?? -1)
  return { state, send }
}

export const SymbolView = requireNativeView<ViewProps & { symbol: string; dark?: boolean }>(
  'SintaImaging',
  'BoothSymbol',
)

export type StoreResult =
  | 'purchased'
  | 'restored'
  | 'missing'
  | 'pending'
  | 'cancelled'
  | 'unverified'
  | 'unavailable'
  | 'offline'
  | 'failed'
  | 'busy'
type Store = {
  offer(): Promise<
    { status: 'available'; price: string } | { status: 'unavailable' | 'offline' | 'failed' }
  >
  purchase(): Promise<StoreResult>
  restore(): Promise<StoreResult>
}
export function purchases() {
  return requireNativeModule<Store>('SintaPurchases')
}
