import type { SoundReport } from './types'
import { peakIndex, median } from '../sound/spectrum'

export const categories = ['작업 준비', '용접선', '용접음', '기록과 설정'] as const
export type Category = (typeof categories)[number]
export type GuideAction =
  | 'camera'
  | 'listen'
  | 'records'
  | 'audio'
  | 'checklist'
  | 'photos'
  | 'settings'
export interface Topic {
  id: string
  title: string
  group: Category
  keys: string[]
  text: string[]
  action?: GuideAction
  related: string[]
}

export const topics: Topic[] = [
  {
    id: 'sound',
    title: '소리가 달라지면 결함인가요?',
    group: '용접음',
    keys: [
      '소리',
      '소음',
      '결함',
      '불량',
      '용접음',
      '소리변화',
      '이상음',
      '기공',
      '소리가달라',
      '소리가바뀌',
    ],
    text: [
      '소리만으로 결함을 알 수는 없어요. 토치와 모재 사이의 거리, 주변 소음이 바뀌어도 다르게 들릴 수 있어요.',
      '표시된 시각을 작업 기록과 대조해 보세요. 그때 만든 비드의 모양과 검사 결과를 함께 확인해 주세요.',
    ],
    action: 'listen',
    related: ['bands', 'fft'],
  },
  {
    id: 'line',
    title: '파란 선은 어떻게 맞추나요?',
    group: '용접선',
    keys: [
      '파란선',
      '용접선',
      '가이드라인',
      '이음부',
      '맞추',
      '맞춰',
      '정렬',
      '가이드선',
      '파란색',
      '선맞추기',
    ],
    text: [
      '두 판이 만나는 틈의 양 끝을 화면에 담고 시편과 카메라를 고정해 주세요. 파란 선이 실제 틈과 끝까지 겹치는지 확인하세요.',
      '선이 다르면 다시 찾거나 사진 위에서 양 끝을 직접 지정할 수 있어요. 진행 방향은 작업 지시서에 맞춰 정해 주세요.',
    ],
    action: 'camera',
    related: ['lost', 'direction'],
  },
  {
    id: 'clear',
    title: '용접 전에 무엇을 치워야 하나요?',
    group: '작업 준비',
    keys: [
      '위험',
      '주변',
      '치워',
      '정리',
      '용접전',
      '준비물',
      '화재',
      '가연물',
      '인화성',
      '종이',
      '상자',
      '체크리스트',
      '불꽃',
      '안전',
    ],
    text: [
      '종이 상자, 천, 포장재처럼 불티가 옮겨붙을 수 있는 물건을 살펴보세요. 안전하게 옮길 수 있는 가연물은 불티가 닿지 않는 곳으로 치워 주세요.',
      '작업대 아래와 틈 너머도 직접 확인하세요. 내용물을 모르는 용기가 있거나 정리가 어려우면 작업을 보류하고 현장 담당자에게 알려 주세요.',
    ],
    action: 'checklist',
    related: ['can', 'protect'],
  },
  {
    id: 'can',
    title: '내용물을 모르는 용기는 어떻게 하나요?',
    group: '작업 준비',
    keys: ['캔', '용기', '스프레이', '알수없는', '모르는', '에어로졸', '가스통', '내용물'],
    text: [
      '작업을 보류하고 용기를 직접 옮기거나 열지 마세요. 용기의 위치를 현장 담당자에게 알리고 물질과 보관 방법을 확인해야 해요.',
      '카메라가 보여 주는 것은 용기의 외형이에요. 사진만으로는 내부의 압력이나 인화성을 판단할 수 없어요.',
    ],
    action: 'checklist',
    related: ['clear', 'vision'],
  },
  {
    id: 'protect',
    title: '시작 전에 어떤 보호구가 필요한가요?',
    group: '작업 준비',
    keys: ['보호구', '차광', '용접면', '장갑', '보호복', '환기', '흄'],
    text: [
      '작업 기준에 맞는 차광 용접면과 보안경, 용접 장갑, 보호복, 안전화를 확인해 주세요. 환기와 국소배기, 작업 조건에 맞는 호흡·청력 보호도 점검해야 해요.',
      '화면은 눈과 얼굴을 보호해 주지 않아요. 차광 조건이 확인되지 않은 카메라로 아크를 직접 촬영하지 마세요.',
    ],
    action: 'checklist',
    related: ['arc', 'clear'],
  },
  {
    id: 'arc',
    title: '용접 중에도 카메라를 켜도 되나요?',
    group: '작업 준비',
    keys: ['아크', '실시간', '용접중', '촬영', '불빛', '차광필터'],
    text: [
      '이음의 카메라 안내는 아크를 켜기 전까지 사용해 주세요. 일반 카메라는 강한 빛에 노출되면 손상되거나 선을 놓칠 수 있어요.',
      '아크를 켜기 전에는 카메라를 닫고 기기를 보호된 곳에 두세요. 소리만 살펴보려면 가이드에서 마이크 분석을 따로 열 수 있어요.',
    ],
    action: 'audio',
    related: ['protect', 'mic'],
  },
  {
    id: 'vision',
    title: '카메라는 어떤 물건을 찾나요?',
    group: '작업 준비',
    keys: ['yolo', '욜로', '모델', '인식', '물건', '감지', '검출', '찾나요'],
    text: [
      'YOLO가 종이 상자와 스프레이 캔처럼 보이는 물건을 찾고, 두 판이 만나는 직선 이음의 위치를 추정해요.',
      '작업대 이미지와 합성 자료로 학습해 실제 환경에서는 놓치거나 잘못 표시할 수 있어요. 표시가 없어도 화면 밖과 가려진 곳을 직접 확인해 주세요.',
    ],
    action: 'photos',
    related: ['clear', 'can'],
  },
  {
    id: 'lost',
    title: '용접선이 보이지 않으면 어떻게 하나요?',
    group: '용접선',
    keys: [
      '안보',
      '사라',
      '안잡',
      '가림',
      '반사',
      '못찾',
      '없어',
      '잃어',
      '안나와',
      '왜안',
      '다시찾',
      '인식안',
    ],
    text: [
      '작업을 멈춘 상태에서 이음부를 가리는 물건과 강한 반사를 확인해 주세요. 틈이 한 줄만 보이고 양 끝이 화면 안에 오도록 촬영 위치를 정해 주세요.',
      '카메라나 시편이 움직이면 기존 선은 사라져요. 다시 찾아도 선이 맞지 않으면 정지 사진에서 시작점과 끝점을 짚어 주세요.',
    ],
    action: 'photos',
    related: ['line', 'joint'],
  },
  {
    id: 'direction',
    title: '화살표 방향을 바꿀 수 있나요?',
    group: '용접선',
    keys: ['시작점', '끝점', '진행방향', '방향', '뒤집', '반대로', '화살표'],
    text: [
      '용접선을 찾은 뒤 ‘방향 바꾸기’를 누르면 시작점과 끝점이 바뀌어요. 화살표는 시작점에서 끝점을 향해요.',
      '화면 위의 방향을 작업 지시서와 대조한 뒤 선택하세요. 카메라 한 대로 실제 이동 거리나 토치 각도를 측정하지는 않아요.',
    ],
    action: 'camera',
    related: ['line', 'joint'],
  },
  {
    id: 'joint',
    title: '어떤 이음에 쓸 수 있나요?',
    group: '용접선',
    keys: ['맞대기', '직선', '판재', '곡선', '필릿', '겹치기', '이음종류', '이음형태', '지원범위'],
    text: [
      '두 판의 모서리가 같은 평면에서 만나고, 사이에 곧은 틈 한 줄이 보이는 맞대기 이음에 맞춰져 있어요.',
      '곡선, 여러 줄이 겹친 경우, 필릿 이음에는 선이 잘못 표시될 수 있어요. 기울어진 화면의 길이를 실제 치수로 읽지 마세요.',
    ],
    action: 'photos',
    related: ['line', 'direction'],
  },
  {
    id: 'bands',
    title: '2~5kHz 비중은 무엇인가요?',
    group: '용접음',
    keys: [
      '비중',
      '주파수',
      '에너지',
      'khz',
      '킬로헤르츠',
      '2~5',
      '주황',
      '비율',
      '대역',
      '최고',
      '피크',
      '막대',
    ],
    text: [
      '0.5초 동안 측정한 전체 소리 에너지 중 2~5kHz에 해당하는 비율이에요. 그래프에서 막대를 누르면 그 구간의 수치와 다른 대역을 볼 수 있어요.',
      '비율이 높다고 결함이 크다는 뜻은 아니에요. 같은 조건에서 측정한 구간의 차이를 비교해 보세요.',
    ],
    action: 'listen',
    related: ['sound', 'fft'],
  },
  {
    id: 'fft',
    title: '푸리에 변환으로 무엇을 알 수 있나요?',
    group: '용접음',
    keys: ['fft', '푸리에', 'stft', '스펙트럼', '변환', '분석원리', '계산'],
    text: [
      '푸리에 변환은 여러 소리가 섞인 신호를 주파수별로 나눠 줘요. 짧은 구간마다 반복하면 어떤 대역의 소리가 언제 강해졌는지 살펴볼 수 있어요.',
      '이음은 2,048개 표본에 한 창(Hann window)을 적용하고 1,024개씩 이동하면서 FFT를 계산해요. 구간별 결과는 0.5초 단위로 합쳐 표시해요.',
    ],
    action: 'listen',
    related: ['bands', 'mic'],
  },
  {
    id: 'mic',
    title: '마이크를 꼭 켜야 하나요?',
    group: '용접음',
    keys: ['마이크', '녹음', '잡음', '오디오', '음성', '알림', '소리분석', '마이크권한'],
    text: [
      '마이크 없이 카메라만 쓸 수 있어요. 소리 분석을 켜면 처음 몇 초의 소리를 기준으로 삼고 최근 구간과 달라진 시점을 표시해요.',
      '다른 기계 소리에도 표시가 생길 수 있어요. 너무 작은 소리와 포화된 입력은 비교에서 제외해요. 원음은 기록에 남지 않아요.',
    ],
    action: 'audio',
    related: ['sound', 'privacy'],
  },
  {
    id: 'privacy',
    title: '사진과 소리는 어디에 저장되나요?',
    group: '기록과 설정',
    keys: [
      '보안',
      '개인정보',
      '저장',
      '기록',
      '삭제',
      '개인',
      '기기',
      '서버',
      '전송',
      'gpt',
      '채팅',
    ],
    text: [
      '기록을 저장하면 선택한 사진과 분석 수치, 메모만 현재 브라우저에 남아요. 동영상과 원음, 질문은 외부로 보내지 않아요. 답변은 기기에 담긴 가이드에서 찾아요.',
      '기록 상세 화면에서 삭제할 수 있어요. 브라우저 데이터를 지우거나 파일 위치를 바꾸면 기존 기록이 보이지 않을 수 있어요.',
    ],
    action: 'records',
    related: ['access', 'mic'],
  },
  {
    id: 'access',
    title: '카메라가 열리지 않아요',
    group: '기록과 설정',
    keys: ['안열', '카메라', '권한', '사진', '실행', '접근', '휴대폰', '노트북', '실패', '막혀'],
    text: [
      '휴대폰에서는 후면, 노트북에서는 전면 카메라를 사용해요. 기기와 브라우저 설정에서 카메라 권한을 확인하고 다른 촬영 앱을 닫아 주세요.',
      '파일 미리보기에서는 카메라가 열리지 않을 수 있어요. 기본 브라우저로 열거나 홈 위쪽의 사진 버튼에서 작업대 사진을 고르세요.',
    ],
    action: 'photos',
    related: ['privacy', 'vision'],
  },
]

