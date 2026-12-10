import { createCompass } from './compass';
import { initCreateRole } from './createrole';

const DIALOGUE = [
  '你看这青溪村，屋舍虽旧，地脉却还活着。',
  '罗盘上的针，不指南北，指生气。',
  '你若静得下来，便能听见山水的呼吸。',
] as const;

function element<T extends Element>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (!found) {
    throw new Error(`Missing UI element: ${selector}`);
  }
  return found;
}

export function initUI(): void {
  const ui = element<HTMLElement>('#ui');
  const loader = element<HTMLElement>('#loader');
  const dialogue = element<HTMLElement>('#dialogue');
  const dialogueText = element<HTMLElement>('#dialogue-text');
  const toast = element<HTMLElement>('#toast');

  const compassPanel = element<HTMLElement>('#compass-panel');
  const compassTarget = element<HTMLElement>('#compass');
  const compassButton = element<HTMLButtonElement>('#btn-compass');
  const compassClose = element<HTMLButtonElement>('#compass-close');
  const compassSpin = element<HTMLButtonElement>('#compass-spin');
  const compass = createCompass(compassTarget);
  const createRole = initCreateRole();

  let lineIndex = 0;
  let toastTimer: number | undefined;
  let dialogueStarted = false;
  let compassOpen = false;

  function showLine(): void {
    dialogueText.textContent = DIALOGUE[lineIndex] ?? '';
  }

  function advanceDialogue(): void {
    if (!dialogueStarted) {
      dialogueStarted = true;
      lineIndex = 0;
      showLine();
      return;
    }

    lineIndex = (lineIndex + 1) % DIALOGUE.length;
    showLine();
  }

  function showToast(message: string): void {
    toast.textContent = message;
    toast.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toast.classList.remove('show');
    }, 1900);
  }

  function setCompass(nextOpen: boolean): void {
    compassOpen = nextOpen;
    compassPanel.classList.toggle('open', compassOpen);
    compassPanel.setAttribute('aria-hidden', String(!compassOpen));
    compassButton.classList.toggle('active', compassOpen);
  }

  function begin(): void {
    loader.classList.add('done');
    ui.classList.add('ready');

    if (!dialogueStarted) {
      dialogueStarted = true;
      lineIndex = 0;
      showLine();
    }
  }

  dialogue.addEventListener('click', advanceDialogue);
  window.addEventListener('npc-talk', advanceDialogue);

  compassButton.addEventListener('click', () => {
    setCompass(!compassOpen);
  });

  compassClose.addEventListener('click', () => {
    setCompass(false);
  });

  compassSpin.addEventListener('click', () => {
    compass.spin();
  });

  element<HTMLButtonElement>('#btn-divine').addEventListener('click', () => {
    createRole.toggle();
  });

  element<HTMLButtonElement>('#btn-bag').addEventListener('click', () => {
    showToast('行囊 · 空无一物（视效演示）');
  });

  element<HTMLButtonElement>('#btn-zoom-in').addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent<number>('camera-zoom', { detail: 0.12 }));
  });

  element<HTMLButtonElement>('#btn-zoom-out').addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent<number>('camera-zoom', { detail: -0.12 }));
  });

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      setCompass(false);
      createRole.close();
      return;
    }

    if (event.code === 'Space' && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      advanceDialogue();
    }
  });

  window.addEventListener(
    'game-ready',
    () => {
      begin();
    },
    { once: true },
  );

  // Safety net: if WebGL failed there is no canvas; keep the loader visible
  // with a readable message instead of showing the HUD over a blank page.
  window.setTimeout(() => {
    if (ui.classList.contains('ready')) {
      return;
    }

    if (document.querySelector('canvas')) {
      begin();
      return;
    }

    const inner = loader.querySelector('.loader-inner');
    if (inner) {
      inner.innerHTML =
        '<div class="seal large" aria-hidden="true">仙</div>' +
        '<h1>墨色未干</h1>' +
        '<p class="error">未能启用 WebGL。请更换浏览器，或开启硬件加速后再试。</p>';
    }
  }, 15000);
}
