import { affineFromTriangles, compose, type Affine } from './geometry';
import { Framer } from './framing';
import type { Anchors } from './garmentFit';
import type { Garment } from './garmentImage';

/**
 * Canvas 2D renderer: video karesini "cover" ile çizer, kıyafeti vücut dayanaklarına
 * afin dönüşümle oturtur. (Faz 4'te WebGL + mesh warp + maske katmanlama gelecek.)
 */
export class Renderer {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly framer = new Framer();
  /** Son karede kullanılan video→canvas dönüşümü (ör. "çok yakın" kontrolü için). */
  view: Affine = [1, 0, 0, 1, 0, 0];

  constructor(private readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
    if (!ctx) throw new Error('Canvas 2D desteklenmiyor');
    this.ctx = ctx;
  }

  /** Canvas'ı görünen boyutuna (DPR ile, en fazla 2x) eşitler. */
  resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(this.canvas.clientWidth * dpr);
    const h = Math.round(this.canvas.clientHeight * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  /**
   * @param body yumuşatılmış vücut dayanakları (video px) ya da null
   * @param t saniye (kadraj yumuşatması için)
   */
  draw(
    video: HTMLVideoElement,
    body: Anchors | null,
    garment: Garment | null,
    t: number,
    debug = false,
  ): void {
    const { ctx, canvas } = this;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    if (!vw || !vh) return;
    const view = this.framer.update(body, t, vw, vh, canvas.width, canvas.height);
    this.view = view;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(...view);
    ctx.drawImage(video, 0, 0, vw, vh);

    if (body && garment) {
      const g = garment.anchors;
      const fit = affineFromTriangles(
        [g.leftShoulder, g.rightShoulder, g.hipCenter],
        [body.leftShoulder, body.rightShoulder, body.hipCenter],
      );
      if (fit) {
        // Kıyafet yalnızca gerçek kamera görüntüsünün içinde görünsün (bulanık kenarlara taşmasın).
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, vw, vh);
        ctx.clip();
        this.drawGarment(garment, compose(view, fit));
        ctx.restore();
      }
    }
    if (body && debug) this.drawAnchors(body, view);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  private drawAnchors(a: Anchors, view: Affine): void {
    const { ctx } = this;
    ctx.setTransform(...view);
    const r = 6 / view[0];
    for (const [p, color] of [
      [a.leftShoulder, '#f43f5e'],
      [a.rightShoulder, '#22d3ee'],
      [a.hipCenter, '#facc15'],
    ] as const) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }
  }

  private drawGarment(garment: Garment, m: Affine): void {
    const { ctx } = this;
    ctx.save();
    ctx.setTransform(...m);
    if (garment.clip) {
      const c = garment.clip;
      ctx.beginPath();
      ctx.roundRect(c.x, c.y, c.w, c.h, Math.min(c.w, c.h) * 0.12);
      ctx.clip();
    }
    ctx.globalAlpha = 0.94;
    ctx.drawImage(garment.bitmap, 0, 0);
    ctx.restore();
  }
}
