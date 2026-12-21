import { useState, useRef, useLayoutEffect, type ReactNode } from 'react'
import {
  ArrowUp,
  ArrowUpRight,
  AudioLines,
  BookOpen,
  Camera,
  History,
  House,
  Image as PictureIcon,
  Mic,
  ScanLine,
  Search,
  Settings,
  ShieldCheck,
  X,
  ArrowLeft,
  ChevronRight,
  type LucideIcon,
} from 'lucide-react'
import {
  answer,
  describeSound,
  findTopics,
  recommended,
  topicById,
  type Topic,
  type GuideAction,
} from '../core/knowledge'
import type { SoundReport, Tab } from '../core/types'
import { Brand, IconButton, Mark, cx, order, Row } from './common'

export type ChatStart = {
  key: number
  query: string
  context?: { report: SoundReport; index: number }
}
const tabs: [Tab, LucideIcon, string][] = [
  ['home', House, '홈'],
  ['guide', BookOpen, '가이드'],
  ['records', History, '기록'],
]
export function Shell({
  active,
  onPage,
  onSettings,
  onPictures,
  chatOpen,
  children,
}: {
  active: Tab
  onPage: (tab: Tab) => void
  onSettings: () => void
  onPictures: () => void
  chatOpen: boolean
  children: ReactNode
}) {
  return (
    <div className={cx('shell', chatOpen && 'chat-open')}>
      <header className="nav-header">
        <div className="nav-inner">
          <button
            type="button"
            className="home-brand"
            onClick={() => onPage('home')}
            aria-label="이음 홈"
          >
            <Brand />
          </button>
          <div className="nav-tools">
            <IconButton label="사진으로 살펴보기" icon={PictureIcon} onClick={onPictures} />
            <IconButton label="설정" icon={Settings} onClick={onSettings} />
          </div>
          <nav className="tabs" aria-label="메인 메뉴">
            {tabs.map(([id, Icon, text]) => (
              <button
                type="button"
                aria-current={active === id ? 'page' : undefined}
                onClick={() => onPage(id)}
                key={id}
              >
                <Icon size={23} strokeWidth={active === id ? 2.25 : 1.8} />
                {text}
              </button>
            ))}
          </nav>
        </div>
      </header>
      <main key={active} id="content">
        {children}
      </main>
    </div>
  )
}

export const topicIcon = (t: Topic) =>
  t.group === '작업 준비'
    ? ShieldCheck
    : t.group === '용접음'
      ? AudioLines
      : t.group === '용접선'
        ? ScanLine
        : Settings
const actions: Record<GuideAction, [string, LucideIcon]> = {
  camera: ['카메라로 살펴보기', Camera],
  listen: ['용접음 10초 살펴보기', AudioLines],
  records: ['내 기록 열기', History],
  audio: ['소리 분석 열기', Mic],
  checklist: ['작업 전 점검표', ShieldCheck],
  photos: ['사진으로 살펴보기', PictureIcon],
  settings: ['설정 열기', Settings],
}

function QuestionRow({
  topic,
  onAsk,
  index = 0,
}: {
  topic: Topic
  onAsk: (value: string) => void
  index?: number
}) {
  const Icon = topicIcon(topic)
  return (
    <button
      type="button"
      onClick={() => onAsk(topic.title)}
      className="question-row enter"
      style={order(index)}
    >
      <Icon size={20} />
      <span>{topic.title}</span>
      <ArrowUpRight size={18} />
    </button>
  )
}

function Composer({
  submit,
  initial = false,
  focus = false,
  placeholder,
  onValue,
}: {
  submit: (value: string) => void
  initial?: boolean
  focus?: boolean
  placeholder: string
  onValue?: (value: string) => void
}) {
  const [value, setValue] = useState('')
  const [active, setActive] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => {
    if (focus) field.current?.focus({ preventScroll: true })
  }, [focus])
  function send(text: string) {
    submit(text.trim())
    setValue('')
    onValue?.('')
    setActive(false)
    field.current?.blur()
  }
  const hits = active && value.trim() && initial ? findTopics(value).slice(0, 3) : []
  return (
    <div className="composer-wrap">
      <form
        className={cx('composer', initial && 'home-composer')}
        onSubmit={(e) => {
          e.preventDefault()
          send(value)
        }}
        role="search"
      >
        {initial && <Search size={22} />}
        <input
          type="text"
          ref={field}
          onChange={(e) => {
            setValue(e.target.value)
            onValue?.(e.target.value)
          }}
          value={value}
          enterKeyHint="send"
          maxLength={220}
          autoComplete="off"
          onFocus={() => setActive(true)}
          onBlur={() => setActive(false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && e.nativeEvent.isComposing) e.preventDefault()
          }}
          aria-label={placeholder}
          placeholder={placeholder}
        />
        {value && (
          <button
            type="button"
            className="clear-question"
            aria-label="입력 지우기"
            onClick={() => {
              setValue('')
              onValue?.('')
              field.current?.focus()
            }}
          >
            <X size={16} />
          </button>
        )}
        <button
          type="submit"
          className="submit"
          aria-label={value.trim() ? '질문 보내기' : '질문창 열기'}
          disabled={!initial && !value.trim()}
        >
          <ArrowUp size={22} strokeWidth={2.6} />
        </button>
      </form>
      {!!hits.length && (
        <div
          className="matches"
          onMouseDown={(e) => e.preventDefault()}
          onPointerDown={(e) => e.preventDefault()}
        >
          {hits.map((hit) => (
            <QuestionRow key={hit.topic.id} topic={hit.topic} onAsk={send} />
          ))}
        </div>
      )}
    </div>
  )
}

