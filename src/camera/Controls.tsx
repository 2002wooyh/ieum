import {
  AlertTriangle,
  ArrowDownUp,
  ArrowRight,
  AudioLines,
  Camera,
  Check,
  CheckCircle2,
  CirclePause,
  Crosshair,
  Eye,
  FileCheck2,
  Image as ImageIcon,
  Info,
  ListChecks,
  MapPin,
  Mic,
  MicOff,
  Pencil,
  RefreshCw,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  Square,
  Undo2,
} from 'lucide-react'
import { type ReactNode } from 'react'
import { Badge, Button, Skeleton } from '../ui/common'
import { LiveLevel } from '../ui/Audio'
import { directionName } from '../vision/geometry'
import { cautionText, explainIssue, placement } from './guidance'
import type { Work } from './useWork'

export type Detail = 'caution' | 'checklist' | 'help' | 'discard' | 'correction'
type Props = { work: Work; sheet: (value: Detail) => void; newPhoto: () => void }

function Message({
  children,
  title,
  description,
}: {
  children: ReactNode
  title: string
  description: string
}) {
  return (
    <div className="dock-message">
      {children}
      <h2>{title}</h2>
      <p>{description}</p>
    </div>
  )
}

function HazardActions({ work: w, sheet, newPhoto }: Props) {
  const item = w.target!
  const kind = item.type
  const label = cautionText[kind]
  const can = kind === 'can'
  const title = can ? `${placement(item)} 용기가 보여요` : `${placement(item)} 종이 상자가 보여요`
  return (
    <>
      <Message title={title} description={label.text}>
        <button className="reason" onClick={() => sheet('caution')}>
          <Badge icon={AlertTriangle} tone={can ? 'red' : 'warn'}>
            {label.tag}
          </Badge>
          <span>
            이유 보기 <Info size={15} />
          </span>
        </button>
      </Message>
      <div className="dock-buttons">
        {can ? (
          <Button tone="danger" icon={CirclePause} onClick={() => w.finish(true)}>
            작업 보류 기록
          </Button>
        ) : (
          <Button
            icon={w.feed.isCamera ? RefreshCw : ImageIcon}
            onClick={w.feed.isCamera ? w.scan : newPhoto}
          >
            {w.feed.isCamera ? '다시 살펴보기' : '다른 사진 살펴보기'}
          </Button>
        )}
        <div className="button-row">
          {can ? (
            <Button tone="plain" onClick={w.feed.isCamera ? w.scan : newPhoto}>
              {w.feed.isCamera ? '다시 살펴보기' : '사진 바꾸기'}
            </Button>
          ) : (
            <Button tone="plain" onClick={() => w.finish(true)}>
              기록 남기기
            </Button>
          )}
          <Button tone="plain" onClick={() => sheet('correction')}>
            잘못 찾았어요
          </Button>
        </div>
      </div>
    </>
  )
}

