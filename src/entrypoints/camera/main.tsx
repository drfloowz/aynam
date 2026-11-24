import { useState } from 'react';
import '@/ui/styles.css';
import { mount } from '@/ui/mount';
import { t } from '@/shared/i18n';
import { cameraErrorStatus, cameraPermission, stopStream, type CameraStatus } from '@/ui/camera';

/**
 * Kamera iznini Aynam adına (extension origin) almak için küçük sayfa.
 * Sayfa içine gömülü deneme penceresi izin istemi gösteremezse bu pencere açılır.
 * Kamera yalnızca izin için bir an açılır ve hemen kapatılır.
 */
function CameraPermission() {
  const [status, setStatus] = useState<CameraStatus | 'granted'>('idle');

  const request = async () => {
    setStatus('requesting');
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      stopStream(s);
      setStatus('granted');
      setTimeout(() => window.close(), 1200);
    } catch (err) {
      setStatus(cameraErrorStatus(err, await cameraPermission()));
    }
  };

  const error =
    status === 'denied'
      ? t('camDenied')
      : status === 'notfound'
        ? t('camNotFound')
        : status === 'busy'
          ? t('camBusy')
          : status === 'error' || status === 'needs-permission' || status === 'blocked'
            ? t('camError')
            : null;

  return (
    <main className="flex min-h-screen flex-col justify-center gap-4 bg-white p-8 font-sans text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
      <h1 className="text-xl font-semibold">
        Aynam <span className="text-[#b0892f]">✦</span> {t('permTitle')}
      </h1>
      <p className="text-sm text-neutral-600 dark:text-neutral-400">{t('permBody')}</p>
      {status === 'granted' ? (
        <p className="text-sm font-medium text-emerald-600">{t('permGranted')}</p>
      ) : (
        <button
          type="button"
          onClick={request}
          disabled={status === 'requesting'}
          className="w-fit rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 dark:bg-white dark:text-neutral-900"
        >
          {t('camGrant')}
        </button>
      )}
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
    </main>
  );
}

mount(<CameraPermission />);
