export function release(stream?: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop())
}
export const handheld = () =>
  Boolean(
    (navigator as Navigator & { userAgentData?: { mobile: boolean } }).userAgentData?.mobile ||
    /Mobi|Android|iPad|iPhone|iPod/i.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1),
  )

export function canCapture() {
  return Boolean(window.isSecureContext && navigator.mediaDevices?.getUserMedia)
}

export function videoOptions(phone: boolean): MediaStreamConstraints {
  return {
    audio: false,
    video: {
      facingMode: phone ? { exact: 'environment' } : { ideal: 'user' },
      width: { ideal: 1280 },
      height: { ideal: 720 },
      frameRate: { ideal: 24, max: 30 },
    },
  }
}

export async function openCamera(phone: boolean) {
  if (!canCapture()) throw new DOMException('', 'NotSupportedError')
  const stream = await navigator.mediaDevices.getUserMedia(videoOptions(phone))
  const device = stream.getVideoTracks()[0]?.getSettings().facingMode
  if (device && device !== (phone ? 'environment' : 'user')) {
    release(stream)
    throw new DOMException('', 'OverconstrainedError')
  }
  return stream
}

export function mediaMessage(err: unknown, kind: 'camera' | 'mic') {
  const camera = kind === 'camera'
  const title = camera ? '카메라' : '마이크'
  const name = err instanceof Error ? err.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError')
    return `브라우저와 기기 설정에서 ${title} 권한을 허용한 뒤 다시 시도해 주세요.`
  if (name === 'NotReadableError' || name === 'AbortError')
    return `다른 앱에서 ${title}를 사용하고 있는지 확인해 주세요.`
  if (name === 'OverconstrainedError' || name === 'NotFoundError')
    return `${camera ? (handheld() ? '후면 ' : '전면 ') : ''}${title}를 찾지 못했어요. 기기 연결을 확인해 주세요.`
  if (!canCapture() || name === 'NotSupportedError')
    return `이 창에서는 ${title}를 사용할 수 없어요. Chrome이나 Safari의 보안 연결에서 다시 열어 주세요.`
  return `${title} 연결을 다시 확인해 주세요.`
}

export async function hasCameraPermission() {
  try {
    return (
      (await navigator.permissions.query({ name: 'camera' as PermissionName })).state === 'granted'
    )
  } catch {
    return false
  }
}

export function say(text: string) {
  if (!('speechSynthesis' in window)) return false
  const synth = window.speechSynthesis
  const local = synth.getVoices().find((v) => v.localService && v.lang.startsWith('ko'))
  if (!local || synth.speaking) return false
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.voice = local
  utterance.lang = 'ko-KR'
  synth.speak(utterance)
  return true
}
