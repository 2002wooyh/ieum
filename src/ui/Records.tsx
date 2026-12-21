import { useState } from 'react'
import {
  ArrowUpRight,
  AudioLines,
  Bookmark,
  Camera,
  Check,
  ChevronRight,
  Download,
  History,
  ListChecks,
  MessageCircle,
  Pencil,
  ScanLine,
  ShieldAlert,
  Trash2,
} from 'lucide-react'
import type { SessionRecord, SoundReport, Photo } from '../core/types'
import { peakIndex } from '../sound/spectrum'
import { Badge, Button, cx, IconButton, order, PageBar, Row, Sheet, Skeleton } from './common'
import { interval, SoundDetails } from './Audio'

export const recordNames = {
  preparation: '직선 맞대기 이음',
  check: '주변 살피기',
  sound: '용접음 분석',
  hold: '확인할 물건',
}
const origin = {
  photo: '내 사진',
  library: '가이드 자료',
  camera: '카메라',
  file: '내 녹음',
  mic: '마이크',
}
const labels = { can: '원통형 용기', box: '종이 상자' }
const style = { preparation: 'blue', check: 'teal', sound: 'blue', hold: 'warn' } as const
const icons = { preparation: ScanLine, check: ListChecks, sound: AudioLines, hold: ShieldAlert }
const dateTime = new Intl.DateTimeFormat('ko-KR', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})
function toCSV(data: SoundReport) {
  const rows = [
    'start_s,end_s,valid,frames,rms_dBFS,share_0_500Hz,share_500_2000Hz,share_2000_5000Hz,share_5000_10000Hz,share_10000plusHz,peak_Hz,change',
  ]
  data.series.forEach((b, i) =>
    rows.push(
      [
        b.time,
        Math.min(b.time + 0.5, data.seconds),
        Number(b.valid),
        b.frames,
        b.valid ? b.db.toFixed(4) : '',
        ...b.bands.map((value) => (b.valid ? value.toFixed(5) : '')),
        b.valid ? b.peakHz : '',
        Number(data.events.includes(i)),
      ].join(','),
    ),
  )
  const url = URL.createObjectURL(new Blob([rows.join('\r\n')], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'ieum-audio-' + new Date().toISOString().slice(0, 10) + '.csv'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 2000)
}

function RecordInfo({ item }: { item: SessionRecord }) {
  const hazards = [...new Set(item.hazards)].map((h) => labels[h]).join(', ')
  return (
    <dl className="record-info">
      <div>
        <dt>입력</dt>
        <dd>{origin[item.source]}</dd>
      </div>
      {!!hazards && (
        <div>
          <dt>위치 확인</dt>
          <dd>{hazards} 추정</dd>
        </div>
      )}
      {item.line && (
        <div>
          <dt>용접선</dt>
          <dd>{item.line === 'yolo' ? 'YOLO 인식' : '직접 지정'}</dd>
        </div>
      )}
      {item.direction && (
        <div>
          <dt>진행 방향</dt>
          <dd>{item.direction}</dd>
        </div>
      )}
      {item.sound && (
        <>
          <div>
            <dt>소리 분석</dt>
            <dd>
              {item.sound.seconds.toFixed(1)}초 · 변화 {item.sound.events.length}건
            </dd>
          </div>
          {item.sound.selected !== undefined && (
            <div>
              <dt>선택한 구간</dt>
              <dd>{interval(item.sound, item.sound.selected)}</dd>
            </div>
          )}
        </>
      )}
    </dl>
  )
}

interface ReviewProps {
  item: SessionRecord
  save: (item: SessionRecord) => Promise<boolean>
  close: () => void
  editing?: boolean
}
export function Review({ item, save, close, editing = false }: ReviewProps) {
  const [chosen, setChosen] = useState(() => (editing ? item.photos : []))
  const [note, setNote] = useState(item.note)
  const [saving, setSaving] = useState(false)
  const [discard, setDiscard] = useState(false)
  const [error, setError] = useState(false)
  const toggle = (p: Photo) =>
    setChosen((old) => (old.includes(p) ? old.filter((v) => v !== p) : [...old, p]))
  async function submit() {
    setSaving(true)
    setError(false)
    const ok = await save({ ...item, note: note.trim(), photos: chosen })
    if (!ok) {
      setError(true)
      setSaving(false)
    }
  }
  const back = () => {
    if (!saving) {
      if (editing) close()
      else setDiscard(true)
    }
  }
  return (
    <div className="subpage">
      <PageBar title={editing ? '기록 편집' : '작업 기록'} onBack={back} />
      <main className="reading-width review enter">
        <div className="stack">
          <h2>{editing ? '기록을 수정해요' : '무엇을 남길까요?'}</h2>
          <p>선택한 사진과 분석 수치, 메모만 이 기기에 저장해요.</p>
        </div>
        <RecordInfo item={item} />
        {!!item.photos.length && (
          <section className="pick-photos">
            <div className="inline-heading">
              <h3>사진 선택</h3>
              <small>{chosen.length}장 선택</small>
            </div>
            <div className="photo-strip">
              {item.photos.map((p, i) => (
                <button
                  type="button"
                  key={i}
                  aria-pressed={chosen.includes(p)}
                  className={cx(chosen.includes(p) && 'picked')}
                  onClick={() => toggle(p)}
                >
                  <img src={p.url} alt="" />
                  <i>
                    <Check size={14} strokeWidth={3} />
                  </i>
                  <span>{p.label}</span>
                </button>
              ))}
            </div>
          </section>
        )}
        <div className="memo">
          <label htmlFor="record-note">
            메모 <small>선택</small>
          </label>
          <textarea
            id="record-note"
            value={note}
            maxLength={500}
            rows={3}
            placeholder="다시 확인할 부분을 적어 보세요."
            onChange={(e) => setNote(e.target.value)}
          />
          <small>{note.length} / 500</small>
        </div>
        {error && (
          <p className="note red" role="alert">
            저장하지 못했어요. 브라우저의 저장 권한과 남은 용량을 확인해 주세요.
          </p>
        )}
        <div className="sticky-action stack">
          <Button loading={saving} icon={Bookmark} onClick={submit}>
            {editing ? '수정 내용 저장' : '기록 저장하기'}
          </Button>
          {!editing && (
            <Button tone="plain" disabled={saving} onClick={back}>
              저장하지 않고 닫기
            </Button>
          )}
        </div>
      </main>
      {discard && (
        <Sheet
          title="저장하지 않고 닫을까요?"
          onClose={() => setDiscard(false)}
          actions={
            <>
              <Button onClick={() => setDiscard(false)}>계속 작성하기</Button>
              <Button tone="plain" onClick={close}>
                저장하지 않고 닫기
              </Button>
            </>
          }
        >
          <p>이번 작업에서 확인한 사진과 분석 결과가 사라져요.</p>
        </Sheet>
      )}
    </div>
  )
}

export function RecordsPage({
  items,
  loading,
  open,
  start,
  openAudio,
  unavailable,
}: {
  items: SessionRecord[]
  loading: boolean
  open: (value: SessionRecord) => void
  start: () => void
  openAudio: () => void
  unavailable: boolean
}) {
  const [filter, setFilter] = useState<'전체' | '카메라와 사진' | '소리 분석'>('전체')
  const filtered = items.filter(
    (item) => filter === '전체' || (filter === '소리 분석' ? !!item.sound : item.kind !== 'sound'),
  )
  return (
    <div className="screen records-screen">
      <header className="section-intro enter">
        <h1>내 작업 기록</h1>
        {!!items.length && <small>{items.length}건</small>}
      </header>
      {unavailable && (
        <p className="note warn">
          이 창에서는 저장된 기록을 불러올 수 없어요. 브라우저 저장 권한을 확인해 주세요.
        </p>
      )}
      {!!items.length && (
        <div className="filters">
          {(['전체', '카메라와 사진', '소리 분석'] as const).map((name) => (
            <button
              key={name}
              className={cx(filter === name && 'active')}
              aria-pressed={filter === name}
              onClick={() => setFilter(name)}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      {loading ? (
        <Skeleton />
      ) : !filtered.length ? (
        <div className="empty enter">
          <div className="empty-symbol">
            <History size={48} />
          </div>
          <h2>{items.length ? '이 분류에는 기록이 없어요' : '첫 기록을 남겨 보세요'}</h2>
          <p>
            작업대 사진과 소리가 달라진 시점을
            <br />
            한곳에서 다시 살펴볼 수 있어요.
          </p>
          <Button onClick={start} icon={Camera}>
            주변 살피기
          </Button>
          <button className="text-link" onClick={openAudio}>
            <AudioLines size={19} />
            소리 분석 열기
          </button>
        </div>
      ) : (
        <div className="records-list">
          {filtered.map((item, i) => {
            const Icon = icons[item.kind]
            return (
              <button
                key={item.id}
                className="record-item enter"
                onClick={() => open(item)}
                style={order(Math.min(i, 5))}
              >
                {item.photos[0] ? (
                  <img src={item.photos[0].url} alt="" loading="lazy" />
                ) : (
                  <span className={cx('record-thumb', 'row-icon', style[item.kind])}>
                    <Icon size={30} />
                  </span>
                )}
                <span className="record-copy">
                  <small>{dateTime.format(item.created)}</small>
                  <b>{recordNames[item.kind]}</b>
                  <span>
                    {origin[item.source]}
                    {item.sound
                      ? ` · 소리 변화 ${item.sound.events.length}건`
                      : item.direction
                        ? ' · ' + item.direction
                        : ''}
                  </span>
                  {item.note && <small>{item.note}</small>}
                </span>
                <ChevronRight className="disclosure" size={21} />
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

export function RecordDetail({
  item,
  close,
  remove,
  edit,
  ask,
}: {
  item: SessionRecord
  close: () => void
  remove: () => void
  edit: () => void
  ask: (report?: SoundReport, index?: number) => void
}) {
  const data = item.sound
  const [index, setIndex] = useState(
    data?.selected ?? data?.events[0] ?? (data ? Math.max(0, peakIndex(data.series)) : 0),
  )
  const [confirm, setConfirm] = useState(false)
  const [photo, setPhoto] = useState<Photo>()
  return (
    <div className="subpage">
      <PageBar
        title="작업 기록"
        onBack={close}
        right={
          <>
            <IconButton label="기록 편집" icon={Pencil} size={20} onClick={edit} />
            <IconButton
              label="기록 삭제"
              icon={Trash2}
              size={20}
              onClick={() => setConfirm(true)}
            />
          </>
        }
      />
      <main className="reading-width record-detail enter">
        <div className="stack">
          <Badge icon={icons[item.kind]} tone={style[item.kind]}>
            {origin[item.source]}
          </Badge>
          <h1>{recordNames[item.kind]}</h1>
          <small>{dateTime.format(item.created)}</small>
        </div>
        {!!item.photos.length && (
          <div className="photo-strip saved">
            {item.photos.map((p, i) => (
              <button key={i} onClick={() => setPhoto(p)}>
                <img src={p.url} alt="" />
                <span>{p.label}</span>
              </button>
            ))}
          </div>
        )}
        <RecordInfo item={item} />
        {item.note && <p className="note memo-text">{item.note}</p>}
        {data ? (
          <>
            <SoundDetails data={data} index={index} onIndex={setIndex} ask={ask} />
            <Button tone="quiet" icon={Download} onClick={() => toCSV(data)}>
              분석 수치 내려받기 (.csv)
            </Button>
          </>
        ) : (
          <Row
            icon={MessageCircle}
            title="이 기록과 관련해 물어보기"
            onClick={() => ask()}
            end={<ArrowUpRight size={19} />}
          />
        )}
      </main>
      {photo && (
        <Sheet title={photo.label} onClose={() => setPhoto(undefined)}>
          <img src={photo.url} alt={photo.label} className="saved-photo" />
        </Sheet>
      )}
      {confirm && (
        <Sheet
          title="이 기록을 삭제할까요?"
          onClose={() => setConfirm(false)}
          actions={
            <div className="button-row">
              <Button tone="quiet" onClick={() => setConfirm(false)}>
                취소
              </Button>
              <Button tone="danger" onClick={remove}>
                삭제하기
              </Button>
            </div>
          }
        >
          <p>이 기록에 저장한 사진과 메모, 소리 분석 수치가 함께 삭제돼요.</p>
        </Sheet>
      )}
    </div>
  )
}
