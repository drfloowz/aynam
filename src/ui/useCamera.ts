import { useCallback, useEffect, useRef, useState } from 'react';
import {
  cameraAllowedByPolicy,
  cameraErrorStatus,
  cameraPermission,
  stopStream,
  type CameraStatus,
} from './camera';

export interface UseCamera {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  status: CameraStatus;
  retry: () => void;
}

/**
 * `active` true iken kamerayı açar; false olduğunda, bileşen kaldırıldığında
 * ya da sayfa kapanırken (pagehide) akışı tamamen durdurur (kamera ışığı söner).
 */
export function useCamera(active: boolean, deviceId?: string): UseCamera {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [status, setStatus] = useState<CameraStatus>('idle');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;

    const stopAll = () => {
      cancelled = true;
      stopStream(stream);
      stream = null;
      if (videoRef.current) videoRef.current.srcObject = null;
    };

    const start = async () => {
      if (!active) {
        setStatus('idle');
        return;
      }
      if (!cameraAllowedByPolicy()) {
        // Site sayfa içinde kamerayı yasaklıyor: istemeye çalışmak yalnızca konsol hatası üretir.
        setStatus('blocked');
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus('notfound');
        return;
      }
      setStatus('requesting');
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            width: { ideal: 1280 },
            height: { ideal: 720 },
            frameRate: { ideal: 30 },
            ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: 'user' }),
          },
        });
        if (cancelled) {
          stopStream(s);
          return;
        }
        stream = s;
        s.getVideoTracks()[0]?.addEventListener('ended', () => {
          if (!cancelled) setStatus('notfound'); // kamera çıkarıldı
        });
        const video = videoRef.current;
        if (video) {
          video.srcObject = s;
          await video.play().catch(() => undefined);
        }
        if (!cancelled) setStatus('live');
      } catch (err) {
        if (!cancelled) setStatus(cameraErrorStatus(err, await cameraPermission()));
      }
    };

    void start();
    window.addEventListener('pagehide', stopAll);
    return () => {
      window.removeEventListener('pagehide', stopAll);
      stopAll();
    };
  }, [active, deviceId, attempt]);

  // İzin ayrı pencerede verilince otomatik yeniden dene.
  useEffect(() => {
    let perm: PermissionStatus | undefined;
    navigator.permissions
      ?.query({ name: 'camera' as PermissionName })
      .then((p) => {
        perm = p;
        p.onchange = () => {
          if (p.state === 'granted') setAttempt((a) => a + 1);
        };
      })
      .catch(() => undefined);
    return () => {
      if (perm) perm.onchange = null;
    };
  }, []);

  const retry = useCallback(() => setAttempt((a) => a + 1), []);
  return { videoRef, status, retry };
}
