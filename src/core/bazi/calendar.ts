/**
 * 历法工具：儒略日 ↔ 公历、太阳视黄经、节气、均时差、真太阳时。
 * 全部为纯函数，确定性输出，不依赖时区数据库。
 */

/** 1970-01-01 的儒略日（整数 JDN）。 */
export const JDN_UNIX_EPOCH = 2440588;

/** 2000-01-01 的儒略日。 */
export const JDN_2000_01_01 = 2451545;

/** 2000-01-01 的干支日序号（0 = 甲子，54 = 戊午）。 */
export const DAY_GANZHI_2000_01_01 = 54;

const MINUTES_PER_DAY = 1440;

export function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

function radians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** 公历 → 整数儒略日（正午制）。 */
export function jdnFromCivil(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045
  );
}

export interface CivilDate {
  year: number;
  month: number;
  day: number;
}

/** 整数儒略日 → 公历。 */
export function civilFromJdn(jdn: number): CivilDate {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);

  return {
    year: 100 * b + d - 4800 + Math.floor(m / 10),
    month: m + 3 - 12 * Math.floor(m / 10),
    day: e - Math.floor((153 * m + 2) / 5) + 1,
  };
}

/** UTC 毫秒时间戳 → 浮点儒略日。 */
export function jdFromMs(ms: number): number {
  return ms / 86_400_000 + 2440587.5;
}

/** 浮点儒略日 → UTC 毫秒时间戳。 */
export function msFromJd(jd: number): number {
  return (jd - 2440587.5) * 86_400_000;
}

/**
 * 太阳视黄经（低精度天文算法，Meeus 简化）。
 * 只截取主要周期项，误差约 0.01°（约 10-20 分钟），对节气判定足够。
 */
export function sunApparentLongitude(jd: number): number {
  const t = (jd - 2451545) / 36525;
  const l0 = 280.46646 + 36000.76983 * t + 0.0003032 * t * t;
  const m = 357.52911 + 35999.05029 * t - 0.0001537 * t * t;
  const c =
    (1.914602 - 0.004817 * t - 0.000014 * t * t) * Math.sin(radians(m)) +
    (0.019993 - 0.000101 * t) * Math.sin(radians(2 * m)) +
    0.000289 * Math.sin(radians(3 * m));
  const omega = 125.04 - 1934.136 * t;
  const apparent = l0 + c - 0.00569 - 0.00478 * Math.sin(radians(omega));
  return mod(apparent, 360);
}

/**
 * 节气序号：0 = 小寒，1 = 大寒，2 = 立春 … 23 = 冬至。
 * 每个节气对应太阳视黄经为 285° + 15° × 序号（mod 360）。
 */
export const TERM_LONGITUDE = (termIndex: number): number =>
  mod(285 + 15 * termIndex, 360);

/** 十二“节”在 24 节气中的序号（月柱分界，寅月起）。 */
export const MONTH_BOUNDARY_TERMS = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 0] as const;

/**
 * 求某年某节气的精确时刻（UTC 毫秒）。
 * 用太阳视黄经二分法求解：先在估算日期附近扫描，再二分收敛。
 */
export function findSolarTerm(year: number, termIndex: number): number {
  const target = TERM_LONGITUDE(termIndex);

  // 平均估算：小寒约在 1 月 6 日附近，每个节气间隔约 15.2184 天。
  const jan1MidnightJd = jdnFromCivil(year, 1, 1) - 0.5;
  const estimateJd = jan1MidnightJd + 4.9 + termIndex * 15.2184;

  const scanStartJd = estimateJd - 6;
  const scanEndJd = estimateJd + 6;
  const step = 1 / 6; // 4 小时

  // 归一化到 [-180, 180) 的差值。
  const delta = (jd: number): number => {
    const raw = sunApparentLongitude(jd) - target;
    return mod(raw + 180, 360) - 180;
  };

  let low = scanStartJd;
  let lowDelta = delta(low);

  for (let jd = scanStartJd + step; jd <= scanEndJd + 1e-9; jd += step) {
    const value = delta(jd);
    if (lowDelta <= 0 && value > 0) {
      // 零点在 [low, jd] 之间，二分收敛。
      let lo = low;
      let hi = jd;
      for (let i = 0; i < 40; i += 1) {
        const mid = (lo + hi) / 2;
        if (delta(mid) > 0) {
          hi = mid;
        } else {
          lo = mid;
        }
      }
      return Math.round(msFromJd((lo + hi) / 2));
    }
    low = jd;
    lowDelta = value;
  }

  throw new Error(`未能在 ${year} 年找到节气序号 ${termIndex} 的时刻`);
}

/**
 * 均时差（分钟）：真太阳时 − 平太阳时。
 * 近似公式，误差约 ±1 分钟。
 */
export function equationOfTimeMinutes(jdn: number): number {
  const { year } = civilFromJdn(jdn);
  const dayOfYear = jdn - jdnFromCivil(year, 1, 1) + 1;
  const b = (2 * Math.PI * (dayOfYear - 81)) / 364;
  return 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
}

export interface TrueSolarTime {
  /** 真太阳时所在儒略日（可能因经度/均时差跨日）。 */
  jdn: number;
  /** 真太阳时当日分钟数 [0, 1440)。 */
  minutesOfDay: number;
  /** 均时差（分钟）。 */
  equationOfTime: number;
}

/**
 * 真太阳时：以北京平太阳时（UTC+8）为输入。
 * 真太阳时 = 平太阳时 + 均时差 + (东经 − 120°) × 4 分钟。
 */
export function trueSolarTime(
  beijingJdn: number,
  beijingMinutesOfDay: number,
  longitudeEast: number,
): TrueSolarTime {
  const equation = equationOfTimeMinutes(beijingJdn);
  const solar =
    beijingMinutesOfDay + (longitudeEast - 120) * 4 + equation;

  const dayOffset = Math.floor(solar / MINUTES_PER_DAY);
  const minutesOfDay = mod(solar, MINUTES_PER_DAY);

  return {
    jdn: beijingJdn + dayOffset,
    minutesOfDay,
    equationOfTime: equation,
  };
}
