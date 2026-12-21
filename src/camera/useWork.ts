import { useEffect, useRef, useState } from 'react'
import {
  makeRecord,
  type ImageSource,
  type Photo,
  type Point,
  type Segment,
  type SessionRecord,
} from '../core/types'
import { say } from '../core/media'
import { useMicrophone } from '../sound/useMicrophone'
import { directionName, distance, flipped } from '../vision/geometry'
import { track, warning, type Step } from './guidance'
import { capture, savePhoto, useVision } from './useVision'
import { useFeed } from './useFeed'

type Still = { canvas: HTMLCanvasElement; url: string }
type Marked = { line: Segment; method: 'manual' | 'yolo' }

export function useWork(
  source: ImageSource,
  voice: boolean,
  review: (item: SessionRecord) => void,
) {
  const feed = useFeed(source)
  const [step, setStep] = useState<Step>('inspect')
  const [speak, setSpeak] = useState(voice)
  const [anchor, setAnchor] = useState<Marked>()
  const [still, setStill] = useState<Still>()
  const [points, setPoints] = useState<Point[]>([])
  const [noVoice, setNoVoice] = useState(false)
  const around = useRef<Photo | undefined>(undefined)
  const observed = useRef(new Set<'box' | 'can'>())
  const latestWarning = useRef('')
  const mic = useMicrophone(speak)
  const scanning = ['inspect', 'find', 'trace'].includes(step)
  const scanner = useVision(feed, scanning)
  const { sample, error, stale } = scanner
  const result = sample?.result
  const hazards = result?.hazards ?? []
  const target = warning(hazards)
  const ready = feed.state === 'active'
  const continuous = feed.isCamera && anchor?.method === 'yolo'
  const stable = !stale && !!sample && (!feed.isCamera || sample.matched >= 2)
  const canUse = !!result?.seam && !target && stable
  const validManual = points.length === 2 && distance(points[0], points[1]) > 0.12
  const current = step === 'trace' && anchor ? track(anchor.line, result, stale) : null
  const issue = result?.issue ?? null

  useEffect(() => {
    if (!scanning || !ready || !sample || stale) return
    for (const item of sample.result.hazards) observed.current.add(item.type)
    const key = target?.type ?? ''
    if (speak && key && key !== latestWarning.current) {
      const line =
        key === 'can' ? '용기를 확인해 주세요. 작업을 보류하세요.' : '종이 상자를 확인해 주세요.'
      if (!say(line) && !window.speechSynthesis?.speaking) setNoVoice(true)
    }
    latestWarning.current = key
  }, [sample, scanning, ready, speak, stale, target?.type])

  useEffect(() => {
    if (step !== 'trace' || !ready) return
    if ((sample && !current) || error || stale) {
      mic.stop()
      setStep('lost')
      if (speak) say('안내선을 숨겼어요.')
    }
  }, [step, current, sample, error, stale, ready, speak, mic.stop])

  useEffect(() => {
    if (feed.state === 'paused') {
      setAnchor(undefined)
      setStill(undefined)
      setPoints([])
      setStep('inspect')
      around.current = undefined
      observed.current.clear()
    }
  }, [feed.state])

  useEffect(() => {
    if ('speechSynthesis' in window) window.speechSynthesis.getVoices()
    return () => {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    }
  }, [])

  function toggleVoice() {
    if (speak) {
      setSpeak(false)
      setNoVoice(false)
      if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    } else {
      const supported = say('음성 안내를 켰어요.')
      setSpeak(supported)
      setNoVoice(!supported)
    }
  }
  function snapshot() {
    const el = sample?.image ?? (feed.isCamera ? feed.video.current : feed.image.current)
    if (el) return capture(el)
  }
  function scan() {
    setPoints([])
    setStill(undefined)
    setAnchor(undefined)
    scanner.refresh()
    setStep('inspect')
  }
  function find() {
    if (step === 'inspect') {
      const picture = snapshot()
      if (picture) around.current = savePhoto(picture, '주변')
    }
    setAnchor(undefined)
    setStill(undefined)
    setPoints([])
    if (!scanning) scanner.refresh()
    setStep('find')
  }
  function select(manual: boolean) {
    if (!manual && !canUse) return
    const canvas = snapshot()
    if (!canvas) return
    setStill({ canvas, url: canvas.toDataURL('image/jpeg', 0.94) })
    if (manual) {
      setPoints([])
      setAnchor(undefined)
      setStep('edit')
    } else if (result?.seam) {
      setAnchor({ line: result.seam, method: 'yolo' })
      setStep('orient')
    }
  }
  function adjust() {
    if (anchor) setPoints([anchor.line.start, anchor.line.end])
    setStep('edit')
  }
  function applyPoints() {
    if (!validManual) return
    setAnchor({ line: { start: points[0], end: points[1] }, method: 'manual' })
    setStep('orient')
  }
  function swap() {
    if (anchor) setAnchor({ ...anchor, line: flipped(anchor.line) })
  }
  function confirm() {
    if (!anchor) return
    setStep(continuous ? 'listen' : 'still')
  }
  function trace(useSound: boolean) {
    if (!anchor || !continuous) return
    scanner.refresh()
    setStep('trace')
    if (useSound) void mic.start()
  }
  function finish(hold = false) {
    const audio = mic.stop()
    const photos: Photo[] = []
    if (around.current && !hold && feed.isCamera) photos.push(around.current)
    if (still && anchor && !hold) photos.push(savePhoto(still.canvas, '용접선', anchor.line))
    else {
      const frame = snapshot()
      if (frame) photos.push(savePhoto(frame, hold ? '확인할 물건' : '주변'))
    }
    const dir = anchor ? directionName(anchor.line) : undefined
    const record = makeRecord({
      kind: hold ? 'hold' : anchor ? 'preparation' : 'check',
      source: source.kind,
      line: hold ? undefined : anchor?.method,
      direction: !hold && dir ? dir.join(' → ') : undefined,
      hazards: Array.from(observed.current),
      photos,
      sound: audio ? { ...audio, selected: audio.events[0] ?? 0 } : undefined,
    })
    feed.stop()
    review(record)
  }
  function previous() {
    if (step === 'find') scan()
    else if (step === 'edit' && anchor) setStep('orient')
    else if (step === 'edit' || step === 'orient') find()
    else if (step === 'listen' || step === 'still') setStep('orient')
  }
  return {
    source,
    feed,
    step,
    scanner,
    ready,
    scanning,
    continuous,
    stable,
    canUse,
    anchor,
    points,
    setPoints,
    validManual,
    still,
    issue,
    current,
    stale,
    target,
    hazards,
    mic,
    speak,
    noVoice,
    toggleVoice,
    scan,
    find,
    select,
    adjust,
    applyPoints,
    swap,
    confirm,
    trace,
    finish,
    previous,
  }
}

export type Work = ReturnType<typeof useWork>
