import { useState, useRef, type PointerEvent } from 'react'
import {
  Camera,
  CameraOff,
  ChevronUp,
  ChevronDown,
  Image as ImageIcon,
  Info,
  Volume2,
  VolumeX,
  RotateCcw,
  AudioLines,
  ScanLine,
} from 'lucide-react'
import type { ImageSource, SessionRecord, Hazard } from '../core/types'
import { Art, Badge, Button, IconButton, PageBar, Sheet, cx } from '../ui/common'
import { Checklist } from '../ui/Tools'
import { FramingGuide, GuideLine, HazardBoxes, pointsOf, useStage } from './Overlay'
import { cautionText, titles } from './guidance'
import { Controls, type Detail } from './Controls'
import { useWork, type Work } from './useWork'

interface Props {
  source: ImageSource
  voice: boolean
  onClose: () => void
  onPhotos: () => void
  review: (item: SessionRecord) => void
}

function Access({ work: w, onPhotos }: { work: Work; onPhotos: () => void }) {
  const { feed } = w
  const kind = feed.phone ? '후면' : '전면'
  const waiting = feed.state === 'opening'
  const paused = feed.state === 'paused'
  const failed = feed.state === 'error'
  const text = failed
    ? feed.reason
    : paused
      ? '다시 시작하면 현재 위치에서 주변을 새로 살펴봐요.'
      : waiting
        ? feed.isCamera
          ? '권한 창이 뜨면 카메라 사용을 허용해 주세요.'
          : '사진의 방향과 크기를 확인하고 있어요.'
        : `${kind} 카메라 한 대로 작업대의 물건과 용접선을 찾아요. 촬영한 영상은 기기 밖으로 보내지 않아요.`
  const title = failed
    ? feed.isCamera
      ? '카메라를 열 수 없어요'
      : '사진을 열 수 없어요'
    : paused
      ? '카메라를 잠시 껐어요'
      : waiting
        ? feed.isCamera
          ? '카메라를 여는 중이에요'
          : '사진을 불러오고 있어요'
        : '카메라로 주변을 살펴봐요'
  return (
    <div className="access enter">
      <div className="access-lead">
        {failed ? (
          <span className="empty-symbol">
            <CameraOff size={45} />
          </span>
        ) : (
          <Art className="access-art" name="lock" />
        )}
        <h2>{title}</h2>
        <p>{text}</p>
      </div>
      <div className="access-actions">
        {!failed && feed.isCamera && (
          <p className="camera-fineprint">아크 점화 전까지만 카메라를 사용해 주세요.</p>
        )}
        {feed.isCamera && (
          <Button
            icon={failed || paused ? RotateCcw : Camera}
            loading={waiting}
            onClick={feed.start}
          >
            {waiting
              ? '연결 중'
              : failed
                ? '다시 시도'
                : paused
                  ? '카메라 다시 열기'
                  : '카메라 열기'}
          </Button>
        )}
        <Button tone={feed.isCamera ? 'plain' : 'blue'} icon={ImageIcon} onClick={onPhotos}>
          사진으로 살펴보기
        </Button>
      </div>
    </div>
  )
}

