import {
  civilFromJdn,
  DAY_GANZHI_2000_01_01,
  JDN_2000_01_01,
  JDN_UNIX_EPOCH,
  MONTH_BOUNDARY_TERMS,
  findSolarTerm,
  jdnFromCivil,
  mod,
  trueSolarTime,
} from './calendar';
import {
  BRANCHES,
  HIDDEN_STEMS,
  STEMS,
  STEM_ELEMENT,
  tenGodOf,
  type Branch,
  type Element,
  type Stem,
  type TenGod,
} from './constants';
import {
  favorableElements,
  judgeStrength,
  scoreElements,
  type ElementScores,
  type Pillar,
  type StrengthVerdict,
} from './strength';

/** 出生输入：公历日期 + 北京时间（UTC+8）+ 出生地东经。 */
export interface BirthInput {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  /** 出生地东经，度。默认 120（北京经线）。 */
  longitudeEast: number;
}

export interface HiddenStemInfo {
  stem: Stem;
  tenGod: TenGod;
  weight: number;
}

export interface PillarInfo {
  label: '年柱' | '月柱' | '日柱' | '时柱';
  stem: Stem;
  branch: Branch;
  tenGod: TenGod;
  hidden: readonly HiddenStemInfo[];
}

export interface ChartResult {
  pillars: readonly [PillarInfo, PillarInfo, PillarInfo, PillarInfo];
  dayMaster: Stem;
  dayMasterElement: Element;
  elementScores: ElementScores;
  strength: {
    verdict: StrengthVerdict;
    selfScore: number;
    otherScore: number;
    ratio: number;
    total: number;
  };
  favorable: readonly Element[];
  unfavorable: readonly Element[];
  /** 真太阳时（当日分钟数，0-1439）。 */
  solarMinutes: number;
  /** 均时差（分钟，可正可负）。 */
  equationOfTime: number;
}

const MIN_YEAR = 1900;
const MAX_YEAR = 2100;

export function validateInput(input: BirthInput): void {
  const { year, month, day, hour, minute, longitudeEast } = input;

  if (year < MIN_YEAR || year > MAX_YEAR) {
    throw new Error(`仅支持 ${MIN_YEAR}-${MAX_YEAR} 年之间的公历日期`);
  }
  if (month < 1 || month > 12) {
    throw new Error('月份需在 1-12 之间');
  }
  if (day < 1 || day > 31) {
    throw new Error('日期需在 1-31 之间');
  }
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    throw new Error('时间需在 00:00-23:59 之间');
  }
  if (
    !Number.isFinite(longitudeEast) ||
    longitudeEast < -180 ||
    longitudeEast > 180
  ) {
    throw new Error('经度需在 -180 到 180 之间（东经为正）');
  }

  // 校验真实存在的日期（如 2 月 30 日会被儒略日回推暴露）。
  const jdn = jdnFromCivil(year, month, day);
  const back = civilFromJdn(jdn);
  if (back.year !== year || back.month !== month || back.day !== day) {
    throw new Error('请输入有效的公历日期');
  }
}

/**
 * 排盘：
 * - 年柱以立春为界。
 * - 月柱以十二“节”为界（寅月 = 立春起）。
 * - 日柱以儒略日干支推算；23:00（真太阳时）起换日。
 * - 时柱以真太阳时定地支，五鼠遁定时干。
 */
