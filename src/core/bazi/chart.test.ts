import { describe, expect, it } from 'vitest';
import { computeChart, tenGodOf } from './index';

const BEIJING = 120;

function pillarText(
  chart: ReturnType<typeof computeChart>,
  index: number,
): string {
  const pillar = chart.pillars[index]!;
  return `${pillar.stem}${pillar.branch}`;
}

describe('十神', () => {
  it('甲日主的十神关系', () => {
    expect(tenGodOf('甲', '甲')).toBe('比肩');
    expect(tenGodOf('甲', '乙')).toBe('劫财');
    expect(tenGodOf('甲', '丙')).toBe('食神');
    expect(tenGodOf('甲', '丁')).toBe('伤官');
    expect(tenGodOf('甲', '戊')).toBe('偏财');
    expect(tenGodOf('甲', '己')).toBe('正财');
    expect(tenGodOf('甲', '庚')).toBe('七杀');
    expect(tenGodOf('甲', '辛')).toBe('正官');
    expect(tenGodOf('甲', '壬')).toBe('偏印');
    expect(tenGodOf('甲', '癸')).toBe('正印');
  });
});

describe('四柱排盘', () => {
  it('2024-02-10 12:00 北京 → 甲辰 丙寅 甲辰 庚午', () => {
    const chart = computeChart({
      year: 2024,
      month: 2,
      day: 10,
      hour: 12,
      minute: 0,
      longitudeEast: BEIJING,
    });

    expect(pillarText(chart, 0)).toBe('甲辰');
    expect(pillarText(chart, 1)).toBe('丙寅');
    expect(pillarText(chart, 2)).toBe('甲辰');
    expect(pillarText(chart, 3)).toBe('庚午');
    expect(chart.dayMaster).toBe('甲');
    expect(chart.dayMasterElement).toBe('木');
  });

  it('2000-01-01 08:00 北京 → 己卯 丙子 戊午 丙辰', () => {
    const chart = computeChart({
      year: 2000,
      month: 1,
      day: 1,
      hour: 8,
      minute: 0,
      longitudeEast: BEIJING,
    });

    expect(pillarText(chart, 0)).toBe('己卯');
    expect(pillarText(chart, 1)).toBe('丙子');
    expect(pillarText(chart, 2)).toBe('戊午');
    expect(pillarText(chart, 3)).toBe('丙辰');
    expect(chart.dayMaster).toBe('戊');
  });

  it('晚子时换日：2024-02-09 23:30 → 甲辰 丙寅 甲辰 甲子', () => {
    const chart = computeChart({
      year: 2024,
      month: 2,
      day: 9,
      hour: 23,
      minute: 30,
      longitudeEast: BEIJING,
    });

    expect(pillarText(chart, 0)).toBe('甲辰');
    expect(pillarText(chart, 1)).toBe('丙寅');
    expect(pillarText(chart, 2)).toBe('甲辰'); // 换日
    expect(pillarText(chart, 3)).toBe('甲子');
  });

  it('亥时未换日：2024-02-09 22:00 → 癸卯日 癸亥时', () => {
    const chart = computeChart({
      year: 2024,
      month: 2,
      day: 9,
      hour: 22,
      minute: 0,
      longitudeEast: BEIJING,
    });

    expect(pillarText(chart, 2)).toBe('癸卯');
    expect(pillarText(chart, 3)).toBe('癸亥');
  });

  it('立春为年柱分界：2024-02-04 正午为癸卯年，黄昏后为甲辰年', () => {
    const before = computeChart({
      year: 2024,
      month: 2,
      day: 4,
      hour: 12,
      minute: 0,
      longitudeEast: BEIJING,
    });
    const after = computeChart({
      year: 2024,
      month: 2,
      day: 4,
      hour: 20,
      minute: 0,
      longitudeEast: BEIJING,
    });

    // 立春 2024 约在当日 16:26，正午之前、黄昏之后。
    expect(pillarText(before, 0)).toBe('癸卯');
    expect(pillarText(before, 1)).toBe('乙丑');
    expect(pillarText(after, 0)).toBe('甲辰');
    expect(pillarText(after, 1)).toBe('丙寅');
  });

  it('真太阳时：东经 105° 正午比北京时间晚约一小时', () => {
    const chart = computeChart({
      year: 2024,
      month: 2,
      day: 10,
      hour: 12,
      minute: 0,
      longitudeEast: 105,
    });

    // 12:00 − 60 分钟（经度差）+ 均时差（约 −14 分钟）→ 巳时。
    expect(chart.solarMinutes).toBeGreaterThan(10 * 60);
    expect(chart.solarMinutes).toBeLessThan(11 * 60);
    expect(pillarText(chart, 3)).toBe('己巳');
  });
});

describe('五行旺衰与喜用神', () => {
  it('示例盘：甲木日主，寅月建禄，中和', () => {
    const chart = computeChart({
      year: 2024,
      month: 2,
      day: 10,
      hour: 12,
      minute: 0,
      longitudeEast: BEIJING,
    });

    const { scores, total } = chart.elementScores;
    expect(scores['木']).toBeCloseTo(3.8, 6);
    expect(scores['火']).toBeCloseTo(2.3, 6);
    expect(scores['土']).toBeCloseTo(1.7, 6);
    expect(scores['金']).toBeCloseTo(1.0, 6);
    expect(scores['水']).toBeCloseTo(0.2, 6);
    expect(total).toBeCloseTo(9.0, 6);

    expect(chart.strength.selfScore).toBeCloseTo(4.0, 6);
    expect(chart.strength.ratio).toBeCloseTo(4 / 9, 6);
    expect(chart.strength.verdict).toBe('中和');

    expect(chart.favorable).toEqual(['水']);
    expect(chart.unfavorable).toEqual(['木']);
  });

  it('强木盘：卯月亥卯拱木，身强', () => {
    const chart = computeChart({
      year: 2024,
      month: 3,
      day: 12,
      hour: 6,
      minute: 0,
      longitudeEast: BEIJING,
    });

    expect(pillarText(chart, 0)).toBe('甲辰');
    expect(pillarText(chart, 1)).toBe('丁卯');
    expect(pillarText(chart, 2)).toBe('乙亥');
    expect(pillarText(chart, 3)).toBe('己卯');
    expect(chart.strength.verdict).toBe('身强');
    expect(chart.favorable).toEqual(['金', '火', '土']);
    expect(chart.unfavorable).toEqual(['木', '水']);
  });
});

describe('输入校验', () => {
  it('拒绝不存在的日期', () => {
    expect(() =>
      computeChart({
        year: 2024,
        month: 2,
        day: 30,
        hour: 12,
        minute: 0,
        longitudeEast: BEIJING,
      }),
    ).toThrow('请输入有效的公历日期');
  });

  it('拒绝超出 1900-2100 的年份', () => {
    expect(() =>
      computeChart({
        year: 1899,
        month: 1,
        day: 1,
        hour: 0,
        minute: 0,
        longitudeEast: BEIJING,
      }),
    ).toThrow('1900-2100');
  });

  it('拒绝非法经度', () => {
    expect(() =>
      computeChart({
        year: 2024,
        month: 2,
        day: 10,
        hour: 12,
        minute: 0,
        longitudeEast: 181,
      }),
    ).toThrow('经度');
  });
});
