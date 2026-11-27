import { t } from '@/shared/i18n';
import { tryonHash, type AynamMessage, type GarmentSelection } from '@/shared/messages';
import { clampToViewport, type Point } from './geometry';

export const POPUP_TAG = 'aynam-root';
const READY_TIMEOUT_MS = 6000;
const POS_KEY = 'aynam:popupPos';

const STYLE = `
:host { all: initial; }
.panel {
  position: fixed; left: 16px; bottom: 16px; z-index: 2147483646;
  width: 440px; height: min(500px, calc(100vh - 32px));
  display: flex; flex-direction: column; overflow: hidden;
  border-radius: 14px; background: #0d0d0f;
  box-shadow: 0 14px 44px rgba(0,0,0,.30), 0 0 0 .5px rgba(0,0,0,.25);
  font: 13px/1.35 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  color-scheme: light dark;
}
.panel.min { height: 38px; width: 280px; }
.panel.min iframe, .panel.min .fallback { display: none; }
.bar {
  flex: none; height: 38px; display: grid; grid-template-columns: 58px 1fr 58px; align-items: center; padding: 0 6px;
  background: linear-gradient(#fafafb, #ebebee); color: #1f1b24;
  border-bottom: .5px solid rgba(0,0,0,.12);
  cursor: grab; user-select: none; -webkit-user-select: none; touch-action: none;
}
.bar.dragging { cursor: grabbing; }
.title { grid-column: 2; min-width: 0; text-align: center; font-weight: 650; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.controls { grid-column: 3; display: flex; justify-content: flex-end; gap: 4px; }
.star { color: #b0892f; margin: 0 3px; }
.sub { font-weight: 500; color: #6b6873; }
.ctl {
  all: unset; box-sizing: border-box; width: 26px; height: 26px; display: grid; place-items: center;
  border-radius: 7px; cursor: pointer; color: #55525c; font-size: 15px; line-height: 1;
}
.ctl:hover { background: rgba(0,0,0,.07); }
.ctl:focus-visible { outline: 2px solid #6b5cff; outline-offset: 1px; }
iframe { flex: 1; width: 100%; border: 0; background: #0d0d0f; color-scheme: normal; }
.fallback {
  position: absolute; inset: 38px 0 0 0; display: none; flex-direction: column; align-items: center;
  justify-content: center; gap: 14px; padding: 24px; text-align: center; color: #e9e8ee; background: #0d0d0f;
}
.fallback.show { display: flex; }
.fallback button {
  all: unset; cursor: pointer; padding: 8px 14px; border-radius: 9px; background: #f2efe6; color: #1f1b24;
  font-weight: 600;
}
@media (prefers-color-scheme: dark) {
  .bar { background: linear-gradient(#2d2d32, #232327); color: #ecebf0; border-bottom-color: rgba(255,255,255,.08); }
  .sub { color: #9d9aa6; }
  .ctl { color: #c3c0ca; }
  .ctl:hover { background: rgba(255,255,255,.09); }
}
@media (max-width: 480px) { .panel { width: calc(100vw - 16px); left: 8px; } }
`;

type Send = (msg: AynamMessage) => void;

/**
 * Sayfanın sol altında açılan yüzer deneme penceresinin kabuğu.
 * Kamera ve motor bu kabuğun içindeki extension-origin iframe'de (tryon.html) çalışır;
 * böylece kamera izni siteye değil Aynam'a ait olur.
 */
export class TryOnPopup {
  readonly sid = crypto.randomUUID();
  private host: HTMLElement | null = null;
  private panel!: HTMLDivElement;
  private bar!: HTMLDivElement;
  private iframe!: HTMLIFrameElement;
  private fallback!: HTMLDivElement;
  private minBtn!: HTMLButtonElement;
  private minimized = false;
  private readyTimer: ReturnType<typeof setTimeout> | undefined;
  private selection: GarmentSelection | null = null;
  private position: Point | null = null;

  constructor(
    private readonly tryonUrl: string,
    private readonly send: Send,
  ) {}

  isOpen(): boolean {
    return Boolean(this.host?.isConnected);
  }

  open(selection: GarmentSelection): void {
    this.selection = selection;
    if (this.isOpen()) {
      this.send({ type: 'tryon-select', sid: this.sid, selection });
      if (this.minimized) this.setMinimized(false);
      return;
    }
    this.build(selection);
  }

  /** Background/deneme sayfasından gelen mesajlar. */
  handleMessage(msg: AynamMessage): void {
    if (!('sid' in msg) || msg.sid !== this.sid) return;
    if (msg.type === 'tryon-ready') {
      clearTimeout(this.readyTimer);
      this.fallback.classList.remove('show');
    } else if (msg.type === 'tryon-moved-to-window') {
      this.close();
    }
  }

  close(): void {
    clearTimeout(this.readyTimer);
    // iframe'in belgesi yok edilince kamera akışı da durur (tryon sayfası ayrıca pagehide'da durdurur).
    this.host?.remove();
    this.host = null;
    this.minimized = false;
    window.removeEventListener('resize', this.onResize);
  }

