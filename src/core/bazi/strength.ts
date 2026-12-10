import {
  CONTROLS,
  ELEMENTS,
  GENERATES,
  HIDDEN_STEMS,
  STEM_ELEMENT,
  controllerOf,
  generatorOf,
  type Branch,
  type Element,
  type Stem,
} from './constants';

export interface Pillar {
  stem: Stem;
  branch: Branch;
}

/** 月令（月柱地支）加权倍率。 */
export const MONTH_BRANCH_MULTIPLIER = 2;

export type StrengthVerdict = '身强' | '身弱' | '中和';

export interface ElementScores {
  scores: Record<Element, number>;
  total: number;
}

/**
 * 五行旺衰计分（文档化的启发式，不宣称权威）：
 * - 每个天干计 1 分。
 * - 每个地支按藏干权重分摊 1 分。
 * - 月令（月柱地支）额外再乘月令倍率（得令）。
 */
export function scoreElements(
  pillars: readonly [Pillar, Pillar, Pillar, Pillar],
): ElementScores {
  const scores: Record<Element, number> = {
    木: 0,
    火: 0,
    土: 0,
    金: 0,
    水: 0,
  };

  for (const pillar of pillars) {
    scores[STEM_ELEMENT[pillar.stem]] += 1;

    for (const hidden of HIDDEN_STEMS[pillar.branch]) {
      scores[STEM_ELEMENT[hidden.stem]] += hidden.weight;
    }
  }

  // 月令地支再追加一次藏干权重。
  const monthBranch = pillars[1].branch;
  for (const hidden of HIDDEN_STEMS[monthBranch]) {
    scores[STEM_ELEMENT[hidden.stem]] +=
      hidden.weight * (MONTH_BRANCH_MULTIPLIER - 1);
  }

  const total = ELEMENTS.reduce((sum, element) => sum + scores[element], 0);
  return { scores, total };
}

export interface StrengthResult {
  selfScore: number;
  otherScore: number;
  ratio: number;
  total: number;
  verdict: StrengthVerdict;
  selfElements: readonly Element[];
}

/**
 * 身强/身弱：同类（比劫 + 印星）得分占比。
 * ≥ 0.5 身强；≤ 0.42 身弱；其余中和。
 */
export function judgeStrength(
  scores: ElementScores,
  dayMasterElement: Element,
): StrengthResult {
  const resource = generatorOf(dayMasterElement);
  const selfElements: readonly Element[] = [dayMasterElement, resource];
  const selfScore = selfElements.reduce(
    (sum, element) => sum + scores.scores[element],
    0,
  );
  const otherScore = scores.total - selfScore;
  const ratio = scores.total > 0 ? selfScore / scores.total : 0;

  let verdict: StrengthVerdict;
  if (ratio >= 0.5) {
    verdict = '身强';
  } else if (ratio <= 0.42) {
    verdict = '身弱';
  } else {
    verdict = '中和';
  }

  return {
    selfScore,
    otherScore,
    ratio,
    total: scores.total,
    verdict,
    selfElements,
  };
}

/**
 * 喜用神 / 忌神（文档化的启发式）：
 * - 身强：喜克泄耗（官杀、食伤、财），忌印比。
 * - 身弱：喜生扶（印、比劫），忌官杀、食伤、财。
 * - 中和：取平衡，补最弱、抑最旺。
 */
export function favorableElements(
  scores: ElementScores,
  dayMasterElement: Element,
  verdict: StrengthVerdict,
): { favorable: readonly Element[]; unfavorable: readonly Element[] } {
  const generator = generatorOf(dayMasterElement);
  const controller = controllerOf(dayMasterElement);
  const generated = GENERATES[dayMasterElement];
  const controlled = CONTROLS[dayMasterElement];

  if (verdict === '身强') {
    return {
      favorable: [controller, generated, controlled],
      unfavorable: [dayMasterElement, generator],
    };
  }

  if (verdict === '身弱') {
    return {
      favorable: [dayMasterElement, generator],
      unfavorable: [controller, generated, controlled],
    };
  }

  const order = [...ELEMENTS].sort(
    (a, b) => scores.scores[a] - scores.scores[b],
  );
  return {
    favorable: [order[0] ?? '木'],
    unfavorable: [order[order.length - 1] ?? '金'],
  };
}
