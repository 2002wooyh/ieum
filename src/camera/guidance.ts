import type { Detection, Hazard, Segment } from '../core/types'
import { asReference, difference } from '../vision/geometry'

export type Step = 'inspect' | 'find' | 'edit' | 'orient' | 'listen' | 'trace' | 'lost' | 'still'
export const titles: Record<Step, string> = {
  inspect: '주변 살피기',
  find: '용접선 찾기',
  edit: '용접선 지정',
  orient: '진행 방향',
  listen: '소리 안내',
  trace: '용접선 가이드',
  lost: '용접선 가이드',
  still: '용접선 확인',
}

export const cautionText = {
  can: {
    tag: '작업 보류',
    name: '용기',
    headline: '내용물을 확인해야 해요',
    text: '직접 옮기거나 열지 마세요. 작업을 보류하고 현장 담당자에게 위치를 알려 주세요.',
    reason:
      '스프레이 캔과 비슷한 외형을 찾았어요. 가열되면 압력이 높아질 수 있어요. 사진만으로는 용기의 내용물과 압력을 알 수 없어요.',
  },
  box: {
    tag: '확인 필요',
    name: '종이 상자',
    headline: '종이 상자가 보여요',
    text: '빈 상자는 불티가 닿지 않는 곳으로 옮겨 주세요. 내용물을 모르면 직접 옮기지 말고 담당자에게 알려 주세요.',
    reason:
      '종이와 포장재에 불티가 닿으면 불이 붙을 수 있어요. 작업대 아래와 틈 너머에도 가연물이 없는지 살펴보세요.',
  },
}

export function warning(items: Hazard[]) {
  return items.find((i) => i.type === 'can') ?? items[0]
}

export function placement(item: Hazard) {
  const mid = item.rect.x + item.rect.w / 2
  return mid > 0.63 ? '오른쪽에' : mid < 0.37 ? '왼쪽에' : '가운데에'
}

export function explainIssue(issue: Detection['issue']) {
  switch (issue) {
    case 'dark':
      return '화면이 너무 어두워요. 밝은 곳에서 다시 확인해 주세요.'
    case 'glare':
      return '반사광이 강해요. 아크를 직접 촬영하지 말고 빛의 방향을 확인해 주세요.'
    case 'ambiguous':
      return '선이 여러 개 보여요. 한 이음부의 양 끝만 화면에 담아 주세요.'
    default:
      return '두 판이 만나는 틈의 양 끝이 보이도록 화면에 담아 주세요.'
  }
}

export function track(
  reference: Segment,
  observation: Detection | undefined,
  stale: boolean,
): Segment | null {
  if (!observation?.seam || stale || observation.issue || observation.hazards.length) return null
  if (difference(observation.seam, reference) > 0.058) return null
  return asReference(observation.seam, reference)
}
