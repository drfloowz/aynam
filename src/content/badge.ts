import type { BadgeCorner, Candidate } from '@/detectors/types';

export const BADGE_TAG = 'aynam-badge';
const INSET = 8;
const COMPACT_BELOW = 170;

export const DEFAULT_CORNERS: BadgeCorner[] = [
  'top-left',
  'bottom-left',
  'top-right',
  'bottom-right',
];

const STYLE = `
:host { all: initial; position: absolute; z-index: 4; display: block; pointer-events: auto; }
button {
  all: unset; box-sizing: border-box; display: inline-flex; align-items: center; gap: 5px;
  padding: 5px 9px 5px 7px; border-radius: 8px;
  background: rgba(255,255,255,.84); -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px);
  box-shadow: 0 1px 3px rgba(0,0,0,.18), 0 0 0 .5px rgba(0,0,0,.08);
  font: 600 11.5px/1.2 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  color: #1f1b24; cursor: pointer; white-space: nowrap; letter-spacing: .01em;
  transition: transform .12s ease, background .12s ease;
}
button:hover { background: rgba(255,255,255,.97); transform: translateY(-1px); }
button:active { transform: scale(.97); }
button:focus-visible { outline: 2px solid #6b5cff; outline-offset: 2px; }
.star { font-size: 12px; color: #b0892f; }
:host([compact]) button { padding: 5px 7px; }
:host([compact]) .label { display: none; }
`;

// Rozete tıklama, ürün kartının linkine/karuseline geçmesin.
const SWALLOWED_EVENTS = [
  'pointerdown',
  'pointerup',
  'mousedown',
  'mouseup',
  'touchstart',
  'touchend',
  'dblclick',
] as const;

/** Rozeti konumlandırmak için görselin "containing block"u. */
function containerFor(img: HTMLImageElement): HTMLElement | null {
  const op = img.offsetParent;
  if (op instanceof HTMLElement) return op;
  return img.ownerDocument.body;
}

