import { evaluateImage } from '@/detectors/generic';
import { readPageContext, type PageContext } from '@/detectors/pageContext';
import type { Candidate, SiteAdapter } from '@/detectors/types';
import { Badge, BADGE_TAG } from './badge';

const SCAN_DEBOUNCE_MS = 300;

export interface ScannerOptions {
  adapter?: SiteAdapter;
  label: string;
  onSelect: (c: Candidate) => void;
}

/**
 * Sayfadaki görselleri izler: yeni eklenenleri (sonsuz kaydırma, SPA) yakalar,
 * yalnızca görünür olanları değerlendirir ve rozet ekler/kaldırır.
 */
export class Scanner {
  private seen = new WeakSet<HTMLImageElement>();
  private visible = new Set<HTMLImageElement>();
  private badges = new Map<HTMLImageElement, Badge>();
  private waitingLoad = new WeakSet<HTMLImageElement>();
  private ctx: PageContext;
  private io: IntersectionObserver;
  private mo: MutationObserver;
  private ro: ResizeObserver;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private changedImgs = new Set<HTMLImageElement>();

  constructor(
    private readonly doc: Document,
    private readonly opts: ScannerOptions,
  ) {
    this.ctx = readPageContext(doc);
    this.io = new IntersectionObserver((entries) => this.onIntersect(entries), {
      rootMargin: '200px',
      threshold: [0, 0.25, 0.5, 0.75, 1],
    });
    this.mo = new MutationObserver((records) => this.onMutations(records));
    this.ro = new ResizeObserver((entries) => {
      for (const e of entries) this.badges.get(e.target as HTMLImageElement)?.reposition();
    });
  }

  start(): void {
    this.observeNewImages();
    this.mo.observe(this.doc.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['src', 'srcset'],
    });
    this.doc.defaultView?.addEventListener('resize', this.onResize, { passive: true });
  }

  stop(): void {
    clearTimeout(this.timer);
    this.io.disconnect();
    this.mo.disconnect();
    this.ro.disconnect();
    this.doc.defaultView?.removeEventListener('resize', this.onResize);
    for (const b of this.badges.values()) b.destroy();
    this.badges.clear();
    this.visible.clear();
  }

  get badgeCount(): number {
    return this.badges.size;
  }

  private onResize = () => {
    for (const b of this.badges.values()) b.reposition();
  };

  private observeNewImages(): void {
    for (const img of this.doc.getElementsByTagName('img')) {
      if (this.seen.has(img)) continue;
      this.seen.add(img);
      this.io.observe(img);
    }
  }

  private onMutations(records: MutationRecord[]): void {
    let relevant = false;
    for (const r of records) {
      if (r.type === 'attributes') {
        if (r.target instanceof HTMLImageElement) {
          this.changedImgs.add(r.target);
          relevant = true;
        }
        continue;
      }
      // Kendi rozetlerimizin eklenip çıkarılmasını yok say.
      for (const n of [...r.addedNodes, ...r.removedNodes]) {
        if (n.nodeType === Node.ELEMENT_NODE && (n as Element).localName !== BADGE_TAG) {
          relevant = true;
          break;
        }
      }
    }
    if (!relevant) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.rescan(), SCAN_DEBOUNCE_MS);
  }

  private rescan(): void {
    if (this.doc.location.href !== this.ctx.url) {
      // SPA içinde sayfa değişti: bağlamı yenile, görünenleri yeniden değerlendir.
      this.ctx = readPageContext(this.doc);
      for (const img of this.visible) this.changedImgs.add(img);
    }
    for (const [img, badge] of this.badges) {
      if (!img.isConnected) {
        this.removeBadge(img);
      } else if (!badge.host.isConnected) {
        badge.attach();
      }
    }
    for (const img of this.visible) if (!img.isConnected) this.visible.delete(img);

    this.observeNewImages();
    // Görünen ama henüz kabul edilmemiş görseller (fiyat sonradan yüklenmiş olabilir)
    // ve kaynağı değişen görseller yeniden değerlendirilir.
    for (const img of this.visible) if (!this.badges.has(img)) this.changedImgs.add(img);
    for (const img of this.changedImgs) if (this.visible.has(img)) this.evaluate(img);
    this.changedImgs.clear();
  }

  private onIntersect(entries: IntersectionObserverEntry[]): void {
    for (const e of entries) {
      const img = e.target as HTMLImageElement;
      if (!e.isIntersecting) {
        this.visible.delete(img);
        continue;
      }
      const wasVisible = this.visible.has(img);
      this.visible.add(img);
      if (!wasVisible) this.evaluate(img);
      this.badges.get(img)?.avoidCollisions();
    }
  }

  private evaluate(img: HTMLImageElement): void {
    if (!img.isConnected) return;
    const res = evaluateImage(img, this.ctx, { adapter: this.opts.adapter });
    const existing = this.badges.get(img);
    if (res.ok) {
      if (existing) {
        existing.candidate = res.candidate;
        existing.reposition();
      } else {
        const badge = new Badge(
          res.candidate,
          this.opts.label,
          this.opts.onSelect,
          this.opts.adapter?.corners,
        );
        if (badge.attach()) {
          this.badges.set(img, badge);
          this.ro.observe(img);
        }
      }
      return;
    }
    if (existing) this.removeBadge(img);
    // Henüz yüklenmemiş görseller yüklenince tekrar denensin.
    if ((res.reason === 'too-small' || res.reason === 'no-url') && !this.waitingLoad.has(img)) {
      this.waitingLoad.add(img);
      img.addEventListener(
        'load',
        () => {
          this.waitingLoad.delete(img);
          if (this.visible.has(img)) this.evaluate(img);
        },
        { once: true },
      );
    }
  }

  private removeBadge(img: HTMLImageElement): void {
    this.badges.get(img)?.destroy();
    this.badges.delete(img);
    this.ro.unobserve(img);
  }
}