export function computeChart(input: BirthInput): ChartResult {
  validateInput(input);

  const beijingJdn = jdnFromCivil(input.year, input.month, input.day);
  const beijingMinutes = input.hour * 60 + input.minute;

  // 真太阳时（北京时间 → 平太阳时 → 真太阳时）。
  const solar = trueSolarTime(beijingJdn, beijingMinutes, input.longitudeEast);
  const solarJdn = solar.jdn;
  const solarMinutes = solar.minutesOfDay;

  // 23:00（真太阳时）换日：晚子时属次日。
  const dayJdn = solarMinutes >= 1380 ? solarJdn + 1 : solarJdn;
  const dayGanzhiIndex = mod(
    DAY_GANZHI_2000_01_01 + (dayJdn - JDN_2000_01_01),
    60,
  );
  const dayStemIndex = dayGanzhiIndex % 10;
  const dayBranchIndex = dayGanzhiIndex % 12;

  // 时柱地支：23:00-00:59 为子时，其后每两小时一辰。
  let hourBranchIndex: number;
  if (solarMinutes >= 1380 || solarMinutes < 60) {
    hourBranchIndex = 0;
  } else {
    hourBranchIndex = Math.floor((solarMinutes - 60) / 120) + 1;
  }
  // 五鼠遁：甲己日起甲子。
  const hourStemIndex = mod((dayStemIndex % 5) * 2 + hourBranchIndex, 10);

  // 年柱与月柱：用出生时刻（UTC 毫秒）与节气比较。
  const birthMs =
    (beijingJdn - JDN_UNIX_EPOCH) * 86_400_000 +
    beijingMinutes * 60_000 -
    8 * 3_600_000;
  const lichunMs = findSolarTerm(input.year, 2);
  const pillarYear = birthMs >= lichunMs ? input.year : input.year - 1;
  const yearStemIndex = mod(pillarYear - 4, 10);
  const yearBranchIndex = mod(pillarYear - 4, 12);

  // 月柱：以立春(pillarYear) 起的十二“节”为界（寅=0 … 丑=11）。
  const monthTermsMs = MONTH_BOUNDARY_TERMS.map((termIndex, position) =>
    findSolarTerm(
      position === MONTH_BOUNDARY_TERMS.length - 1 ? pillarYear + 1 : pillarYear,
      termIndex,
    ),
  );

  let monthIndex = 0;
  for (let index = 0; index < monthTermsMs.length; index += 1) {
    if (birthMs >= monthTermsMs[index]!) {
      monthIndex = index;
    } else {
      break;
    }
  }

  const monthStemIndex = mod((yearStemIndex % 5) * 2 + 2 + monthIndex, 10);
  const monthBranchIndex = mod(monthIndex + 2, 12); // 寅在 BRANCHES 中下标为 2

  const dayMaster = STEMS[dayStemIndex]!;
  const pillarsRaw: [Pillar, Pillar, Pillar, Pillar] = [
    { stem: STEMS[yearStemIndex]!, branch: BRANCHES[yearBranchIndex]! },
    { stem: STEMS[monthStemIndex]!, branch: BRANCHES[monthBranchIndex]! },
    { stem: dayMaster, branch: BRANCHES[dayBranchIndex]! },
    { stem: STEMS[hourStemIndex]!, branch: BRANCHES[hourBranchIndex]! },
  ];

  const buildPillar = (
    pillar: Pillar,
    label: PillarInfo['label'],
  ): PillarInfo => ({
    label,
    stem: pillar.stem,
    branch: pillar.branch,
    tenGod: tenGodOf(dayMaster, pillar.stem),
    hidden: HIDDEN_STEMS[pillar.branch].map((hidden) => ({
      stem: hidden.stem,
      tenGod: tenGodOf(dayMaster, hidden.stem),
      weight: hidden.weight,
    })),
  });

  const pillars: [PillarInfo, PillarInfo, PillarInfo, PillarInfo] = [
    buildPillar(pillarsRaw[0], '年柱'),
    buildPillar(pillarsRaw[1], '月柱'),
    buildPillar(pillarsRaw[2], '日柱'),
    buildPillar(pillarsRaw[3], '时柱'),
  ];

  const elementScores = scoreElements(pillarsRaw);
  const strength = judgeStrength(elementScores, STEM_ELEMENT[dayMaster]);
  const { favorable, unfavorable } = favorableElements(
    elementScores,
    STEM_ELEMENT[dayMaster],
    strength.verdict,
  );

  return {
    pillars,
    dayMaster,
    dayMasterElement: STEM_ELEMENT[dayMaster],
    elementScores,
    strength: {
      verdict: strength.verdict,
      selfScore: strength.selfScore,
      otherScore: strength.otherScore,
      ratio: strength.ratio,
      total: strength.total,
    },
    favorable,
    unfavorable,
    solarMinutes,
    equationOfTime: solar.equationOfTime,
  };
}