  private build(selection: GarmentSelection): void {
    const host = document.createElement(POPUP_TAG);
    const root = host.attachShadow({ mode: 'closed' });
    const style = document.createElement('style');
    style.textContent = STYLE;

    const panel = document.createElement('div');
    panel.className = 'panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', `Aynam ${t('popupTitle')}`);

    const bar = document.createElement('div');
    bar.className = 'bar';
    const title = document.createElement('div');
    title.className = 'title';
    title.append('Aynam');
    const star = document.createElement('span');
    star.className = 'star';
    star.textContent = '✦';
    const sub = document.createElement('span');
    sub.className = 'sub';
    sub.textContent = t('popupTitle');
    title.append(star, sub);

    const minBtn = this.control('–', t('minimize'), () => this.setMinimized(!this.minimized));
    const closeBtn = this.control('×', t('close'), () => this.close());
    const controls = document.createElement('div');
    controls.className = 'controls';
    controls.append(minBtn, closeBtn);
    bar.append(title, controls);

    const iframe = document.createElement('iframe');
    iframe.allow = 'camera';
    iframe.title = `Aynam ${t('popupTitle')}`;
    iframe.src = this.tryonUrl + tryonHash(this.sid, selection);

    const fallback = document.createElement('div');
    fallback.className = 'fallback';
    const msg = document.createElement('div');
    msg.textContent = t('frameBlocked');
    const openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.textContent = t('openWindow');
    openBtn.addEventListener('click', () => {
      if (this.selection) {
        this.send({ type: 'open-tryon-window', sid: this.sid, selection: this.selection });
      }
    });
    fallback.append(msg, openBtn);

    panel.append(bar, iframe, fallback);
    root.append(style, panel);
    // Sayfanın klavye/fare olaylarına karışmasın.
    for (const type of ['keydown', 'keyup', 'keypress', 'wheel'] as const) {
      host.addEventListener(type, (e) => e.stopPropagation());
    }
    document.documentElement.append(host);

    Object.assign(this, { host, panel, bar, iframe, fallback, minBtn });
    this.enableDrag();
    void this.restorePosition();
    window.addEventListener('resize', this.onResize);
    // iframe sitenin güvenlik kuralları yüzünden yüklenemezse yedek göster.
    this.readyTimer = setTimeout(() => this.fallback.classList.add('show'), READY_TIMEOUT_MS);
  }

  private control(label: string, aria: string, onClick: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ctl';
    b.textContent = label;
    b.title = aria;
    b.setAttribute('aria-label', aria);
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      onClick();
    });
    return b;
  }

  private setMinimized(min: boolean): void {
    this.minimized = min;
    this.panel.classList.toggle('min', min);
    this.minBtn.textContent = min ? '□' : '–';
    this.minBtn.title = min ? t('restore') : t('minimize');
    this.minBtn.setAttribute('aria-label', this.minBtn.title);
    this.send({ type: 'tryon-visibility', sid: this.sid, visible: !min });
    if (this.position) this.applyPosition(this.position);
  }

  private enableDrag(): void {
    let start: { px: number; py: number; x: number; y: number } | null = null;
    this.bar.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const r = this.panel.getBoundingClientRect();
      start = { px: e.clientX, py: e.clientY, x: r.left, y: r.top };
      this.bar.setPointerCapture(e.pointerId);
      this.bar.classList.add('dragging');
      e.preventDefault();
    });
    this.bar.addEventListener('pointermove', (e) => {
      if (!start) return;
      this.applyPosition({ x: start.x + e.clientX - start.px, y: start.y + e.clientY - start.py });
    });
    const end = (e: PointerEvent) => {
      if (!start) return;
      start = null;
      this.bar.classList.remove('dragging');
      if (this.bar.hasPointerCapture(e.pointerId)) this.bar.releasePointerCapture(e.pointerId);
      if (this.position) void this.savePosition(this.position);
    };
    this.bar.addEventListener('pointerup', end);
    this.bar.addEventListener('pointercancel', end);
  }

  private applyPosition(pos: Point): void {
    const r = this.panel.getBoundingClientRect();
    const p = clampToViewport(
      pos,
      { width: r.width, height: r.height },
      { width: window.innerWidth, height: window.innerHeight },
    );
    this.position = p;
    Object.assign(this.panel.style, { left: `${p.x}px`, top: `${p.y}px`, bottom: 'auto' });
  }

  private onResize = () => {
    if (this.position) this.applyPosition(this.position);
  };

  private async restorePosition(): Promise<void> {
    try {
      const saved = (await browser.storage.local.get(POS_KEY))[POS_KEY] as Point | undefined;
      if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') {
        this.applyPosition(saved);
      }
    } catch {
      // Konum hatırlanamazsa varsayılan sol alt köşe kullanılır.
    }
  }

  private async savePosition(pos: Point): Promise<void> {
    try {
      await browser.storage.local.set({ [POS_KEY]: pos });
    } catch {
      // önemsiz
    }
  }
}
