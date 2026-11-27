/**
 * MediaPipe'ın WASM çekirdeği iç günlüklerini (glog biçimi: "W1127 11:55:01.649 2210688
 * gl_context.cc:1136] OpenGL error checking is disabled") console.warn/error ile yazar.
 * Chrome bunları uzantının "Hatalar" listesine ekler; zararsızdır ama gürültü yapar.
 * Yalnızca bu biçimdeki satırları süzeriz; uygulamanın kendi hataları görünmeye devam eder.
 */
const GLOG_LINE = /^[IWEF]\d{4} \d{2}:\d{2}:\d{2}\.\d+\s+\d+\s+[\w.-]+:\d+\]/;

export function isMediapipeLog(args: readonly unknown[]): boolean {
  return typeof args[0] === 'string' && GLOG_LINE.test(args[0]);
}

let installed = false;

export function quietMediapipeLogs(
  target: Pick<Console, 'log' | 'info' | 'warn' | 'error'> = console,
): void {
  if (installed) return;
  installed = true;
  for (const level of ['log', 'info', 'warn', 'error'] as const) {
    const original = target[level].bind(target);
    target[level] = (...args: unknown[]) => {
      if (!isMediapipeLog(args)) original(...args);
    };
  }
}
