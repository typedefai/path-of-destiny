export const STEMS = [
  '甲',
  '乙',
  '丙',
  '丁',
  '戊',
  '己',
  '庚',
  '辛',
  '壬',
  '癸',
] as const;

export const BRANCHES = [
  '子',
  '丑',
  '寅',
  '卯',
  '辰',
  '巳',
  '午',
  '未',
  '申',
  '酉',
  '戌',
  '亥',
] as const;

export const ELEMENTS = ['木', '火', '土', '金', '水'] as const;

export type Stem = (typeof STEMS)[number];
export type Branch = (typeof BRANCHES)[number];
export type Element = (typeof ELEMENTS)[number];

export const STEM_ELEMENT: Record<Stem, Element> = {
  甲: '木',
  乙: '木',
  丙: '火',
  丁: '火',
  戊: '土',
  己: '土',
  庚: '金',
  辛: '金',
  壬: '水',
  癸: '水',
};

export const BRANCH_ELEMENT: Record<Branch, Element> = {
  子: '水',
  丑: '土',
  寅: '木',
  卯: '木',
  辰: '土',
  巳: '火',
  午: '火',
  未: '土',
  申: '金',
  酉: '金',
  戌: '土',
  亥: '水',
};

/** 地支藏干与权重（子平常用取法，和为 1）。 */
export const HIDDEN_STEMS: Record<
  Branch,
  readonly { stem: Stem; weight: number }[]
> = {
  子: [{ stem: '癸', weight: 1 }],
  丑: [
    { stem: '己', weight: 0.6 },
    { stem: '癸', weight: 0.3 },
    { stem: '辛', weight: 0.1 },
  ],
  寅: [
    { stem: '甲', weight: 0.6 },
    { stem: '丙', weight: 0.3 },
    { stem: '戊', weight: 0.1 },
  ],
  卯: [{ stem: '乙', weight: 1 }],
  辰: [
    { stem: '戊', weight: 0.6 },
    { stem: '乙', weight: 0.3 },
    { stem: '癸', weight: 0.1 },
  ],
  巳: [
    { stem: '丙', weight: 0.6 },
    { stem: '戊', weight: 0.3 },
    { stem: '庚', weight: 0.1 },
  ],
  午: [
    { stem: '丁', weight: 0.7 },
    { stem: '己', weight: 0.3 },
  ],
  未: [
    { stem: '己', weight: 0.6 },
    { stem: '丁', weight: 0.3 },
    { stem: '乙', weight: 0.1 },
  ],
  申: [
    { stem: '庚', weight: 0.6 },
    { stem: '壬', weight: 0.3 },
    { stem: '戊', weight: 0.1 },
  ],
  酉: [{ stem: '辛', weight: 1 }],
  戌: [
    { stem: '戊', weight: 0.6 },
    { stem: '辛', weight: 0.3 },
    { stem: '丁', weight: 0.1 },
  ],
  亥: [
    { stem: '壬', weight: 0.7 },
    { stem: '甲', weight: 0.3 },
  ],
};

/** 相生：木生火、火生土、土生金、金生水、水生木。 */
export const GENERATES: Record<Element, Element> = {
  木: '火',
  火: '土',
  土: '金',
  金: '水',
  水: '木',
};

/** 相克：木克土、土克水、水克火、火克金、金克木。 */
export const CONTROLS: Record<Element, Element> = {
  木: '土',
  土: '水',
  水: '火',
  火: '金',
  金: '木',
};

export type TenGod =
  | '比肩'
  | '劫财'
  | '食神'
  | '伤官'
  | '偏财'
  | '正财'
  | '七杀'
  | '正官'
  | '偏印'
  | '正印';

/**
 * 十神：以日主为“我”，比较另一天干与我的生克关系。
 * 阳干（甲丙戊庚壬）为阳，阴干（乙丁己辛癸）为阴，同阴阳为“偏”。
 */
export function tenGodOf(dayMaster: Stem, other: Stem): TenGod {
  const meIndex = STEMS.indexOf(dayMaster);
  const otherIndex = STEMS.indexOf(other);
  const meElement = STEM_ELEMENT[dayMaster];
  const otherElement = STEM_ELEMENT[other];
  const samePolarity = meIndex % 2 === otherIndex % 2;

  if (otherElement === meElement) {
    return samePolarity ? '比肩' : '劫财';
  }
  if (GENERATES[meElement] === otherElement) {
    return samePolarity ? '食神' : '伤官';
  }
  if (CONTROLS[meElement] === otherElement) {
    return samePolarity ? '偏财' : '正财';
  }
  if (CONTROLS[otherElement] === meElement) {
    return samePolarity ? '七杀' : '正官';
  }
  // otherElement generates meElement
  return samePolarity ? '偏印' : '正印';
}

/** 生我之五行（印星）。 */
export function generatorOf(element: Element): Element {
  for (const candidate of ELEMENTS) {
    if (GENERATES[candidate] === element) {
      return candidate;
    }
  }
  // Unreachable with the closed cycle above.
  return element;
}

/** 克我之五行（官杀）。 */
export function controllerOf(element: Element): Element {
  for (const candidate of ELEMENTS) {
    if (CONTROLS[candidate] === element) {
      return candidate;
    }
  }
  return element;
}

export function elementIndexOf(element: Element): number {
  return ELEMENTS.indexOf(element);
}