export function ChatResponse({
  question,
  onAction,
  onAsk,
  context,
}: {
  question: string
  onAction: (action: GuideAction) => void
  onAsk: (question: string) => void
  context?: ChatStart['context']
}) {
  const result = answer(question)
  const matched = result.kind === 'answer' ? result.topic : undefined
  const button = matched?.action
  const choices = result.kind === 'choices' ? result.items : result.topic.related.map(topicById)
  return (
    <article className="exchange">
      <div className="user-bubble enter">{question}</div>
      <div className="answer enter" style={order(2)}>
        <div className="speaker">
          <Mark />
          이음 가이드
        </div>
        {context && <p className="note blue">{describeSound(context.report, context.index)}</p>}
        {matched ? (
          matched.text.map((text) => <p key={text}>{text}</p>)
        ) : (
          <p>
            {findTopics(question).length
              ? '궁금한 내용을 골라 주세요.'
              : '아직 이 질문에 맞는 답변이 없어요. 아래 질문이나 다른 표현으로 찾아보세요.'}
          </p>
        )}
        {button && (
          <Row
            title={actions[button][0]}
            icon={actions[button][1]}
            onClick={() => onAction(button)}
            className="response-action"
          />
        )}
      </div>
      <div className="followups">
        {matched && <h3>이어서 물어보세요</h3>}
        {choices.map((topic) => (
          <QuestionRow key={topic.id} topic={topic} onAsk={onAsk} />
        ))}
      </div>
    </article>
  )
}

function Chat({
  initial,
  onClose,
  onAction,
}: {
  initial: ChatStart
  onClose: () => void
  onAction: (action: GuideAction) => void
}) {
  const [messages, setMessages] = useState(initial.query ? [initial.query] : [])
  const [draft, setDraft] = useState('')
  const log = useRef<HTMLDivElement>(null)
  function send(text: string) {
    if (text.trim()) {
      setMessages((list) => [...list, text])
      setDraft('')
    }
  }
  useLayoutEffect(() => {
    const el = log.current
    if (!el) return
    const active = el.lastElementChild as HTMLElement | null
    if (active) el.scrollTop = active.offsetTop
  }, [messages])
  const suggestions = draft.trim()
    ? findTopics(draft)
        .slice(0, 5)
        .map((hit) => hit.topic)
    : recommended
  return (
    <section className="chat-panel enter" aria-label="이음에게 질문">
      <header className="chat-head">
        <IconButton icon={ArrowLeft} label="홈으로 돌아가기" onClick={onClose} />
        <h2>이음에게 질문</h2>
        <IconButton label="대화 닫기" icon={X} onClick={onClose} />
      </header>
      <div className="chat-log" ref={log} role="log" aria-live="polite">
        {messages.map((q, i) => (
          <ChatResponse
            key={i}
            question={q}
            onAsk={send}
            onAction={onAction}
            context={i === 0 ? initial.context : undefined}
          />
        ))}
        {(!messages.length || draft.trim()) && (
          <div className="chat-empty">
            {!messages.length && (
              <>
                <Mark />
                <h2>무엇이 궁금하세요?</h2>
              </>
            )}
            <h3>{draft.trim() ? '관련 질문' : '추천 질문'}</h3>
            {suggestions.length ? (
              suggestions.map((t, i) => <QuestionRow key={t.id} topic={t} onAsk={send} index={i} />)
            ) : (
              <p>용접선, 소리, 작업 준비에 대해 물어보세요.</p>
            )}
          </div>
        )}
      </div>
      <footer className="chat-bottom">
        <Composer
          key={messages.length}
          submit={send}
          onValue={setDraft}
          focus={!initial.query && !messages.length}
          placeholder={messages.length ? '다른 질문을 입력하세요' : '용접에 대해 물어보세요'}
        />
      </footer>
    </section>
  )
}

interface Props {
  chat?: ChatStart
  openChat: (query: string) => void
  closeChat: () => void
  onAction: (action: GuideAction) => void
}
export function Home({ chat, openChat, closeChat, onAction }: Props) {
  return (
    <div className={cx('home-layout', !!chat && 'with-chat')}>
      <div className="home-main">
        <section className="greeting">
          <h1 className="enter">
            오늘도 한 번 더,
            <br /> 주변을 살펴봐요
          </h1>
          <button
            className="lens-trigger enter"
            style={order(1)}
            type="button"
            onClick={() => onAction('camera')}
            aria-label="눌러서 주변 살피기"
          >
            <span className="camera-art" aria-hidden="true">
              <span />
            </span>
            <b>눌러서 주변 살피기</b>
          </button>
        </section>
        <section className="quick-questions" aria-label="질문 검색">
          <button className="question-title enter" onClick={() => openChat('')}>
            <Mark />
            이음에게 질문
            <ChevronRight size={19} />
          </button>
          <div className="enter" style={order(2)}>
            <Composer initial submit={openChat} placeholder="용접에 대해 물어보세요" />
          </div>
          <div className="recommendations">
            <h2 className="enter" style={order(3)}>
              추천 질문
            </h2>
            {recommended.map((topic, i) => (
              <QuestionRow key={topic.id} topic={topic} index={4 + i} onAsk={openChat} />
            ))}
          </div>
        </section>
      </div>
      {chat && <Chat key={chat.key} initial={chat} onClose={closeChat} onAction={onAction} />}
    </div>
  )
}