/** Eleman ekranda gerçekten bir şey çiziyor mu (metin, arka plan, görsel, ikon)? */
function isVisible(el: Element): boolean {
  if (/^(IMG|SVG|VIDEO|CANVAS|PICTURE)$/i.test(el.tagName)) return true;
  for (const n of el.childNodes) {
    if (n.nodeType === Node.TEXT_NODE && n.textContent?.trim()) return true;
  }
  const cs = el.ownerDocument.defaultView?.getComputedStyle(el);
  if (!cs || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
  if (cs.backgroundImage !== 'none') return true;
  const bg = cs.backgroundColor;
  return bg !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(bg);
}

export class Badge {
  readonly host: HTMLElement;
  private container: HTMLElement | null = null;
  private corner: BadgeCorner;
  private cornerChecked = false;

  constructor(
    public candidate: Candidate,
    label: string,
    onSelect: (c: Candidate) => void,
    private readonly corners: BadgeCorner[] = DEFAULT_CORNERS,
  ) {
    this.corner = corners[0] ?? 'top-left';
    const doc = candidate.img.ownerDocument;
    this.host = doc.createElement(BADGE_TAG);
    const root = this.host.attachShadow({ mode: 'closed' });
    const style = doc.createElement('style');
    style.textContent = STYLE;
    const button = doc.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', `Aynam: ${label}`);
    const star = doc.createElement('span');
    star.className = 'star';
    star.textContent = '✦';
    const text = doc.createElement('span');
    text.className = 'label';
    text.textContent = label;
    button.title = label;
    button.append(star, text);
    root.append(style, button);

    for (const type of SWALLOWED_EVENTS) {
      this.host.addEventListener(type, (e) => e.stopPropagation());
    }
    this.host.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onSelect(this.candidate);
    });
  }

  get img(): HTMLImageElement {
    return this.candidate.img;
  }

  /** Rozeti DOM'a ekler (ya da site yeniden çizdiyse tekrar ekler). */
  attach(): boolean {
    const container = containerFor(this.img);
    if (!container) return false;
    if (this.container !== container || !this.host.isConnected) {
      container.appendChild(this.host);
      this.container = container;
    }
    this.reposition();
    return true;
  }

  reposition(): void {
    const container = this.container;
    if (!container || !this.img.isConnected) return;
    const doc = this.img.ownerDocument;
    const win = doc.defaultView;
    const imgRect = this.img.getBoundingClientRect();
    if (imgRect.width === 0 || imgRect.height === 0) {
      this.host.style.display = 'none';
      return;
    }
    this.host.style.display = 'block';
    // Dar görsellerde yalnızca ✦ göster.
    this.host.toggleAttribute('compact', imgRect.width < COMPACT_BELOW);

    // body statikse mutlak konum belgenin başlangıç bloğuna göre hesaplanır.
    const bodyStatic =
      container === doc.body && win?.getComputedStyle(container).position === 'static';
    const ref = bodyStatic ? doc.documentElement : container;
    const refRect = ref.getBoundingClientRect();
    const offX = imgRect.left - refRect.left - ref.clientLeft + (bodyStatic ? 0 : ref.scrollLeft);
    const offY = imgRect.top - refRect.top - ref.clientTop + (bodyStatic ? 0 : ref.scrollTop);

    const hostW = this.host.offsetWidth || 100;
    const hostH = this.host.offsetHeight || 24;
    const left = this.corner.endsWith('left') ? offX + INSET : offX + imgRect.width - hostW - INSET;
    const top = this.corner.startsWith('top')
      ? offY + INSET
      : offY + imgRect.height - hostH - INSET;
    this.host.style.left = `${Math.round(left)}px`;
    this.host.style.top = `${Math.round(top)}px`;
  }

  /**
   * Rozetin sitenin kendi etiketlerini (indirim, "çok satan" vb.) kapatıp kapatmadığını
   * kontrol eder; kapatıyorsa sıradaki köşeye geçer. Rozet alanı ekranda değilse karar
   * ertelenir ve görsel tekrar görünür olduğunda yeniden denenir.
   */
  avoidCollisions(): void {
    if (this.cornerChecked || !this.host.isConnected) return;
    const imgRect = this.img.getBoundingClientRect();
    const imgArea = imgRect.width * imgRect.height;
    const previous = this.corner;
    for (const corner of this.corners) {
      this.corner = corner;
      this.reposition();
      const r = this.host.getBoundingClientRect();
      if (!this.inViewport(r)) {
        this.corner = previous;
        this.reposition();
        return;
      }
      if (!this.collides(r, imgArea)) {
        this.cornerChecked = true;
        return;
      }
    }
    this.cornerChecked = true;
    this.corner = this.corners[0] ?? 'top-left';
    this.reposition();
  }

  private inViewport(r: DOMRect): boolean {
    const de = this.img.ownerDocument.documentElement;
    return r.top >= 0 && r.left >= 0 && r.bottom <= de.clientHeight && r.right <= de.clientWidth;
  }

  private collides(r: DOMRect, imgArea: number): boolean {
    const doc = this.img.ownerDocument;
    const points: Array<[number, number]> = [
      [r.left + 3, r.top + 3],
      [r.right - 3, r.top + 3],
      [r.left + 3, r.bottom - 3],
      [r.right - 3, r.bottom - 3],
      [r.left + r.width / 2, r.top + r.height / 2],
    ];
    for (const [x, y] of points) {
      for (const el of doc.elementsFromPoint(x, y)) {
        if (el === this.host || this.host.contains(el)) continue;
        // Görsele (ya da onu saran kutuya) ulaştık: bu noktada başka bir şey yok.
        if (el === this.img || el.contains(this.img) || el.tagName === 'PICTURE') break;
        if (!isVisible(el)) continue; // şeffaf hover/link katmanları
        const br = el.getBoundingClientRect();
        // Görselin tamamını kaplayan katmanlar (gradyan vb.) çakışma sayılmaz.
        if (br.width * br.height < imgArea * 0.4) return true;
        break;
      }
    }
    return false;
  }

  destroy(): void {
    this.host.remove();
    this.container = null;
  }
}
