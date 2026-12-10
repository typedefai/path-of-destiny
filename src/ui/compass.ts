const MOUNTAINS = [
  '子',
  '癸',
  '丑',
  '艮',
  '寅',
  '甲',
  '卯',
  '乙',
  '辰',
  '巽',
  '巳',
  '丙',
  '午',
  '丁',
  '未',
  '坤',
  '申',
  '庚',
  '酉',
  '辛',
  '戌',
  '乾',
  '亥',
  '壬',
] as const;

const QI_STATES = ['平稳', '生气', '平稳', '衰囚', '生气', '平稳', '煞气', '平稳'] as const;

const MAJOR_MOUNTAINS = new Set(['子', '卯', '午', '酉']);

const CENTER = 160;

function polar(angleDeg: number, radius: number): readonly [number, number] {
  const radians = ((angleDeg - 90) * Math.PI) / 180;
  return [
    CENTER + Math.cos(radians) * radius,
    CENTER + Math.sin(radians) * radius,
  ];
}

function buildCompassSvg(): string {
  const ticks: string[] = [];
  const labels: string[] = [];

  for (let index = 0; index < 24; index += 1) {
    const angle = index * 15;
    const major = index % 3 === 0;
    const [x1, y1] = polar(angle, 150);
    const [x2, y2] = polar(angle, major ? 161 : 156);

    ticks.push(
      `<line class="${major ? 'tick tick-major' : 'tick'}" x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" />`,
    );

    const [lx, ly] = polar(angle, 134);
    const mountain = MOUNTAINS[index]!;
    const majorClass = MAJOR_MOUNTAINS.has(mountain) ? ' mountain-major' : '';
    labels.push(
      `<text class="mountain${majorClass}" x="${lx.toFixed(2)}" y="${ly.toFixed(2)}" text-anchor="middle" dominant-baseline="middle">${mountain}</text>`,
    );
  }

  const dots: string[] = [];
  for (let index = 0; index < 8; index += 1) {
    const [x, y] = polar(index * 45, 113);
    dots.push(`<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="1.4" class="direction-dot" />`);
  }

  return `
    <svg viewBox="0 0 320 320" role="img" aria-label="二十四山罗盘">
      <circle class="ring-faint" cx="160" cy="160" r="159" />
      <circle class="ring" cx="160" cy="160" r="150" />
      <circle class="ring" cx="160" cy="160" r="116" />
      <circle class="ring-faint" cx="160" cy="160" r="96" />
      <circle class="ring" cx="160" cy="160" r="76" />
      <circle class="ring-faint" cx="160" cy="160" r="56" />
      <circle class="ring" cx="160" cy="160" r="36" />

      ${ticks.join('\n      ')}
      ${labels.join('\n      ')}
      ${dots.join('\n      ')}

      <g id="needle">
        <polygon class="needle-n" points="160,70 170,160 160,150 150,160" />
        <polygon class="needle-s" points="160,250 170,160 160,170 150,160" />
      </g>
      <circle class="hub" cx="160" cy="160" r="6.5" />
      <circle class="hub-dot" cx="160" cy="160" r="2" />

      <g aria-hidden="true">
        <rect x="9" y="289" width="23" height="23" rx="1.5" fill="#9d3a2b" />
        <text x="20.5" y="301" text-anchor="middle" dominant-baseline="middle" fill="#f4ead7" font-size="11" font-family="Kaiti SC, STKaiti, serif">堪</text>
      </g>
    </svg>
  `;
}

export interface CompassApi {
  spin: () => void;
}

export function createCompass(container: HTMLElement): CompassApi {
  container.innerHTML = buildCompassSvg();

  const needle = container.querySelector<SVGGElement>('#needle');
  const reading = document.querySelector<HTMLElement>('#compass-reading');
  let angle = 0;

  if (!needle) {
    return { spin: () => undefined };
  }

  return {
    spin: () => {
      const delta = 75 + Math.random() * 210;
      angle += delta;
      needle.style.transform = `rotate(${angle}deg)`;

      const index = Math.round(angle / 15) % 24;
      const mountain = MOUNTAINS[index]!;
      const state = QI_STATES[index % QI_STATES.length]!;

      if (reading) {
        reading.textContent = `指针 · ${mountain}位 · ${state}`;
      }
    },
  };
}