export function Controls(props: Props) {
  const { work: w, sheet, newPhoto } = props
  const { step, scanner, anchor, feed, mic, issue } = w
  if (step === 'trace')
    return (
      <>
        <Message
          title={w.current ? '용접선 위치를 따라가고 있어요' : '시작점과 끝점을 맞추고 있어요'}
          description="아크를 켜기 전에 안내를 종료하고 기기를 안전한 곳에 두세요."
        >
          <Badge icon={ScanLine}>{w.current ? '위치 확인 중' : '다시 맞추는 중'}</Badge>
        </Message>
        {mic.status === 'live' && <LiveLevel mic={mic} compact />}
        {mic.status === 'opening' && <p className="note">마이크 권한을 확인하고 있어요.</p>}
        {mic.status === 'error' && (
          <p className="note warn">소리 분석을 켜지 못했어요. 용접선만 표시해요.</p>
        )}
        {mic.status === 'ended' && <p className="note">마이크 입력이 종료됐어요.</p>}
        <Button tone="soft" icon={Square} onClick={() => w.finish()}>
          안내 마치기
        </Button>
      </>
    )
  if (step === 'lost')
    return (
      <>
        <Message
          title="안내선을 숨겼어요"
          description={
            w.target
              ? cautionText[w.target.type].text
              : w.issue === 'glare' || w.issue === 'dark'
                ? explainIssue(w.issue)
                : '이음부가 가려졌거나 위치가 달라졌어요. 카메라와 시편을 고정한 뒤 다시 맞춰 주세요.'
          }
        >
          <Badge tone="red" icon={Eye}>
            추적 중단
          </Badge>
        </Message>
        <div className="dock-buttons">
          <Button icon={RotateCcw} onClick={w.scan}>
            주변 다시 살피기
          </Button>
          <Button tone="plain" onClick={() => w.finish(!!w.target)}>
            기록하고 마치기
          </Button>
        </div>
      </>
    )
  if (step === 'edit') {
    const count = w.points.length
    const heading =
      count === 0
        ? '시작점을 짚어 주세요'
        : count === 1
          ? '끝점을 짚어 주세요'
          : w.validManual
            ? '두 점을 움직여 맞춰 주세요'
            : '두 점을 조금 더 벌려 주세요'
    return (
      <>
        <Message title={heading} description="정지 사진 위에서 실제 틈의 양 끝을 선택해 주세요.">
          <Badge icon={Crosshair}>직접 지정 · {count}/2</Badge>
        </Message>
        <div className="dock-buttons">
          <Button icon={Check} disabled={!w.validManual} onClick={w.applyPoints}>
            이 선으로 맞추기
          </Button>
          <Button
            tone="plain"
            disabled={!count}
            icon={Undo2}
            onClick={() => w.setPoints(w.points.slice(0, -1))}
          >
            한 점 취소
          </Button>
        </div>
      </>
    )
  }
  if (step === 'orient' && anchor) {
    const [start] = directionName(anchor.line)
    return (
      <>
        <Message
          title={start + '이 시작점이에요'}
          description="파란 선이 실제 틈과 겹치는지, 진행 방향은 작업 지시서와 맞는지 확인해 주세요."
        >
          <Badge icon={ArrowDownUp}>방향 확인</Badge>
        </Message>
        <div className="dock-buttons">
          <Button onClick={w.confirm}>이 방향으로 설정하기</Button>
          <div className="button-row">
            <Button icon={ArrowDownUp} tone="plain" onClick={w.swap}>
              방향 바꾸기
            </Button>
            <Button icon={Pencil} tone="plain" onClick={w.adjust}>
              선 조정
            </Button>
          </div>
        </div>
      </>
    )
  }
  if (step === 'listen')
    return (
      <>
        <Message
          title="소리도 함께 살펴볼까요?"
          description="마이크를 켜면 소리가 달라지는 시점을 표시해요. 원음은 저장하지 않아요."
        >
          <Badge icon={AudioLines}>마이크 선택</Badge>
        </Message>
        <p className="camera-fineprint">카메라 안내는 아크를 켜기 전까지만 사용해 주세요.</p>
        <div className="dock-buttons">
          <Button icon={Mic} onClick={() => w.trace(true)}>
            마이크와 함께 안내
          </Button>
          <Button tone="plain" icon={MicOff} onClick={() => w.trace(false)}>
            용접선만 안내
          </Button>
        </div>
      </>
    )
  if (step === 'still' && anchor) {
    const [a, b] = directionName(anchor.line)
    return (
      <>
        <Message
          title={a + '에서 ' + b + '으로'}
          description="선택한 사진에 맞춘 방향이에요. 실제 작업 전에는 주변과 진행 방향을 다시 확인하세요."
        >
          <Badge icon={CheckCircle2} tone="teal">
            방향을 설정했어요
          </Badge>
        </Message>
        <div className="dock-buttons">
          <Button icon={FileCheck2} onClick={() => w.finish()}>
            기록에 남기기
          </Button>
          <Button tone="plain" onClick={feed.isCamera ? w.scan : newPhoto}>
            {feed.isCamera ? '다시 촬영하기' : '다른 사진 살펴보기'}
          </Button>
        </div>
      </>
    )
  }
  if (scanner.error || w.stale) {
    return (
      <>
        <Message
          title={w.stale ? '영상 확인이 늦어지고 있어요' : '자동 인식을 열지 못했어요'}
          description="작업대 주변은 직접 살펴봐 주세요. 정지 사진에서 용접선의 양 끝을 지정할 수 있어요."
        >
          <Badge tone="warn" icon={Eye}>
            표시 중단
          </Badge>
        </Message>
        <div className="dock-buttons">
          <Button icon={RotateCcw} onClick={scanner.refresh}>
            다시 시도
          </Button>
          <Button tone="plain" icon={Pencil} onClick={() => w.select(true)}>
            두 점 직접 지정
          </Button>
        </div>
      </>
    )
  }
  if (!scanner.sample)
    return (
      <div className="scan-pending">
        <Badge icon={ScanLine}>
          {scanner.ready ? '화면을 살펴보고 있어요' : '영상 분석을 준비하고 있어요'}
        </Badge>
        <Skeleton compact count={3} />
        <div className="skeleton" />
      </div>
    )
  if (w.target) return <HazardActions {...props} />
  if (issue === 'dark' || issue === 'glare')
    return (
      <>
        <Message title="화면을 확인하기 어려워요" description={explainIssue(issue)}>
          <Badge tone="warn" icon={AlertTriangle}>
            인식 보류
          </Badge>
        </Message>
        <div className="dock-buttons">
          <Button
            icon={feed.isCamera ? Camera : ImageIcon}
            onClick={feed.isCamera ? w.scan : newPhoto}
          >
            {feed.isCamera ? '다시 살펴보기' : '다른 사진 살펴보기'}
          </Button>
          <Button tone="plain" onClick={() => w.select(true)}>
            두 점 직접 지정
          </Button>
        </div>
      </>
    )
  if (step === 'inspect') {
    return (
      <>
        <Message
          title="주변을 직접 확인해 주세요"
          description="현재 화면에 표시된 물건이 없어요. 작업대 아래와 화면 밖의 가연물, 용기도 살펴보세요."
        >
          <button className="reason" onClick={() => sheet('checklist')}>
            <Badge icon={ShieldCheck}>주변 확인</Badge>
            <span>
              점검표 <ListChecks size={16} />
            </span>
          </button>
        </Message>
        <div className="dock-buttons">
          <Button icon={ScanLine} onClick={w.find}>
            용접선 찾기
          </Button>
          <div className="button-row">
            <Button tone="plain" onClick={feed.isCamera ? w.scan : newPhoto}>
              {feed.isCamera ? '다시 살펴보기' : '사진 바꾸기'}
            </Button>
            <Button tone="plain" onClick={() => w.finish()}>
              기록 남기기
            </Button>
          </div>
        </div>
      </>
    )
  }
  return (
    <>
      <Message
        title={
          w.canUse
            ? '두 판 사이의 틈을 찾았어요'
            : scanner.sample.result.seam
              ? '시편을 잠시 고정해 주세요'
              : '이음부를 가까이 보여 주세요'
        }
        description={
          w.canUse ? '파란 선이 실제 용접선과 양 끝까지 맞는지 확인해 주세요.' : explainIssue(issue)
        }
      >
        <Badge icon={w.canUse ? MapPin : ScanLine} tone={w.canUse ? 'blue' : 'ink'}>
          {w.canUse ? '직선 맞대기 이음' : '용접선 찾는 중'}
        </Badge>
      </Message>
      <div className="dock-buttons">
        {w.canUse ? (
          <Button icon={ArrowRight} onClick={() => w.select(false)}>
            이 선 선택하기
          </Button>
        ) : (
          <Button icon={Pencil} onClick={() => w.select(true)}>
            두 점 직접 지정
          </Button>
        )}
        <div className="button-row">
          <Button tone="plain" onClick={feed.isCamera ? scanner.refresh : newPhoto}>
            {feed.isCamera ? '다시 찾기' : '사진 바꾸기'}
          </Button>
          {w.canUse ? (
            <Button tone="plain" onClick={() => w.select(true)}>
              직접 지정
            </Button>
          ) : (
            <Button tone="plain" onClick={() => sheet('help')}>
              촬영 방법
            </Button>
          )}
        </div>
      </div>
    </>
  )
}
