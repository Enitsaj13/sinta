import type { Output } from '../../domain/printing'
import { layouts, permitsRecipe, type Film, type Layout, type Wall } from '../../domain/catalog'

import { requiresPro, type Edits, type Tab } from '../../domain/studio'
export type Stage =
  | 'picking'
  | 'ordering'
  | 'welcome'
  | 'requesting'
  | 'settings'
  | 'camera'
  | 'countdown'
  | 'developing'
  | 'review'
  | 'paused'
  | 'failed'
  | 'denied'
  | 'unavailable'

export type Snapshot = {
  restricted?: boolean
  revision: number
  session: string
  stage: Stage
  imported: boolean
  adding: boolean
  tab: Tab | ''
  edits: Edits
  dateLabel: string
  film: Film
  wall: Wall
  timer: number
  layout: Layout
  flash: boolean
  supportsRearFlash: boolean
  rememberFilm: boolean
  cameraAccess: 'Allowed' | 'Denied' | 'Restricted' | 'Not requested'
  cameraPosition: 'front' | 'rear'
  photoAccess: 'Add only' | 'Denied' | 'Restricted' | 'Not requested'
  seconds: number
  mirror: boolean
  replacing: boolean
  count: number
  selected: number
  slot: number
  done: number
  total: number
  proof: string
  reveal: string
  captureReveal?: boolean
  strip: string
  shots: { id: string; uri: string; lowLight?: boolean }[]
  output: Output
  allowanceUsed: boolean
  message: string
  lowLight: boolean
  loaded: boolean
  requests: Partial<Record<Stage, number>>
}
export type Command =
  | 'open'
  | 'useFree'
  | 'photos'
  | 'create'
  | 'cancelImport'
  | 'studio'
  | 'edit'
  | 'enter'
  | 'settings'
  | 'closeSettings'
  | 'remember'
  | 'layout'
  | 'flash'
  | 'visible'
  | 'exit'
  | 'start'
  | 'stop'
  | 'retry'
  | 'resume'
  | 'cancel'
  | 'timer'
  | 'mirror'
  | 'switchCamera'
  | 'film'
  | 'recipe'
  | 'select'
  | 'move'
  | 'retake'
  | 'keepLighting'
  | 'save'
  | 'discard'
  | 'share'
  | 'collection'
  | 'selectPrint'
  | 'deletePrints'
  | 'copies'
  | 'repair'
  | 'dismissExport'
  | 'stopWaiting'
  | 'clock'
export type Send = (command: Command, value?: string) => void
export type ScreenProps = { state: Snapshot; send: Send }

export function latest(previous: Snapshot | null, incoming: Snapshot) {
  return previous && previous.revision >= incoming.revision ? previous : incoming
}
export function canSave(s: Snapshot) {
  return (
    s.stage === 'review' &&
    (!s.allowanceUsed || s.output.pro) &&
    s.output.status !== 'working' &&
    !s.replacing &&
    !!s.strip &&
    permitsRecipe(
      { layout: s.layout, film: s.film, wall: s.wall, paper: s.edits.paper },
      s.output.pro ? 'pro' : 'free',
    ) &&
    (s.output.pro || !requiresPro(s.edits)) &&
    s.count >= layouts[s.layout].shots &&
    s.count <= 4 &&
    s.shots.length === s.count &&
    new Set(s.shots.map((shot) => shot.id)).size === s.count &&
    s.shots.every((shot) => !!shot.uri)
  )
}
export function progress(s: Snapshot) {
  return Math.min(1, Math.max(0, s.done / Math.max(1, s.total)))
}
