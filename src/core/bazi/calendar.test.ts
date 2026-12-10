import { describe, expect, it } from 'vitest';
import {
  equationOfTimeMinutes,
  findSolarTerm,
  jdFromMs,
  jdnFromCivil,
  msFromJd,
  sunApparentLongitude,
} from './calendar';

const MINUTES = 60_000;

describe('儒略日换算', () => {
  it('2000-01-01 与 2024-02-10 的 JDN 正确', () => {
    expect(jdnFromCivil(2000, 1, 1)).toBe(2451545);
    expect(jdnFromCivil(2024, 2, 10)).toBe(2460351);
  });

  it('闰年处理正确', () => {
    // 2024 是闰年，2023 不是。
    expect(jdnFromCivil(2024, 3, 1) - jdnFromCivil(2024, 2, 1)).toBe(29);
    expect(jdnFromCivil(2023, 3, 1) - jdnFromCivil(2023, 2, 1)).toBe(28);
  });
});

describe('均时差', () => {
  it('2 月中旬约为 -14 分钟（日晷落后于平太阳时）', () => {
    const jdn = jdnFromCivil(2024, 2, 11);
    const eot = equationOfTimeMinutes(jdn);
    expect(eot).toBeGreaterThan(-16);
    expect(eot).toBeLessThan(-13);
  });
});

describe('节气时刻（与 2024 年天文年历对照，容差 ±30 分钟）', () => {
  it('立春 2024 ≈ 2024-02-04 16:26 北京时间', () => {
    const actual = findSolarTerm(2024, 2);
    const expected = Date.UTC(2024, 1, 4, 8, 26, 53);
    expect(Math.abs(actual - expected)).toBeLessThan(30 * MINUTES);
  });

  it('冬至 2024 ≈ 2024-12-21 17:20 北京时间', () => {
    const actual = findSolarTerm(2024, 23);
    const expected = Date.UTC(2024, 11, 21, 9, 20, 30);
    expect(Math.abs(actual - expected)).toBeLessThan(30 * MINUTES);
  });

  it('春分 2024 ≈ 2024-03-20 11:06 北京时间', () => {
    const actual = findSolarTerm(2024, 5);
    const expected = Date.UTC(2024, 2, 20, 3, 6, 20);
    expect(Math.abs(actual - expected)).toBeLessThan(30 * MINUTES);
  });

  it('节气按时间有序：立春 < 惊蛰 < 清明', () => {
    const lichun = findSolarTerm(2024, 2);
    const jingzhe = findSolarTerm(2024, 4);
    const qingming = findSolarTerm(2024, 6);
    expect(lichun).toBeLessThan(jingzhe);
    expect(jingzhe).toBeLessThan(qingming);
  });
});

describe('太阳视黄经', () => {
  it('黄经随时间单调递增（归一化前）', () => {
    const jd = 2460345.5;
    const before = sunApparentLongitude(jd);
    const after = sunApparentLongitude(jd + 1);
    // 一天约走 0.986 度；比较未归一化差值即可（此处两者均未跨越 360）。
    const diff = after - before;
    expect(diff).toBeGreaterThan(0.9);
    expect(diff).toBeLessThan(1.1);
  });

  it('jd 与 ms 换算互逆', () => {
    const jd = 2460345.25;
    expect(jdFromMs(msFromJd(jd))).toBeCloseTo(jd, 6);
  });
});
