import { films, walls, type Film, type Wall } from '../../domain/catalog'

export type Stage =
  | 'camera'
  | 'countdown'
  | 'developing'
  | 'review'
  | 'paused'
  | 'failed'
  | 'denied'
  | 'unavailable'
  | 'saving'
  | 'saved'
export type Snapshot = {
  revision: number
  session: string
  stage: Stage
  film: Film
  wall: Wall
  timer: number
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
  strip: string
  shots: { id: string; uri: string }[]
  allowanceUsed: boolean
  message: string
  loaded: boolean
  requests: Partial<Record<Stage, number>>
}
export type Command =
  | 'open'
  | 'visible'
  | 'exit'
  | 'start'
  | 'stop'
  | 'retry'
  | 'resume'
  | 'cancel'
  | 'timer'
  | 'mirror'
  | 'film'
  | 'wall'
  | 'select'
  | 'move'
  | 'retake'
  | 'save'
  | 'discard'
  | 'back'
export type Send = (command: Command, value?: string) => void
export type ScreenProps = { state: Snapshot; send: Send }

export function latest(previous: Snapshot | null, incoming: Snapshot) {
  return previous && previous.revision >= incoming.revision ? previous : incoming
}
export function canSave(s: Snapshot) {
  return (
    s.stage === 'review' &&
    !s.allowanceUsed &&
    !s.replacing &&
    !!s.strip &&
    films[s.film]?.entitlement === 'free' &&
    walls[s.wall]?.entitlement === 'free' &&
    s.shots.length === 3 &&
    new Set(s.shots.map((shot) => shot.id)).size === 3 &&
    s.shots.every((shot) => !!shot.uri)
  )
}
export function progress(s: Snapshot) {
  return Math.min(1, Math.max(0, s.done / Math.max(1, s.total)))
}
