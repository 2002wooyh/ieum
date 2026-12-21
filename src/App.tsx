import { useCallback, useEffect, useRef, useState } from 'react'
import { loadPreferences, records, savePreferences } from './core/storage'
import type { GuideAction } from './core/knowledge'
import { topicById } from './core/knowledge'
import type {
  Notify,
  ImageSource,
  SoundSource,
  SoundReport,
  SessionRecord,
  Tab,
  ToastAction,
  Settings,
} from './core/types'
import { Home, Shell, type ChatStart } from './ui/Home'
import { Guide, Tools, type Drawer } from './ui/Tools'
import { Review, RecordsPage, RecordDetail } from './ui/Records'
import { SoundPage } from './ui/Audio'
import { CameraPage } from './camera/CameraPage'
import { Toast, useEscape } from './ui/common'

type Route =
  | { kind: 'main' }
  | { kind: 'camera'; input: ImageSource }
  | { kind: 'sound'; input: SoundSource }
  | { kind: 'review'; item: SessionRecord; edit: boolean }
  | { kind: 'detail'; item: SessionRecord }
type Notice = { id: number; text: string; action?: ToastAction }
const base: Route = { kind: 'main' }
const insert = (list: SessionRecord[], item: SessionRecord) =>
  [item, ...list.filter((r) => r.id !== item.id)].sort((a, b) => b.created - a.created)

