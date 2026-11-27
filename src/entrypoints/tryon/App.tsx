import { useEffect, useRef, useState } from 'react';
import { t, type MessageKey } from '@/shared/i18n';
import { parseTryonHash, type AynamMessage, type GarmentSelection } from '@/shared/messages';
import type { CameraStatus } from '@/ui/camera';
import { useCamera } from '@/ui/useCamera';
import { useTryOn } from '@/ui/useTryOn';

const initial = parseTryonHash(location.hash);
const query = new URLSearchParams(location.search);
const isWindow = query.get('mode') === 'window';
/** ?debug=1: omuz/kalça noktalarını çiz. (Faz 5'te ayarlara taşınacak.) */
const debug = query.get('debug') === '1';

const STATUS_TEXT: Partial<Record<CameraStatus, MessageKey>> = {
  requesting: 'camRequesting',
  'needs-permission': 'camNeedsPermission',
  denied: 'camDenied',
  blocked: 'camBlocked',
  notfound: 'camNotFound',
  busy: 'camBusy',
  error: 'camError',
};

function send(msg: AynamMessage) {
  browser.runtime.sendMessage(msg).catch(() => undefined);
}

export function App() {
  const [selection, setSelection] = useState<GarmentSelection | null>(initial.selection);
  const [visible, setVisible] = useState(true);
  const { videoRef, status, retry } = useCamera(visible);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const live = status === 'live';
  const tryon = useTryOn(videoRef, canvasRef, live, selection?.imageUrl ?? null, debug);

  useEffect(() => {
    const onMessage = (msg: AynamMessage) => {
      if (!('sid' in msg) || msg.sid !== initial.sid) return;
      if (msg.type === 'tryon-select') setSelection(msg.selection);
      if (msg.type === 'tryon-visibility') setVisible(msg.visible);
    };
    browser.runtime.onMessage.addListener(onMessage);
    if (!isWindow) send({ type: 'tryon-ready', sid: initial.sid });
    return () => browser.runtime.onMessage.removeListener(onMessage);
  }, []);

  // Site, sayfa içi çerçevelerde kamerayı yasaklıyor (ör. LCW: `camera=(self …)`):
  // kullanıcıyı bekletmeden ayrı pencereye geç. Düğme yedek olarak kalır.
  useEffect(() => {
    if (status === 'blocked' && !isWindow && selection) {
      send({ type: 'open-tryon-window', sid: initial.sid, selection });
    }
    // Yalnızca durum "blocked" olduğunda bir kez.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const textKey = !visible ? 'paused' : STATUS_TEXT[status];

  return (
    <div
      className="flex h-screen flex-col bg-neutral-950 text-neutral-100 select-none"
      data-camera={status}
    >
      <div className="relative flex-1 overflow-hidden bg-black">
        {/* Video yalnızca kaynak; görüntü canvas'a kıyafetle birlikte aynı karede çizilir. */}
        <video
          ref={videoRef}
          className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
          playsInline
          muted
          autoPlay
        />
        <canvas
          ref={canvasRef}
          className="absolute inset-0 h-full w-full -scale-x-100"
          data-body={tryon.body}
          data-model={tryon.model}
          data-garment={tryon.garmentStatus}
          data-garment-source={tryon.garmentSource}
        />

        {selection && (
          <div className="absolute top-2 left-2 flex max-w-[75%] items-center gap-2 rounded-xl bg-white/85 p-1 pr-3 text-neutral-900 shadow backdrop-blur">
            <img
              src={selection.imageUrl}
              alt=""
              className="h-10 w-8 rounded-lg object-cover"
              referrerPolicy="no-referrer"
            />
            <span className="truncate text-xs font-medium" title={selection.title}>
              {selection.title || '—'}
            </span>
          </div>
        )}

        {textKey && status !== 'live' && (
          <StatusOverlay
            text={t(textKey)}
            status={status}
            visible={visible}
            onRetry={retry}
            onGrant={() => send({ type: 'open-camera-permission' })}
            onOpenWindow={() =>
              selection && send({ type: 'open-tryon-window', sid: initial.sid, selection })
            }
          />
        )}
        {live && (
          <>
            <Toast text={liveMessage(tryon, Boolean(selection))} />
            {tryon.fps > 0 && (
              <div className="absolute top-2 right-2 rounded-md bg-black/55 px-1.5 py-0.5 font-mono text-[10px] text-neutral-200 tabular-nums">
                {tryon.fps} FPS
              </div>
            )}
          </>
        )}
      </div>
      <footer className="flex-none px-3 py-2 text-center text-[11px] text-neutral-400">
        {t('note')}
      </footer>
    </div>
  );
}

function StatusOverlay(props: {
  text: string;
  status: CameraStatus;
  visible: boolean;
  onRetry: () => void;
  onGrant: () => void;
  onOpenWindow: () => void;
}) {
  const { text, status, visible } = props;
  const action =
    !visible || status === 'requesting'
      ? null
      : status === 'needs-permission' || status === 'denied'
        ? // Gömülü çerçevede istem gösterilemeyebilir; izni Aynam'ın kendi penceresinde iste.
          { label: t('camGrant'), onClick: props.onGrant }
        : status === 'blocked'
          ? isWindow
            ? null
            : { label: t('openWindow'), onClick: props.onOpenWindow }
          : { label: t('retry'), onClick: props.onRetry };

  return (
    <div
      role="status"
      className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-neutral-950/85 p-8 text-center"
    >
      {status === 'requesting' && (
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-neutral-500 border-t-neutral-100" />
      )}
      <p className="max-w-[28ch] text-sm leading-relaxed text-neutral-200">{text}</p>
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="rounded-lg bg-[#f2efe6] px-4 py-2 text-sm font-semibold text-neutral-900 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6b5cff]"
        >
          {action.label}
        </button>
      )}
    </div>
  );
}

function liveMessage(tryon: ReturnType<typeof useTryOn>, hasSelection: boolean): string | null {
  if (tryon.model === 'loading') return t('modelLoading');
  if (tryon.model === 'error') return t('modelError');
  if (!hasSelection) return t('noProduct');
  if (tryon.garmentStatus === 'loading') return t('garmentLoading');
  if (tryon.garmentStatus === 'error') return t('garmentError');
  if (tryon.body === 'no-body') return t('noBody');
  if (tryon.body === 'too-close') return t('tooClose');
  return null;
}

function Toast({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <div
      role="status"
      className="absolute inset-x-0 bottom-3 mx-auto w-fit max-w-[90%] rounded-lg bg-black/65 px-3 py-1.5 text-center text-xs text-neutral-100 backdrop-blur"
    >
      {text}
    </div>
  );
}
