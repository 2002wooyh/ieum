import { useEffect, useState, useRef } from 'react'
import {
  AudioLines,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  FileAudio,
  Headphones,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  Square,
  Bookmark,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { assetUrl } from '../core/assets'
import {
  makeRecord,
  clamp,
  type SoundReport,
  type SoundSource,
  type SessionRecord,
} from '../core/types'
import { inspectAudio } from '../sound/input'
import { median, peakIndex } from '../sound/spectrum'
import { useMicrophone, type MicController } from '../sound/useMicrophone'
import { Badge, Button, cx, IconButton, PageBar, Row, Skeleton, order } from './common'

export const interval = (data: SoundReport, idx: number) => {
  const time = data.series[idx]?.time ?? 0
  return `${time.toFixed(1)}~${Math.min(time + 0.5, data.seconds).toFixed(1)}초`
}

export function LiveLevel({ mic, compact = false }: { mic: MicController; compact?: boolean }) {
  const last = mic.levels.at(-1)
  const changed = last?.valid && mic.latest !== null && last.time - mic.latest < 3
  const quiet = last && !last.valid
  const message = quiet
    ? '소리 비교를 쉬고 있어요'
    : changed
      ? '소리가 달라졌어요'
      : !last || last.time < 3
        ? '기준 소리를 모으고 있어요'
        : '소리를 살펴보고 있어요'
  return (
    <div
      className={cx('live-level', compact && 'slim', !!changed && 'changed', !!quiet && 'quiet')}
    >
      <div className="signal-header">
        <b aria-live="polite">{message}</b>
        <span>{last ? (last.time + 0.5).toFixed(1) : '0.0'}초</span>
      </div>
      <div className="wave" aria-label="최근 소리 크기">
        {Array.from({ length: 36 }, (_, i) => {
          const b = mic.levels.at(i - 36)
          return (
            <i
              key={i}
              style={{
                height: (b ? clamp((b.db + 65) / 60, 0.035, 1) * 100 : 3) + '%',
                opacity: b?.valid ? 1 : 0.36,
              }}
            />
          )
        })}
      </div>
      {!compact && (
        <p>
          {quiet
            ? '소리가 너무 작거나 입력이 포화됐어요.'
            : changed
              ? `${mic.latest!.toFixed(1)}초부터 달라진 구간을 표시했어요.`
              : '최근 소리의 크기와 주파수 비중을 비교해요.'}
        </p>
      )}
    </div>
  )
}

function SoundChart({
  data,
  value,
  select,
}: {
  data: SoundReport
  value: number
  select: (n: number) => void
}) {
  const { series } = data
  const windowLength = Math.min(series.length, 26)
  const [offset, setOffset] = useState(() => clamp(value - 12, 0, series.length - windowLength))
  const start = clamp(offset, 0, series.length - windowLength)
  const chunk = series.slice(start, start + windowLength)
  const valid = series.filter((s) => s.valid)
  const middle = median(valid.map((s) => s.ratio))
  const ceiling = Math.max(5, ...chunk.map((s) => (s.valid ? s.ratio : 0)), middle) * 1.18
  function change(num: number) {
    const ix = clamp(num, 0, series.length - 1)
    if (ix < start || ix >= start + windowLength)
      setOffset(clamp(ix - 12, 0, series.length - windowLength))
    select(ix)
  }
  useEffect(() => {
    if (value < start || value >= start + windowLength)
      setOffset(clamp(value - 12, 0, series.length - windowLength))
  }, [start, value, windowLength, series.length])
  const selected = series[value]
  const label = selected?.valid ? selected.ratio.toFixed(1) + '%' : '비교 보류'
  return (
    <div className="chart">
      <div className="chart-head">
        <h3>2~5kHz 에너지 비중</h3>
        <b>{label}</b>
      </div>
      <div
        className="bars"
        role="group"
        aria-label="구간별 비중"
        onKeyDown={(e) => {
          if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return
          e.preventDefault()
          change(value + (e.key === 'ArrowLeft' ? -1 : 1))
        }}
      >
        <span className="midline" style={{ bottom: (middle / ceiling) * 100 + '%' }} />
        {chunk.map((b, k) => {
          const index = start + k
          return (
            <button
              type="button"
              key={index}
              className={cx(
                !b.valid && 'muted',
                data.events.includes(index) && 'event',
                index === value && 'picked',
              )}
              aria-label={`${interval(data, index)} ${b.valid ? b.ratio.toFixed(1) + '%' : '비교 보류'}`}
              aria-pressed={index === value}
              title={interval(data, index)}
              onClick={() => change(index)}
            >
              <i style={{ height: Math.max(3, b.valid ? (b.ratio / ceiling) * 100 : 0) + '%' }} />
            </button>
          )
        })}
      </div>
      <div className="axis-labels">
        <span>{series[start].time}초</span>
        <span>중앙값 {valid.length ? middle.toFixed(1) + '%' : '–'}</span>
        <span>
          {Number(Math.min(series[start + windowLength - 1].time + 0.5, data.seconds).toFixed(1))}초
        </span>
      </div>
      <div className="chart-nav">
        <IconButton
          label="이전 구간"
          icon={ChevronLeft}
          disabled={value === 0}
          onClick={() => change(value - 1)}
        />
        <b aria-live="polite">{interval(data, value)}</b>
        <IconButton
          label="다음 구간"
          icon={ChevronRight}
          disabled={value >= series.length - 1}
          onClick={() => change(value + 1)}
        />
      </div>
      {series.length > windowLength && (
        <input
          className="range"
          type="range"
          min={0}
          max={series.length - 1}
          value={value}
          onChange={(e) => change(Number(e.target.value))}
          aria-label="분석 구간 이동"
        />
      )}
    </div>
  )
}

function AudioPlayback({ src, time }: { src: string; time: number }) {
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)
  async function listen() {
    const player = audio.current
    if (!player) return
    if (playing) {
      player.pause()
      return
    }
    player.currentTime = Math.max(0, time - 1)
    try {
      await player.play()
    } catch {
      setFailed(true)
    }
  }
  useEffect(() => {
    audio.current?.pause()
  }, [time])
  return (
    <>
      <audio
        ref={audio}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(e) => {
          if (e.currentTarget.currentTime > time + 1.5) e.currentTarget.pause()
        }}
      />
      <Button tone="soft" disabled={failed} icon={playing ? Pause : Play} onClick={listen}>
        {failed
          ? '이 브라우저에서는 재생할 수 없어요'
          : playing
            ? '일시 정지'
            : '앞뒤 1초 함께 듣기'}
      </Button>
    </>
  )
}