export function App() {
  const [tab, setTab] = useState<Tab>('home')
  const [route, setRoute] = useState<Route>(base)
  const [chat, setChat] = useState<ChatStart>()
  const [drawer, setDrawer] = useState<Drawer>()
  const [prefs, setPrefs] = useState(loadPreferences)
  const [recents, setRecents] = useState<SessionRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [blocked, setBlocked] = useState(false)
  const [toast, setToast] = useState<Notice>()
  const [epoch, setEpoch] = useState(0)
  const imageInput = useRef<HTMLInputElement>(null)
  const soundInput = useRef<HTMLInputElement>(null)
  const fromDetail = useRef<SessionRecord | undefined>(undefined)
  const returnFocus = useRef<HTMLElement | null>(null)
  const notify: Notify = useCallback(
    (text, action) => setToast({ text, action, id: performance.now() }),
    [],
  )
  const hideToast = useCallback(() => setToast(undefined), [])
  const closeDrawer = () => setDrawer(undefined)
  const changeSettings = (settings: Settings) => {
    setPrefs(settings)
    if (!savePreferences(settings)) notify('설정을 이 창에서만 적용했어요.')
  }
  useEffect(() => {
    document.documentElement.classList.toggle('reduced', prefs.reduce)
    if (prefs.voice && 'speechSynthesis' in window) window.speechSynthesis.getVoices()
  }, [prefs])

  useEffect(() => {
    let active = true
    records
      .list()
      .then((values) => {
        if (active) setRecents(values)
      })
      .catch(() => {
        if (active) setBlocked(true)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [route.kind, tab, chat?.key])

  function remember() {
    const el = document.activeElement
    if (el instanceof HTMLElement && el !== document.body && !el.closest('dialog'))
      returnFocus.current = el
  }
  function restore() {
    requestAnimationFrame(() => returnFocus.current?.focus({ preventScroll: true }))
  }
  function go(page: Tab) {
    setTab(page)
    setChat(undefined)
    fromDetail.current = undefined
    closeDrawer()
    setRoute(base)
    window.scrollTo(0, 0)
  }
  function exit() {
    closeDrawer()
    if (route.kind === 'review' && route.edit) setRoute({ kind: 'detail', item: route.item })
    else setRoute(base)
    restore()
  }
  function openChat(query = '', context?: ChatStart['context']) {
    if (!chat) {
      remember()
      if (route.kind === 'detail') fromDetail.current = route.item
    }
    setRoute(base)
    closeDrawer()
    setChat({ key: performance.now(), query, context })
  }
  function closeChat() {
    setChat(undefined)
    if (fromDetail.current) {
      setRoute({ kind: 'detail', item: fromDetail.current })
      fromDetail.current = undefined
    }
    restore()
  }
  function openImage(input: ImageSource) {
    remember()
    closeDrawer()
    setEpoch((v) => v + 1)
    setRoute({ kind: 'camera', input })
  }
  function openSound(input: SoundSource) {
    remember()
    closeDrawer()
    setEpoch((v) => v + 1)
    setRoute({ kind: 'sound', input })
  }
  function choose(kind: 'photo' | 'sound') {
    const el = (kind === 'photo' ? imageInput : soundInput).current
    if (el) {
      el.value = ''
      el.click()
    }
  }
  function receiveFile(file: File | undefined, kind: 'photo' | 'sound') {
    if (!file) return
    if (file.size > 24 * 1024 * 1024 || !file.size) {
      closeDrawer()
      notify('0MB보다 크고 24MB 이하인 파일을 골라 주세요.')
      return
    }
    if (kind === 'photo') openImage({ kind: 'photo', file })
    else openSound({ kind: 'file', file })
  }
  function action(key: GuideAction) {
    if (key === 'camera') openImage({ kind: 'camera' })
    else if (key === 'listen') openSound({ kind: 'library' })
    else if (key === 'records') go('records')
    else setDrawer(key === 'photos' ? 'pictures' : key === 'audio' ? 'sound' : key)
  }

  async function store(item: SessionRecord) {
    try {
      await records.save(item)
      setRecents((prev) => insert(prev, item))
      setBlocked(false)
      return true
    } catch {
      return false
    }
  }
  async function save(item: SessionRecord) {
    const ok = await store(item)
    if (ok) {
      go('records')
      setRoute({ kind: 'detail', item })
      notify('기록을 저장했어요.')
    }
    return ok
  }
  async function remove(item: SessionRecord) {
    setRecents((list) => list.filter((r) => r.id !== item.id))
    go('records')
    try {
      await records.remove(item.id)
      notify('기록을 삭제했어요.', {
        label: '되돌리기',
        run: async () => {
          if (await store(item)) notify('기록을 복원했어요.')
          else
            notify('저장 공간을 확인해 주세요.', { label: '다시 시도', run: () => void save(item) })
        },
      })
    } catch {
      setRecents((list) => insert(list, item))
      notify('기록을 삭제하지 못했어요.')
    }
  }
  const review = (item: SessionRecord) => setRoute({ kind: 'review', item, edit: false })
  const active = !!chat || tab !== 'home' || route.kind !== 'main' || !!drawer
  const back = () => {
    if (drawer) {
      if (drawer === 'licenses' || drawer === 'info') setDrawer('settings')
      else closeDrawer()
    } else if (route.kind === 'review') {
      if (route.edit) exit()
      else document.querySelector<HTMLButtonElement>('.review .btn.plain')?.click()
    } else if (route.kind !== 'main') exit()
    else if (chat) closeChat()
    else if (tab !== 'home') go('home')
  }
  useEscape(active ? back : undefined)

  const backRef = useRef(back)
  backRef.current = back
  useEffect(() => {
    if (!active || !window.history.pushState) return
    const marker = performance.now()
    try {
      history.pushState({ ieum: marker }, '')
    } catch {
      return
    }
    function pop() {
      const sheet = document.querySelector<HTMLDialogElement>('dialog[open]')
      if (sheet) sheet.dispatchEvent(new Event('cancel', { cancelable: true }))
      else backRef.current()
      if (history.state?.ieum !== marker) history.pushState({ ieum: marker }, '')
    }
    window.addEventListener('popstate', pop)
    return () => {
      window.removeEventListener('popstate', pop)
      if (history.state?.ieum === marker) history.back()
    }
  }, [active])

  function page() {
    if (route.kind === 'camera')
      return (
        <CameraPage
          key={epoch}
          source={route.input}
          voice={prefs.voice}
          onClose={exit}
          onPhotos={() => {
            exit()
            setDrawer('pictures')
          }}
          review={review}
        />
      )
    if (route.kind === 'sound')
      return (
        <SoundPage
          key={epoch}
          input={route.input}
          onClose={exit}
          review={review}
          voice={prefs.voice}
          onChoose={() => choose('sound')}
        />
      )
    if (route.kind === 'review')
      return <Review item={route.item} editing={route.edit} close={exit} save={save} />
    if (route.kind === 'detail') {
      const item = route.item
      const ask = (report?: SoundReport, index = 0) => {
        const topic = report
          ? 'sound'
          : item.kind === 'hold'
            ? item.hazards.includes('can')
              ? 'can'
              : 'clear'
            : item.line
              ? 'line'
              : 'clear'
        openChat(topicById(topic).title, report ? { report, index } : undefined)
      }
      return (
        <RecordDetail
          item={item}
          close={exit}
          ask={ask}
          edit={() => setRoute({ kind: 'review', item, edit: true })}
          remove={() => void remove(item)}
        />
      )
    }
    return (
      <Shell
        active={chat ? 'home' : tab}
        chatOpen={!!chat}
        onPage={go}
        onPictures={() => setDrawer('pictures')}
        onSettings={() => setDrawer('settings')}
      >
        {tab === 'home' || chat ? (
          <Home chat={chat} openChat={openChat} closeChat={closeChat} onAction={action} />
        ) : tab === 'guide' ? (
          <Guide ask={openChat} onAction={action} />
        ) : (
          <RecordsPage
            items={recents}
            unavailable={blocked}
            loading={loading}
            open={(item) => setRoute({ kind: 'detail', item })}
            start={() => action('camera')}
            openAudio={() => action('audio')}
          />
        )}
      </Shell>
    )
  }
  return (
    <>
      {page()}
      {drawer && (
        <Tools
          key={drawer}
          page={drawer}
          switchPage={setDrawer}
          onClose={() =>
            drawer === 'licenses' || drawer === 'info' ? setDrawer('settings') : closeDrawer()
          }
          settings={prefs}
          setSettings={changeSettings}
          openImage={openImage}
          openSound={openSound}
          pick={choose}
        />
      )}
      <input
        hidden
        type="file"
        ref={imageInput}
        aria-label="사진 파일 선택"
        accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif"
        onChange={(e) => receiveFile(e.target.files?.[0], 'photo')}
      />
      <input
        hidden
        type="file"
        ref={soundInput}
        aria-label="녹음 파일 선택"
        accept="audio/*"
        onChange={(e) => receiveFile(e.target.files?.[0], 'sound')}
      />
      {toast && <Toast key={toast.id} {...toast} onClose={hideToast} />}
    </>
  )
}