function CameraSheet({
  w,
  detail,
  item,
  cancel,
  close,
  choose,
}: {
  w: Work
  detail: Detail
  item?: Hazard
  cancel: () => void
  close: () => void
  choose: () => void
}) {
  const kind = (item ?? w.target)?.type
  if (detail === 'checklist')
    return (
      <Sheet title="작업 전 점검표" onClose={cancel}>
        <Checklist onFinish={cancel} />
      </Sheet>
    )
  if (detail === 'discard')
    return (
      <Sheet
        title="안내를 마칠까요?"
        onClose={cancel}
        actions={
          <>
            <Button onClick={() => w.finish()}>기록하고 마치기</Button>
            <Button tone="plain" onClick={close}>
              저장하지 않고 닫기
            </Button>
          </>
        }
      >
        <p>카메라와 마이크가 꺼져요. 이번 작업의 사진과 소리 분석 결과를 저장할 수 있어요.</p>
      </Sheet>
    )
  if (detail === 'help')
    return (
      <Sheet
        title="이음부 촬영 방법"
        onClose={cancel}
        actions={<Button onClick={cancel}>확인했어요</Button>}
      >
        <div className="stack explain">
          <Art
            name="joint"
            className="guide-example"
            alt="고정된 두 판 사이에 직선 이음이 하나 보이는 작업대"
          />
          <h3>두 판 사이의 틈을 가운데에 맞춰요</h3>
          <p>
            곧은 틈 한 줄의 양 끝을 화면 안에 담아 주세요. 반사광이나 그림자가 적고 양 끝이 가려지지
            않은 상태에서 카메라를 고정해 주세요.
          </p>
          <p className="note">
            선이 보이지 않으면 ‘두 점 직접 지정’을 눌러 사진 위의 시작점과 끝점을 선택하세요.
          </p>
        </div>
      </Sheet>
    )
  if (detail === 'correction')
    return (
      <Sheet
        title="다른 각도에서 확인해 주세요"
        onClose={cancel}
        actions={
          <Button
            onClick={() => {
              cancel()
              if (w.feed.isCamera) w.scan()
              else choose()
            }}
          >
            {w.feed.isCamera ? '주변 다시 살피기' : '다른 사진 선택'}
          </Button>
        }
      >
        <p>
          모양과 색이 비슷한 물건을 잘못 찾을 수 있어요. 실제 물건을 확인한 뒤 배경과 잘 구분되는
          각도에서 다시 살펴보세요.
        </p>
      </Sheet>
    )
  const copy = cautionText[kind ?? 'can']
  return (
    <Sheet
      title={copy.headline}
      onClose={cancel}
      actions={<Button onClick={cancel}>화면으로 돌아가기</Button>}
    >
      <div className="stack">
        <p>{copy.reason}</p>
        <p className={cx('note', kind === 'can' ? 'red' : 'warn')}>{copy.text}</p>
      </div>
    </Sheet>
  )
}

