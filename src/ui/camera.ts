export type CameraStatus =
  | 'idle'
  | 'requesting'
  | 'live'
  | 'needs-permission'
  | 'denied'
  | 'blocked'
  | 'notfound'
  | 'busy'
  | 'error';

export type PermissionStateLike = 'granted' | 'denied' | 'prompt' | 'unknown';

/** getUserMedia hatasını kullanıcıya gösterilecek duruma çevirir. */
export function cameraErrorStatus(err: unknown, permission: PermissionStateLike): CameraStatus {
  const name = err instanceof Error || err instanceof DOMException ? err.name : '';
  const message = err instanceof Error || err instanceof DOMException ? err.message : String(err);
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      // Sayfanın Permissions-Policy'si iframe'de kamerayı yasaklıyor.
      if (/permissions? policy|feature policy/i.test(message)) return 'blocked';
      if (permission === 'denied') return 'denied';
      // Sayfa içine gömülü çerçevede izin istemi gösterilemedi: izni ayrı pencerede iste.
      return 'needs-permission';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
    case 'OverconstrainedError':
      return 'notfound';
    case 'NotReadableError':
    case 'TrackStartError':
    case 'AbortError':
      return 'busy';
    default:
      return 'error';
  }
}

export async function cameraPermission(): Promise<PermissionStateLike> {
  try {
    const s = await navigator.permissions.query({ name: 'camera' as PermissionName });
    return s.state;
  } catch {
    return 'unknown';
  }
}

export function stopStream(stream: MediaStream | null | undefined): void {
  stream?.getTracks().forEach((t) => t.stop());
}

interface FeaturePolicyLike {
  allowsFeature(feature: string): boolean;
}

/**
 * Bu belge (ör. sayfaya gömülü deneme çerçevesi) kamerayı kullanabilir mi?
 * Bazı siteler `Permissions-Policy: camera=()` gönderir; bu durumda getUserMedia yalnızca
 * "Permission denied" der ve gerçek izin reddinden ayırt edilemez. Önceden kontrol ediyoruz.
 */
export function cameraAllowedByPolicy(doc: Document = document): boolean {
  const fp = (doc as unknown as { featurePolicy?: FeaturePolicyLike }).featurePolicy;
  try {
    return fp ? fp.allowsFeature('camera') : true;
  } catch {
    return true;
  }
}
