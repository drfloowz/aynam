import { FilesetResolver, PoseLandmarker, type NormalizedLandmark } from '@mediapipe/tasks-vision';

import { quietMediapipeLogs } from './quietLogs';

export type Landmarks = NormalizedLandmark[];

let filesetPromise: ReturnType<typeof FilesetResolver.forVisionTasks> | null = null;

/** WASM dosyaları ve model uzantı paketinden yüklenir (uzaktan indirme yok). */
function fileset() {
  quietMediapipeLogs();
  filesetPromise ??= FilesetResolver.forVisionTasks(
    browser.runtime.getURL('/mediapipe/vision_wasm_internal.js').replace(/\/[^/]+$/, ''),
  );
  return filesetPromise;
}

const MODEL_URL = () => browser.runtime.getURL('/models/pose_landmarker_lite.task');

async function create(runningMode: 'VIDEO' | 'IMAGE'): Promise<PoseLandmarker> {
  const fs = await fileset();
  const opts = (delegate: 'GPU' | 'CPU') => ({
    baseOptions: { modelAssetPath: MODEL_URL(), delegate },
    runningMode,
    numPoses: 1,
    minPoseDetectionConfidence: 0.5,
    minPosePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
  try {
    return await PoseLandmarker.createFromOptions(fs, opts('GPU'));
  } catch {
    // WebGL2 yoksa ya da GPU başlatılamazsa CPU'ya düş.
    return PoseLandmarker.createFromOptions(fs, opts('CPU'));
  }
}

/** Canlı video için pose takibi. */
export class VideoPose {
  private constructor(private readonly lm: PoseLandmarker) {}
  private lastTs = 0;

  static async create(): Promise<VideoPose> {
    return new VideoPose(await create('VIDEO'));
  }

  /** @returns ilk kişinin 33 landmark'ı ya da null */
  detect(source: HTMLVideoElement, timestampMs: number): Landmarks | null {
    // MediaPipe zaman damgalarının kesin artan olmasını ister.
    const ts = Math.max(timestampMs, this.lastTs + 1);
    this.lastTs = ts;
    const res = this.lm.detectForVideo(source, ts);
    return res.landmarks[0] ?? null;
  }

  close(): void {
    this.lm.close();
  }
}

let imagePose: Promise<PoseLandmarker> | null = null;

/** Ürün fotoğrafındaki mankenin pozunu bulur (kıyafetin dayanak noktaları için). */
export async function detectImagePose(image: ImageBitmap): Promise<Landmarks | null> {
  imagePose ??= create('IMAGE');
  const lm = await imagePose;
  return lm.detect(image).landmarks[0] ?? null;
}