export function CameraPage({ source, voice, onClose, onPhotos, review }: Props) {
  const w = useWork(source, voice, review)
  const [detail, setDetail] = useState<Detail>()
  const [chosen, setChosen] = useState<Hazard>()
  const [expanded, expand] = useState(false)
  const dragY = useRef<number | undefined>(undefined)
  const dragged = useRef(false)
  const { feed, step, anchor, scanner, ready } = w
  const frozen = w.still && ['edit', 'orient', 'listen', 'still'].includes(step)
  const size = frozen && w.still ? w.still.canvas : feed.size
  const { stage, width, height } = useStage(size)
  const result = scanner.sample?.result
  const line =
    step === 'trace'
      ? w.current
      : step === 'find' && w.canUse
        ? result?.seam
        : frozen
          ? anchor?.line
          : null
  const visibleHazards = (step === 'inspect' || step === 'find') && !!w.hazards.length && !w.stale
  const sourceText =
    source.kind === 'library'
      ? '가이드 사진'
      : source.kind === 'photo'
        ? '내 사진'
        : frozen
          ? '정지 화면'
          : feed.phone
            ? '후면 카메라'
            : '전면 카메라'
  const primaryText =
    step === 'trace'
      ? w.current
        ? '용접선 추적 중'
        : '위치 확인 중'
      : step === 'lost'
        ? '표시 중단'
        : sourceText
  const stageKey =
    step +
    ':' +
    (w.target?.type ?? '') +
    ':' +
    (w.scanner.error ? 'failed' : scanner.sample ? 'ready' : 'pending')
  const close = () => {
    if (step === 'trace' || step === 'lost') setDetail('discard')
    else onClose()
  }
  const previous =
    ready && ['find', 'edit', 'orient', 'listen', 'still'].includes(step) ? w.previous : undefined

  function show(value: Detail) {
    setChosen(w.target)
    setDetail(value)
  }
  function toggleDrag(e: PointerEvent<HTMLButtonElement>) {
    if (dragY.current === undefined) return
    const dy = e.clientY - dragY.current
    dragged.current = Math.abs(dy) > 15
    if (dragged.current) expand(dy < 0)
    dragY.current = undefined
  }

  return (
    <div className="camera-page">
      <PageBar
        title={ready ? titles[step] : feed.isCamera ? '주변 살피기' : '사진 확인'}
        onClose={close}
        onBack={previous}
        right={
          ready && feed.isCamera ? (
            <IconButton
              label={w.speak ? '음성 안내 끄기' : '음성 안내 켜기'}
              size={21}
              icon={w.speak ? Volume2 : VolumeX}
              onClick={w.toggleVoice}
            />
          ) : undefined
        }
      />
      <main className={cx('workspace', !ready && 'concealed')} aria-hidden={!ready}>
        <div ref={stage} className="stage">
          <div className="frame" style={{ width: width || 1, height: height || 1 }}>
            {feed.isCamera ? (
              <video
                aria-label="카메라 영상"
                ref={feed.video}
                autoPlay
                muted
                playsInline
                disablePictureInPicture
              />
            ) : (
              feed.url && (
                <img
                  src={feed.url}
                  ref={feed.image}
                  onLoad={feed.loaded}
                  onError={feed.failImage}
                  draggable={false}
                  alt={sourceText}
                />
              )
            )}
            {frozen && w.still && (
              <img src={w.still.url} className="frozen" draggable={false} alt="선택한 이음부" />
            )}
            {visibleHazards && (
              <HazardBoxes
                items={w.hazards}
                open={(item) => {
                  setChosen(item)
                  setDetail('caution')
                }}
              />
            )}
            {step === 'edit' ? (
              <GuideLine
                width={width}
                height={height}
                editing
                change={w.setPoints}
                points={w.points}
              />
            ) : (
              !!line && <GuideLine width={width} height={height} points={pointsOf(line)} />
            )}
            {w.scanning && !scanner.error && !scanner.sample && <div className="scan-shine" />}
            {step === 'find' && !line && !visibleHazards && <FramingGuide />}
          </div>
          <div className="stage-info">
            <Badge tone={step === 'lost' ? 'red' : 'blue'}>
              <span
                className={cx(
                  'status-dot',
                  feed.isCamera && !frozen && step !== 'lost' && 'active',
                )}
              />
              {primaryText}
            </Badge>
            {w.mic.status === 'live' && <Badge icon={AudioLines}>소리 분석 중</Badge>}
            {step === 'orient' && (
              <Badge icon={ScanLine}>{anchor?.method === 'yolo' ? 'YOLO 인식' : '직접 지정'}</Badge>
            )}
          </div>
        </div>
        <section className={cx('dock', expanded && 'expanded')} aria-label="촬영 안내">
          <button
            className="dock-grip"
            type="button"
            aria-expanded={expanded}
            aria-label="인식 정보 펼치기"
            onPointerDown={(e) => {
              dragged.current = false
              dragY.current = e.clientY
              e.currentTarget.setPointerCapture(e.pointerId)
            }}
            onPointerUp={toggleDrag}
            onPointerCancel={() => {
              dragY.current = undefined
            }}
            onClick={(e) => {
              if (e.detail === 0 || !dragged.current) expand(!expanded)
            }}
          >
            <span className="grip" />
          </button>
          <div className="dock-scroll">
            <div className="dock-body enter" key={stageKey}>
              <Controls work={w} sheet={show} newPhoto={onPhotos} />
            </div>
            {w.noVoice && <p className="note">이 기기에 한국어 음성이 없어 화면으로만 안내해요.</p>}
            <button
              type="button"
              className="dock-info"
              aria-expanded={expanded}
              onClick={() => expand(!expanded)}
            >
              <Info size={16} /> 인식 정보{' '}
              {expanded ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
            </button>
            {expanded && (
              <div className="dock-details fade">
                <h3>기기 내 분석 · YOLO11n</h3>
                <p>
                  종이 상자, 스프레이 캔 형태와 직선 맞대기 이음을 찾아요. 가려진 물건을 놓치거나
                  배경을 잘못 인식할 수 있어요.
                </p>
                <p>
                  실제 거리나 인화성은 판정할 수 없어요. 아크 점화 전에 카메라를 닫고 보호구를
                  확인해 주세요.
                </p>
              </div>
            )}
          </div>
        </section>
      </main>
      {!ready && <Access work={w} onPhotos={onPhotos} />}
      {detail && (
        <CameraSheet
          w={w}
          detail={detail}
          item={chosen}
          cancel={() => setDetail(undefined)}
          close={onClose}
          choose={onPhotos}
        />
      )}
    </div>
  )
}
