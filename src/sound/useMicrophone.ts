import { useCallback, useEffect, useRef, useState } from 'react'
import type { SoundBin, SoundReport } from '../core/types'
import { mediaMessage, say } from '../core/media'
import { Microphone } from './input'

export type MicStatus = 'off' | 'opening' | 'live' | 'error' | 'ended'
export function useMicrophone(voice: boolean) {
  const current = useRef<Microphone | null>(null)
  const finished = useRef<SoundReport | undefined>(undefined)
  const [status, setStatus] = useState<MicStatus>('off')
  const [error, setError] = useState('')
  const [levels, setLevels] = useState<SoundBin[]>([])
  const [latest, setLatest] = useState<number | null>(null)
  const [events, setEvents] = useState(0)
  const speak = useRef(voice)
  speak.current = voice

  const stop = useCallback(() => {
    const meter = current.current
    if (meter) {
      current.current = null
      finished.current = meter.stop()
      setStatus('ended')
      if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    }
    return finished.current
  }, [])

  const start = useCallback(async () => {
    if (current.current) return
    const meter = new Microphone()
    current.current = meter
    finished.current = undefined
    setStatus('opening')
    setLatest(null)
    setEvents(0)
    setLevels([])
    setError('')
    try {
      await meter.begin(
        (bin, changed) => {
          setLevels((prev) => [...prev.slice(-35), bin])
          if (changed) {
            setLatest(bin.time)
            setEvents((n) => n + 1)
            if (speak.current && say('소리가 달라졌어요')) meter.excludeVoice()
          }
        },
        () => {
          if (current.current === meter) stop()
        },
      )
      if (current.current === meter) setStatus('live')
    } catch (error) {
      if (current.current !== meter) return
      current.current = null
      setError(mediaMessage(error, 'mic'))
      setStatus('error')
    }
  }, [stop])

  useEffect(() => {
    const handle = () => {
      if (document.hidden) stop()
    }
    document.addEventListener('visibilitychange', handle)
    window.addEventListener('pagehide', stop)
    return () => {
      document.removeEventListener('visibilitychange', handle)
      window.removeEventListener('pagehide', stop)
      stop()
    }
  }, [stop])
  return { start, stop, status, error, levels, events, latest, finished: finished.current }
}
export type MicController = ReturnType<typeof useMicrophone>