export function SoundDetails({
  data,
  index,
  onIndex,
  src,
  ask,
}: {
  data: SoundReport
  index: number
  onIndex: (n: number) => void
  src?: string
  ask?: (report: SoundReport, index: number) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const bin = data.series[index]
  if (!bin) return <p className="note">분석할 수 있는 소리 구간이 없어요.</p>
  const maximum = peakIndex(data.series)
  const valid = bin.valid
  const number = data.series.filter((b) => b.valid).length
  const count = data.events.length
  return (
    <div className="sound-detail">
      <div className="summary-head enter">
        <Badge icon={AudioLines} tone={data.events.includes(index) ? 'warn' : 'blue'}>
          {data.events.includes(index) ? '소리 변화' : valid ? '소리 기록' : '비교 보류'}
        </Badge>
        <h2>
          {valid
            ? index === maximum && number > 1
              ? '이때 2~5kHz 비중이 가장 높았어요'
              : `${interval(data, index)} 구간이에요`
            : '이 구간은 비교하기 어려워요'}
        </h2>
        <p>
          {valid
            ? count > 0
              ? `${count}곳에 변화가 표시됐어요. 당시 작업 상황과 함께 살펴보세요.`
              : '막대를 눌러 구간별 소리를 비교해 보세요.'
            : '입력이 너무 작거나 포화된 구간, 음성 안내 구간은 비교에서 제외해요.'}
        </p>
      </div>
      <div className="enter" style={order(1)}>
        <SoundChart data={data} value={index} select={onIndex} />
        {src && <AudioPlayback src={src} time={bin.time} />}
      </div>
      <div className="stack enter" style={order(2)}>
        {count > 0 && (
          <div className="event-links">
            {data.events.map((i) => (
              <button key={i} className={cx(i === index && 'active')} onClick={() => onIndex(i)}>
                <AudioLines size={16} />
                {data.series[i].time.toFixed(1)}초
              </button>
            ))}
          </div>
        )}
        {valid && (
          <button
            className="band-toggle"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
          >
            <span>주파수 대역별 수치</span>
            <b>{expanded ? '접기' : '자세히'}</b>
          </button>
        )}
        {expanded && valid && (
          <div className="band-detail fade">
            {['0~500Hz', '0.5~2kHz', '2~5kHz', '5~10kHz', '10kHz 이상'].map((text, i) => (
              <div className="band-row" key={text}>
                <span>{text}</span>
                <div>
                  <i style={{ width: bin.bands[i] + '%' }} />
                </div>
                <b>{bin.bands[i].toFixed(1)}%</b>
              </div>
            ))}
            <small>
              분석 주파수 {data.rate / 1000}kHz · FFT 2,048점 · 구간 내 {bin.frames}회
            </small>
          </div>
        )}
        <p className="note">
          주변 소음과 마이크 위치에 따라서도 값이 달라져요. 소리 변화만으로 결함을 판단할 수 없어요.
        </p>
        {ask && (
          <Row
            icon={CircleHelp}
            title="소리가 달라지면 결함인가요?"
            onClick={() => ask(data, index)}
          />
        )}
      </div>
    </div>
  )
}

export function SoundPage({
  input,
  onClose,
  review,
  voice,
  onChoose,
}: {
  input: SoundSource
  onClose: () => void
  review: (value: SessionRecord) => void
  voice: boolean
  onChoose: () => void
}) {
  const [report, setReport] = useState<SoundReport>()
  const [index, setIndex] = useState(0)
  const [problem, setProblem] = useState('')
  const [src, setSrc] = useState<string>()
  const [speak, setSpeak] = useState(voice)
  const mic = useMicrophone(speak)
  const isMic = input.kind === 'mic'
  const data = report ?? mic.finished
  useEffect(() => {
    if (input.kind === 'mic') return
    const controller = new AbortController()
    let url: string | undefined
    async function load() {
      if (input.kind === 'mic') return
      try {
        const result = await inspectAudio(input, controller.signal)
        if (controller.signal.aborted) return
        if (!result.series.length) throw new Error('Empty file')
        url = input.kind === 'library' ? await assetUrl('audio') : URL.createObjectURL(input.file)
        setSrc(url)
        setIndex(Math.max(0, peakIndex(result.series)))
        setReport(result)
      } catch (e) {
        if (!controller.signal.aborted)
          setProblem(
            e instanceof RangeError
              ? e.message
              : '파일을 읽지 못했어요. WAV나 MP3 녹음을 다시 선택해 주세요.',
          )
      }
    }
    void load()
    return () => {
      controller.abort()
      if (url && input.kind === 'file') URL.revokeObjectURL(url)
    }
  }, [input])
  const done = () => {
    const result = mic.stop()
    if (result) setIndex(result.events[0] ?? Math.max(0, peakIndex(result.series)))
  }
  function save(data: SoundReport) {
    review(makeRecord({ source: input.kind, kind: 'sound', sound: { ...data, selected: index } }))
  }
  return (
    <div className="subpage">
      <PageBar
        title={data ? '소리 분석 결과' : '소리 분석'}
        onBack={onClose}
        right={
          isMic && !data ? (
            <IconButton
              icon={speak ? Volume2 : VolumeX}
              label={speak ? '음성 끄기' : '음성 켜기'}
              onClick={() => setSpeak((v) => !v)}
            />
          ) : undefined
        }
      />
      <main className="reading-width">
        {data ? (
          <>
            <div className="source-line">
              {input.kind === 'library' ? '가이드 용접음' : isMic ? '마이크 입력' : '내 녹음'} ·{' '}
              {data.seconds.toFixed(1)}초
            </div>
            <SoundDetails data={data} index={index} onIndex={setIndex} src={src} />
            <div className="sticky-action">
              <Button icon={Bookmark} onClick={() => save(data)}>
                기록에 남기기
              </Button>
            </div>
          </>
        ) : problem ? (
          <div className="empty">
            <FileAudio size={40} />
            <h2>다른 녹음을 골라 주세요</h2>
            <p>{problem}</p>
            <Button onClick={onChoose}>파일 다시 선택</Button>
          </div>
        ) : isMic ? (
          <div className="mic-page enter">
            {mic.status === 'live' ? (
              <>
                <Badge tone="teal" icon={Mic}>
                  마이크 사용 중
                </Badge>
                <LiveLevel mic={mic} />
                <p className="note">표시한 변화 {mic.events}건 · 원음은 저장하지 않아요.</p>
                <Button icon={Square} onClick={done} disabled={!mic.levels.length}>
                  분석 마치기
                </Button>
              </>
            ) : (
              <>
                <span className="audio-art">
                  <Headphones size={52} />
                </span>
                <h2>{mic.status === 'error' ? '마이크를 열지 못했어요' : '소리만 살펴볼까요?'}</h2>
                <p>
                  {mic.error ||
                    '0.5초마다 소리의 크기와 주파수 비중을 비교해요. 주변 소리가 섞이지 않는 곳에 기기를 고정해 주세요.'}
                </p>
                <p className="note">
                  소리를 분석하는 동안 화면을 열어 두세요. 다른 화면으로 이동하면 마이크가 꺼져요.
                </p>
                <Button
                  icon={mic.error ? RotateCcw : Mic}
                  loading={mic.status === 'opening'}
                  onClick={mic.start}
                >
                  {mic.error
                    ? '다시 시도'
                    : mic.status === 'opening'
                      ? '마이크 연결 중'
                      : '마이크 켜기'}
                </Button>
                {mic.error && (
                  <Button tone="quiet" icon={MicOff} onClick={onChoose}>
                    저장된 녹음 선택
                  </Button>
                )}
              </>
            )}
          </div>
        ) : (
          <div className="stack pending-sound">
            <Badge icon={AudioLines}>소리 분석 중</Badge>
            <Skeleton count={4} />
          </div>
        )}
      </main>
    </div>
  )
}
