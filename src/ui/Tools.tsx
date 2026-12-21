import { useState, useEffect } from 'react'
import {
  ArrowUpRight,
  AudioLines,
  Camera,
  Check,
  ChevronRight,
  CircleHelp,
  FileAudio,
  Files,
  FolderOpen,
  ListChecks,
  LockKeyhole,
  Mic,
  ScanLine,
  Search,
  Volume2,
  ZapOff,
} from 'lucide-react'
import { categories, findTopics, topics, type Category, type GuideAction } from '../core/knowledge'
import { readBytes } from '../core/assets'
import type { ImageSource, Settings, SoundSource } from '../core/types'
import { Art, Button, CheckRow, Row, Sheet, Switch, order, cx, Skeleton } from './common'
import { topicIcon } from './Home'

export type Drawer = 'settings' | 'pictures' | 'sound' | 'checklist' | 'licenses' | 'info'
export const workChecks = [
  '작업대 위와 아래, 틈 너머의 가연물과 용기를 확인했어요.',
  '환기·배기 설비와 소화 장비를 점검했어요.',
  '차광 용접면, 장갑, 보호복 등 보호구를 갖췄어요.',
  '작업 지시서와 현장의 화기 작업 절차를 확인했어요.',
]
export const library: readonly [Extract<ImageSource, { kind: 'library' }>['name'], string][] = [
  ['scene', '작업대 한쪽'],
  ['can', '원통형 용기'],
  ['rescan', '정리한 작업대'],
  ['joint', '맞대기 이음'],
]

export function Checklist({ onFinish }: { onFinish: () => void }) {
  const [done, setDone] = useState<number[]>([])
  const toggle = (id: number) =>
    setDone((list) => (list.includes(id) ? list.filter((i) => i !== id) : [...list, id]))
  return (
    <div className="checklist">
      <div className="check-status">
        <span>직접 확인한 항목</span>
        <b>
          {done.length} / {workChecks.length}
        </b>
      </div>
      <div className="progress">
        <span style={{ width: (done.length / workChecks.length) * 100 + '%' }} />
      </div>
      {workChecks.map((text, i) => (
        <CheckRow key={text} checked={done.includes(i)} onToggle={() => toggle(i)}>
          {text}
        </CheckRow>
      ))}
      <p className="note">
        점검표는 현장의 작업 허가 절차를 대신할 수 없어요. 확인하기 어려운 항목이 있으면 작업을
        보류해 주세요.
      </p>
      <Button icon={Check} onClick={onFinish} disabled={done.length !== workChecks.length}>
        점검 마치기
      </Button>
    </div>
  )
}

function Licenses() {
  const [text, setText] = useState('')
  useEffect(() => {
    void readBytes('licenses')
      .then((data) => setText(new TextDecoder().decode(data)))
      .catch(() => setText('소스 폴더의 LICENSE 및 notices에서 확인할 수 있어요.'))
  }, [])
  return text ? <pre className="licenses">{text}</pre> : <Skeleton count={5} />
}

