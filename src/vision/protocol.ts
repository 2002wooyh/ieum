import type { Frame } from './geometry'
import type { Detection } from '../core/types'

export type WorkerRequest =
  | { id: number; type: 'load'; wasm: ArrayBuffer; model: ArrayBuffer; moduleData: ArrayBuffer }
  | { id: number; type: 'detect'; pixels: Uint8ClampedArray; frame: Frame }
export type WorkerResponse =
  | { id: number; type: 'error'; error: string }
  | { id: number; type: 'ready' }
  | { id: number; type: 'result'; result: Detection }
