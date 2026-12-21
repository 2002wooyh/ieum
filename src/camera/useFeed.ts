import { useCallback, useEffect, useRef, useState } from 'react'
import { assetUrl } from '../core/assets'
import { handheld, hasCameraPermission, mediaMessage, openCamera, release } from '../core/media'
import type { ImageSource } from '../core/types'

export type FeedState = 'permission' | 'opening' | 'active' | 'paused' | 'error'
export type Size = { width: number; height: number }

export function useFeed(source: ImageSource) {
  const isCamera = source.kind === 'camera'
  const phone = useRef(handheld()).current
  const video = useRef<HTMLVideoElement>(null)
  const image = useRef<HTMLImageElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const epoch = useRef(0)
  const [state, setState] = useState<FeedState>(isCamera ? 'permission' : 'opening')
  const [reason, setReason] = useState('')
  const [url, setUrl] = useState('')
  const [size, setSize] = useState<Size>({ width: 4, height: 3 })
  const stop = useCallback(() => {
    epoch.current++
    release(stream.current)
    stream.current = null
    if (video.current) video.current.srcObject = null
  }, [])

  const start = useCallback(async () => {
    if (!isCamera) return
    stop()
    const token = epoch.current
    setState('opening')
    setReason('')
    try {
      const input = await openCamera(phone)
      const element = video.current
      if (!element || token !== epoch.current || document.hidden) {
        release(input)
        return
      }
      stream.current = input
      const track = input.getVideoTracks()[0]
      track?.addEventListener(
        'ended',
        () => {
          if (token === epoch.current) {
            stop()
            setState('paused')
          }
        },
        { once: true },
      )
      element.srcObject = input
      await element.play()
      if (token !== epoch.current) return
      setSize({ width: element.videoWidth, height: element.videoHeight })
      setState('active')
    } catch (err) {
      if (token !== epoch.current) return
      stop()
      setReason(mediaMessage(err, 'camera'))
      setState('error')
    }
  }, [isCamera, phone, stop])

  const failImage = useCallback(() => {
    setReason('이미지를 읽지 못했어요. JPG, PNG 또는 WebP 사진으로 다시 선택해 주세요.')
    setState('error')
  }, [])
  const loaded = useCallback(() => {
    const img = image.current
    if (!img?.naturalWidth) {
      failImage()
      return
    }
    setSize({ width: img.naturalWidth, height: img.naturalHeight })
    setState('active')
  }, [failImage])

  useEffect(() => {
    if (source.kind !== 'camera') {
      let alive = true
      let blob: string | undefined
      if (source.kind === 'library')
        void assetUrl(source.name)
          .then((u) => {
            if (alive) setUrl(u)
          })
          .catch(failImage)
      else {
        const f = source.file
        if (f.type && !/^image\/(jpeg|png|webp|avif|heic|heif)$/i.test(f.type)) {
          failImage()
          return
        }
        blob = URL.createObjectURL(f)
        setUrl(blob)
      }
      return () => {
        alive = false
        if (blob) URL.revokeObjectURL(blob)
      }
    }
    const token = epoch.current
    void hasCameraPermission().then((granted) => {
      if (granted && !document.hidden && token === epoch.current) void start()
    })
    const pause = () => {
      if (stream.current || epoch.current !== token) {
        stop()
        setState('paused')
      }
    }
    const visibility = () => {
      if (document.hidden) pause()
    }
    const element = video.current
    const resized = () => {
      if (element?.videoWidth) setSize({ width: element.videoWidth, height: element.videoHeight })
    }
    element?.addEventListener('resize', resized)
    window.addEventListener('pagehide', pause)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      window.removeEventListener('pagehide', pause)
      document.removeEventListener('visibilitychange', visibility)
      element?.removeEventListener('resize', resized)
      stop()
    }
  }, [source, failImage, start, stop])
  return { isCamera, state, url, size, phone, reason, video, image, loaded, failImage, start, stop }
}

export type Feed = ReturnType<typeof useFeed>