interface ToolsProps {
  page: Drawer
  switchPage: (page: Drawer) => void
  onClose: () => void
  settings: Settings
  setSettings: (value: Settings) => void
  openImage: (value: ImageSource) => void
  openSound: (value: SoundSource) => void
  pick: (kind: 'photo' | 'sound') => void
}
export function Tools({
  page,
  switchPage,
  onClose,
  settings,
  setSettings,
  openImage,
  openSound,
  pick,
}: ToolsProps) {
  const name = {
    settings: '설정',
    pictures: '사진으로 살펴보기',
    sound: '소리 분석',
    checklist: '작업 전 점검표',
    licenses: '오픈소스 라이선스',
    info: '이음 정보',
  }[page]
  const toggle = (key: keyof Settings) => setSettings({ ...settings, [key]: !settings[key] })
  return (
    <Sheet title={name} onClose={onClose}>
      {page === 'settings' && (
        <>
          <Row
            icon={Volume2}
            title="음성 안내"
            detail="기기의 한국어 음성으로 변화를 알려요."
            onClick={() => toggle('voice')}
            end={<Switch checked={settings.voice} />}
          />
          <Row
            icon={ZapOff}
            title="동작 줄이기"
            detail="화면 전환과 버튼 움직임을 줄여요."
            onClick={() => toggle('reduce')}
            end={<Switch checked={settings.reduce} />}
          />
          <div className="rule" />
          <Row icon={LockKeyhole} title="이음 정보와 개인정보" onClick={() => switchPage('info')} />
          <Row icon={Files} title="오픈소스 라이선스" onClick={() => switchPage('licenses')} />
          <p className="smallprint">이음 1.0 · 모든 분석은 이 기기에서 처리해요.</p>
        </>
      )}
      {page === 'info' && (
        <div className="stack explain">
          <h3>용접 전, 한 번 더 확인해요</h3>
          <p>
            이음은 작업대의 물건과 직선 맞대기 이음을 찾고, 소리의 변화를 기록해요. 영상은
            YOLO11n으로 분석하고 소리는 짧은 구간마다 푸리에 변환을 적용해요.
          </p>
          <h3>보이는 범위만 살펴봐요</h3>
          <p>
            학습에 사용한 작업대 이미지와 합성 자료는 실제 작업 환경과 다를 수 있어요. 상자나 캔을
            놓치거나 다른 물건을 잘못 찾을 수 있어요. 인화성이나 용접 결함은 판정하지 않아요.
          </p>
          <h3>기기에 남는 정보</h3>
          <p>
            저장하기를 누른 기록과 선택한 사진, 설정은 현재 브라우저에만 남아요. 원본 영상과 녹음은
            저장하지 않아요. 질문은 기기에 담긴 가이드에서 답을 찾아요.
          </p>
          <p className="note">
            아크를 켜기 전 카메라를 닫고 기기를 안전한 곳에 두세요. 보호구와 현장의 작업 기준을
            우선해 주세요.
          </p>
        </div>
      )}
      {page === 'licenses' && <Licenses />}
      {page === 'pictures' && (
        <>
          <Button icon={FolderOpen} onClick={() => pick('photo')}>
            내 사진 선택
          </Button>
          <div className="inline-heading">
            <h3>가이드 사진</h3>
            <small>한 장씩 분석해 보세요.</small>
          </div>
          <div className="gallery">
            {library.map(([id, label], i) => (
              <button
                className="gallery-item enter"
                style={order(i)}
                key={id}
                onClick={() => openImage({ kind: 'library', name: id })}
              >
                <Art name={id} />
                <span>
                  {label}
                  <ChevronRight size={16} />
                </span>
              </button>
            ))}
          </div>
          <p className="smallprint">
            사진은 기기 안에서 분석해요. 저장할 사진은 나중에 고를 수 있어요.
          </p>
        </>
      )}
      {page === 'sound' && (
        <>
          <Row
            icon={Mic}
            title="마이크로 살펴보기"
            detail="소리 변화를 실시간으로 기록해요."
            onClick={() => openSound({ kind: 'mic' })}
          />
          <Row
            icon={FileAudio}
            title="녹음 파일 열기"
            detail="0.5초~3분 · 최대 24MB"
            onClick={() => pick('sound')}
          />
          <Row
            icon={AudioLines}
            title="용접음 10초 살펴보기"
            detail="가이드에 담긴 용접음을 분석해요."
            onClick={() => openSound({ kind: 'library' })}
          />
          <p className="note">원음은 저장하지 않아요. 분석을 종료하면 마이크도 꺼져요.</p>
        </>
      )}
      {page === 'checklist' && <Checklist onFinish={onClose} />}
    </Sheet>
  )
}

const quickTools: [GuideAction, typeof Camera, string, string][] = [
  ['checklist', ListChecks, '작업 전 점검표', '주변과 보호구 확인'],
  ['photos', ScanLine, '사진 분석', '주변 물건과 용접선'],
  ['audio', AudioLines, '소리 분석', '마이크와 녹음 파일'],
]

export function Guide({
  onAction,
  ask,
}: {
  onAction: (k: GuideAction) => void
  ask: (q: string) => void
}) {
  const [category, setCategory] = useState<Category | '전체'>('전체')
  const [query, setQuery] = useState('')
  const filtered = (query.trim() ? findTopics(query).map((hit) => hit.topic) : topics).filter(
    (t) => category === '전체' || t.group === category,
  )
  return (
    <div className="screen guide-screen">
      <header className="section-intro enter">
        <h1>가이드</h1>
      </header>
      <div className="quick-tools">
        {quickTools.map(([id, Icon, label, detail], i) => (
          <button className="tool enter" key={id} onClick={() => onAction(id)} style={order(i + 1)}>
            <Icon size={28} />
            <span>
              <b>{label}</b>
              <small>{detail}</small>
            </span>
            <ChevronRight size={19} />
          </button>
        ))}
      </div>
      <div className="guide-content enter" style={order(3)}>
        <div className="subhead">
          <h2>자주 묻는 질문</h2>
          <label className="inline-search">
            <Search size={19} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="질문 검색"
              aria-label="질문 검색"
            />
          </label>
        </div>
        <div className="filters" aria-label="카테고리">
          {(['전체', ...categories] as const).map((k) => (
            <button
              className={cx(k === category && 'active')}
              key={k}
              aria-pressed={category === k}
              onClick={() => setCategory(k)}
            >
              {k}
            </button>
          ))}
        </div>
        <div className="guide-list">
          {filtered.map((t) => {
            const Icon = topicIcon(t)
            return (
              <button key={t.id} className="guide-row" onClick={() => ask(t.title)}>
                <Icon size={21} />
                <span>{t.title}</span>
                <ArrowUpRight size={18} />
              </button>
            )
          })}
        </div>
        {!filtered.length && (
          <div className="empty compact">
            <CircleHelp size={30} />
            <h3>일치하는 질문이 없어요</h3>
            <button
              className="text-link"
              onClick={() => {
                setQuery('')
                setCategory('전체')
              }}
            >
              전체 질문 보기
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
