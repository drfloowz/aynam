import { useEffect, useRef, useState } from 'react';
import { FpsMeter } from '@/engine/fps';
import {
  anchorsFromLandmarks,
  flattenAnchors,
  torsoRatioOf,
  unflattenAnchors,
  type Anchors,
} from '@/engine/garmentFit';
import { loadGarment, type Garment } from '@/engine/garmentImage';
import { VideoPose } from '@/engine/pose';
import { Renderer } from '@/engine/renderer';
import { isTooClose } from '@/engine/framing';
import { VectorSmoother } from '@/engine/smoothing';

export type ModelStatus = 'loading' | 'ready' | 'error';
export type GarmentStatus = 'none' | 'loading' | 'ready' | 'error';
export type BodyStatus = 'unknown' | 'tracking' | 'too-close' | 'no-body';

/** Kişi bu süreden uzun görünmezse "vücut algılanamadı" gösterilir. */
const NO_BODY_AFTER_MS = 700;

export function useTryOn(
  videoRef: React.RefObject<HTMLVideoElement | null>,
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  live: boolean,
  garmentUrl: string | null,
  debug: boolean,
) {
  const [model, setModel] = useState<ModelStatus>('loading');
  // Son yüklenen görselin adresi ve sonucu; durum bundan türetilir (effect içinde senkron setState yok).
  const [loaded, setLoaded] = useState<{
    url: string;
    ok: boolean;
    source?: Garment['source'];
  } | null>(null);
  const garmentStatus: GarmentStatus = !garmentUrl
    ? 'none'
    : loaded?.url !== garmentUrl
      ? 'loading'
      : loaded.ok
        ? 'ready'
        : 'error';
  const [body, setBody] = useState<BodyStatus>('unknown');
  const [fps, setFps] = useState(0);
  const poseRef = useRef<VideoPose | null>(null);
  const garmentRef = useRef<Garment | null>(null);

  // Pose modeli bir kez yüklenir.
  useEffect(() => {
    let disposed = false;
    VideoPose.create()
      .then((p) => {
        if (disposed) return p.close();
        poseRef.current = p;
        setModel('ready');
      })
      .catch(() => !disposed && setModel('error'));
    return () => {
      disposed = true;
      poseRef.current?.close();
      poseRef.current = null;
    };
  }, []);

  // Ürün görseli: indir, mankenin pozundan dayanakları çıkar.
  useEffect(() => {
    if (!garmentUrl) return;
    const ac = new AbortController();
    loadGarment(garmentUrl, ac.signal)
      .then((g) => {
        if (ac.signal.aborted) return g.bitmap.close();
        garmentRef.current?.bitmap.close();
        garmentRef.current = g;
        setLoaded({ url: garmentUrl, ok: true, source: g.source });
      })
      .catch(() => {
        if (ac.signal.aborted) return;
        garmentRef.current?.bitmap.close();
        garmentRef.current = null; // eski ürün yanlışlıkla gösterilmesin
        setLoaded({ url: garmentUrl, ok: false });
      });
    return () => ac.abort();
  }, [garmentUrl]);

  // Render döngüsü: kamera açıkken her video karesinde pose → yumuşatma → çizim.
  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!live || !video || !canvas) return;

    const renderer = new Renderer(canvas);
    const smoother = new VectorSmoother(6);
    const meter = new FpsMeter();
    const ro = new ResizeObserver(() => renderer.resize());
    ro.observe(canvas);
    renderer.resize();

    const hasRvfc = 'requestVideoFrameCallback' in video;
    let stopped = false;
    let handle = 0;
    let lastSeen = performance.now();
    let bodyState: BodyStatus = 'unknown';
    let lastFpsUpdate = 0;

    const frame = (now: number) => {
      if (stopped) return;
      let anchors: Anchors | null = null;
      const pose = poseRef.current;
      if (pose && video.videoWidth) {
        try {
          const lms = pose.detect(video, now);
          const g = garmentRef.current;
          const found = lms
            ? anchorsFromLandmarks(
                lms,
                video.videoWidth,
                video.videoHeight,
                g ? torsoRatioOf(g.anchors) : undefined,
              )
            : null;
          if (found) {
            anchors = unflattenAnchors(smoother.filter(flattenAnchors(found.anchors), now / 1000));
            lastSeen = now;
          } else if (now - lastSeen > 400) {
            smoother.reset(); // kişi geri gelince eski konumdan kaymasın
          }
        } catch {
          // Tek karelik hata döngüyü durdurmasın.
        }
      }
      renderer.draw(video, anchors, garmentRef.current, now / 1000, debug);

      const next: BodyStatus = anchors
        ? isTooClose(anchors, renderer.view, canvas.width, canvas.height)
          ? 'too-close'
          : 'tracking'
        : pose && now - lastSeen > NO_BODY_AFTER_MS
          ? 'no-body'
          : bodyState;
      if (next !== bodyState) {
        bodyState = next;
        setBody(next);
      }
      meter.tick(now);
      if (now - lastFpsUpdate > 500) {
        lastFpsUpdate = now;
        setFps(Math.round(meter.fps));
      }
      schedule();
    };

    const schedule = () => {
      // requestVideoFrameCallback: her yeni kamera karesinde bir kez çalışır (gereksiz iş yok).
      handle = hasRvfc ? video.requestVideoFrameCallback(frame) : requestAnimationFrame(frame);
    };
    schedule();

    return () => {
      stopped = true;
      ro.disconnect();
      if (hasRvfc) video.cancelVideoFrameCallback(handle);
      else cancelAnimationFrame(handle);
    };
  }, [live, videoRef, canvasRef, debug]);

  const garmentSource = garmentStatus === 'ready' ? loaded?.source : undefined;
  return { model, garmentStatus, garmentSource, body, fps };
}
