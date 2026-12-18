import { requireNativeModule, requireNativeView, NativeModule } from 'expo'
import { useEffect, useState } from 'react'
import type { ViewProps } from 'react-native'
import { latest, type Snapshot, type Command, type Send } from './session'

declare class Imaging extends NativeModule<{ onSession: (snapshot: Snapshot) => void }> {
  command(command: Command, value: string, revision: number): void
}
const imaging = requireNativeModule<Imaging>('SintaImaging')
export const Surface = requireNativeView<ViewProps & { index: number }>('SintaImaging')

export function useSession() {
  const [state, setState] = useState<Snapshot | null>(null)
  useEffect(() => {
    const subscription = imaging.addListener('onSession', (next) => setState((old) => latest(old, next)))
    imaging.command('open', '', -1)
    return () => {
      subscription.remove()
      imaging.command('exit', '', -1)
    }
  }, [])
  const send: Send = (command, value = '') => imaging.command(command, value, state?.revision ?? -1)
  return { state, send }
}
