import {
  BRANCH_ELEMENT,
  ELEMENTS,
  STEM_ELEMENT,
  computeChart,
  type ChartResult,
} from '../core/bazi/index';

function element<T extends Element>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (!found) {
    throw new Error(`Missing UI element: ${selector}`);
  }
  return found;
}

const ELEMENT_CLASS = {
  木: 'el-wood',
  火: 'el-fire',
  土: 'el-earth',
  金: 'el-metal',
  水: 'el-water',
} as const;

const VERDICT_CLASS = {
  身强: 'verdict-strong',
  身弱: 'verdict-weak',
  中和: 'verdict-balanced',
} as const;

export interface CreateRoleApi {
  toggle: () => void;
  close: () => void;
  isOpen: () => boolean;
}

function formatClock(minutesOfDay: number): string {
  const hours = Math.floor(minutesOfDay / 60) % 24;
  const minutes = Math.floor(minutesOfDay % 60);
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

function buildResultHtml(chart: ChartResult): string {
  const pillarsHtml = chart.pillars
    .map((pillar) => {
      const hiddenHtml = pillar.hidden
        .map(
          (hidden) =>
            `<i class="${ELEMENT_CLASS[STEM_ELEMENT[hidden.stem]]}">${hidden.stem}<em>${hidden.tenGod}</em></i>`,
        )
        .join('');
      return `
        <div class="pillar">
          <span class="pillar-label">${pillar.label}</span>
          <span class="ten-god">${pillar.tenGod}</span>
          <div class="pillar-chars">
            <span class="${ELEMENT_CLASS[STEM_ELEMENT[pillar.stem]]}">${pillar.stem}</span>
            <span class="${ELEMENT_CLASS[BRANCH_ELEMENT[pillar.branch]]}">${pillar.branch}</span>
          </div>
          <span class="hidden-stems">${hiddenHtml}</span>
        </div>`;
    })
    .join('');

  const barsHtml = ELEMENTS.map((elementName) => {
    const score = chart.elementScores.scores[elementName];
    const percent =
      chart.elementScores.total > 0
        ? (score / chart.elementScores.total) * 100
        : 0;
    return `
      <div class="bar-row">
        <span class="bar-label ${ELEMENT_CLASS[elementName]}">${elementName}</span>
        <div class="bar-track">
          <i class="bar-fill ${ELEMENT_CLASS[elementName]}" style="width:${percent.toFixed(1)}%"></i>
        </div>
        <span class="bar-score">${score.toFixed(1)}</span>
      </div>`;
  }).join('');

  const favorableHtml = chart.favorable
    .map((elementName) => `<span class="use-chip ${ELEMENT_CLASS[elementName]}">${elementName}</span>`)
    .join('');
  const unfavorableHtml = chart.unfavorable
    .map((elementName) => `<span class="use-chip ${ELEMENT_CLASS[elementName]}">${elementName}</span>`)
    .join('');

  const eot = chart.equationOfTime;
  const eotText = `${eot >= 0 ? '+' : ''}${eot.toFixed(0)}`;

  return `
    <div class="pillars">${pillarsHtml}</div>

    <div class="master-line">
      <div class="master-seal" aria-hidden="true">命</div>
      <span class="master-title">日主</span>
      <span class="master-value ${ELEMENT_CLASS[chart.dayMasterElement]}">${chart.dayMaster}${chart.dayMasterElement}</span>
      <span class="verdict ${VERDICT_CLASS[chart.strength.verdict]}">${chart.strength.verdict}</span>
    </div>

    <div class="bars">${barsHtml}</div>

    <div class="use-row">
      <span class="use-label">喜用神</span>
      ${favorableHtml}
    </div>
    <div class="use-row">
      <span class="use-label">忌神</span>
      ${unfavorableHtml}
    </div>

    <p class="solar-line">真太阳时 ${formatClock(chart.solarMinutes)} · 均时差 ${eotText} 分</p>
  `;
}

export function initCreateRole(): CreateRoleApi {
  const panel = element<HTMLElement>('#role-panel');
  const scrim = element<HTMLElement>('#role-scrim');
  const form = element<HTMLFormElement>('#role-form');
  const dateInput = element<HTMLInputElement>('#role-date');
  const timeInput = element<HTMLInputElement>('#role-time');
  const longitudeInput = element<HTMLInputElement>('#role-longitude');
  const errorBox = element<HTMLElement>('#role-error');
  const resultBox = element<HTMLElement>('#role-result');

  let open = false;

  function setOpen(nextOpen: boolean): void {
    open = nextOpen;
    panel.classList.toggle('open', open);
    panel.setAttribute('aria-hidden', String(!open));
    scrim.hidden = !open;
    if (open) {
      dateInput.focus();
    } else {
      errorBox.hidden = true;
    }
  }

  function showError(message: string): void {
    errorBox.textContent = message;
    errorBox.hidden = false;
    resultBox.hidden = true;
  }

  function readInput(): {
    year: number;
    month: number;
    day: number;
    hour: number;
    minute: number;
    longitudeEast: number;
  } {
    const dateParts = dateInput.value.split('-').map(Number);
    const timeParts = timeInput.value.split(':').map(Number);
    const longitude = longitudeInput.value.trim() === '' ? 120 : Number(longitudeInput.value);

    return {
      year: dateParts[0] ?? 0,
      month: dateParts[1] ?? 0,
      day: dateParts[2] ?? 0,
      hour: timeParts[0] ?? 0,
      minute: timeParts[1] ?? 0,
      longitudeEast: longitude,
    };
  }

  function submit(): void {
    try {
      const chart = computeChart(readInput());
      resultBox.innerHTML = buildResultHtml(chart);
      resultBox.hidden = false;
      errorBox.hidden = true;
    } catch (error) {
      showError(error instanceof Error ? error.message : '推演失败，请检查输入');
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    submit();
  });

  element<HTMLButtonElement>('#role-close').addEventListener('click', () => {
    setOpen(false);
  });

  element<HTMLButtonElement>('#role-sample').addEventListener('click', () => {
    dateInput.value = '2024-02-10';
    timeInput.value = '12:00';
    longitudeInput.value = '120';
    submit();
  });

  scrim.addEventListener('click', () => {
    setOpen(false);
  });

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && open) {
      setOpen(false);
    }
  });

  return {
    toggle: () => setOpen(!open),
    close: () => setOpen(false),
    isOpen: () => open,
  };
}