export const recommended = topics.slice(0, 3)
export const topicById = (id: string) => topics.find((item) => item.id === id)!
const normalize = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFC')
    .replace(/[^\p{L}\d]/gu, '')
export function findTopics(text: string) {
  const q = normalize(text)
  if (!q) return []
  return topics
    .map((topic) => {
      const normalized = normalize(topic.title)
      const titleScore = normalized === q ? 100 : normalized.includes(q) ? q.length + 1 : 0
      const points = topic.keys.map(normalize).filter((k) => q.includes(k))
      const score =
        Math.max(titleScore, ...points.map((k) => k.length + (k === q ? 6 : 0))) +
        points.length * 0.45
      return { topic, score }
    })
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score)
}

export type Reply = { kind: 'answer'; topic: Topic } | { kind: 'choices'; items: Topic[] }
export function answer(text: string): Reply {
  const hits = findTopics(text)
  const [first, second] = hits
  if (!first) return { kind: 'choices', items: recommended }
  if ((second && first.score - second.score < 0.8) || first.score < 2)
    return { kind: 'choices', items: hits.slice(0, 4).map((h) => h.topic) }
  return { kind: 'answer', topic: first.topic }
}

export function describeSound(report: SoundReport, index: number) {
  const idx = index >= 0 ? index : peakIndex(report.series)
  const item = report.series[idx]
  if (!item?.valid) return '이 구간은 소리의 크기나 입력 상태 때문에 비교하기 어려워요.'
  const medianValue = median(report.series.filter((b) => b.valid).map((b) => b.ratio))
  return `${item.time.toFixed(1)}~${Math.min(item.time + 0.5, report.seconds).toFixed(1)}초 구간의 2~5kHz 비중은 ${item.ratio.toFixed(1)}%예요. 이 기록의 중앙값은 ${medianValue.toFixed(1)}%예요.`
}
