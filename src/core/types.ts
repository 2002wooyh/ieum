export type Point = { x: number; y: number }
export type Segment = { start: Point; end: Point }
export type Rect = { x: number; y: number; w: number; h: number }
export type Hazard = { type: 'box' | 'can'; rect: Rect; score: number }
export type Detection = {
  hazards: Hazard[]
  seam: Segment | null
  issue: 'ambiguous' | 'dark' | 'glare' | 'weak' | null
  score: number
}

export type SoundBin = {
  time: number
  db: number
  ratio: number
  bands: number[]
  frames: number
  valid: boolean
  peakHz: number
}
export type SoundReport = {
  seconds: number
  rate: number
  series: SoundBin[]
  events: number[]
  selected?: number
  source: 'mic' | 'file' | 'library'
}
export type Photo = { label: string; url: string }
export type SessionRecord = {
  id: string
  created: number
  kind: 'preparation' | 'check' | 'sound' | 'hold'
  source: 'camera' | 'photo' | 'library' | 'mic' | 'file'
  hazards: Hazard['type'][]
  line?: 'manual' | 'yolo'
  direction?: string
  photos: Photo[]
  sound?: SoundReport
  note: string
}

export function makeRecord(
  partial: Pick<SessionRecord, 'kind' | 'source'> & Partial<SessionRecord>,
): SessionRecord {
  return {
    id: crypto.randomUUID(),
    created: Date.now(),
    hazards: [],
    photos: [],
    note: '',
    ...partial,
  }
}

export type Settings = { voice: boolean; reduce: boolean }
export type ToastAction = { label: string; run: () => void }
export type Notify = (text: string, action?: ToastAction) => void
export type Tab = 'home' | 'guide' | 'records'
export type SoundSource = { kind: 'mic' } | { kind: 'library' } | { kind: 'file'; file: File }
export type ImageSource =
  | { kind: 'camera' }
  | { kind: 'library'; name: 'scene' | 'joint' | 'can' | 'rescan' }
  | { kind: 'photo'; file: File }
export const clamp = (x: number, min = 0, max = 1) => Math.max(min, Math.min(max, x))
