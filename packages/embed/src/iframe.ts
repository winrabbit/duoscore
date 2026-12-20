import type { DuoScoreElement } from './element';

export interface IframeBridgeOptions {
  /** Origin of the host page. Defaults to `'*'` (only use in trusted prototypes). */
  targetOrigin?: string;
}

/**
 * Bridge a `<duoscore-editor>` element embedded in an iframe to a host page via
 * `postMessage`. Commands use `{ type: 'duoscore:<command>', ... }`; replies and
 * forwarded editor events use `{ source: 'duoscore', type: 'duoscore:<event>', ... }`.
 */
export function attachIframeBridge(element: DuoScoreElement, options: IframeBridgeOptions = {}): () => void {
  const targetOrigin = options.targetOrigin ?? '*';
  const view = element.ownerDocument.defaultView;

  const postToParent = (message: Record<string, unknown>): void => {
    try {
      view?.parent?.postMessage(message, targetOrigin);
    } catch {
      /* parent may be unavailable or cross-origin restrictions apply */
    }
  };

  const forwardedEvents = [
    'change',
    'selectionChange',
    'play',
    'pause',
    'stop',
    'end',
    'loop',
    'playStateChange',
    'loopChange',
    'viewChange',
    'themeChange',
    'languageChange',
    'playhead',
    'load',
    'loaderror',
  ];

  const unsubscribers = forwardedEvents.map((name) => {
    const listener = (event: Event): void => {
      const detail = (event as CustomEvent).detail as Record<string, unknown> | undefined;
      postToParent({ source: 'duoscore', type: `duoscore:${name}`, ...(detail ?? {}) });
    };
    element.addEventListener(name, listener);
    return () => element.removeEventListener(name, listener);
  });

  const onMessage = (event: MessageEvent): void => {
    if (options.targetOrigin && options.targetOrigin !== '*' && event.origin !== options.targetOrigin) return;
    const data = event.data as Record<string, unknown> | null;
    if (!data || typeof data !== 'object') return;
    const type = data.type;
    if (typeof type !== 'string' || !type.startsWith('duoscore:')) return;

    const reply = (payload: Record<string, unknown>): void => {
      try {
        (event.source as Window | null)?.postMessage(
          { source: 'duoscore', command: type, ...payload },
          options.targetOrigin && options.targetOrigin !== '*' ? options.targetOrigin : '*',
        );
      } catch {
        /* ignore */
      }
    };

    switch (type) {
      case 'duoscore:load':
        try {
          element.loadScore(data.score);
          reply({ ok: true });
        } catch (error) {
          reply({ ok: false, error: error instanceof Error ? error.message : String(error) });
        }
        break;
      case 'duoscore:getScore':
        reply({ score: element.getScore() });
        break;
      case 'duoscore:export': {
        const format =
          data.format === 'musicxml' || data.format === 'midi' || data.format === 'pdf' ? data.format : 'json';
        if (format === 'pdf') {
          const pending = element.exportPDF();
          if (!pending) {
            reply({ ok: false, error: 'Editor is not ready' });
            break;
          }
          pending
            .then((bytes) => reply({ ok: true, format, data: bytes }))
            .catch((error: unknown) =>
              reply({ ok: false, error: error instanceof Error ? error.message : String(error) }),
            );
        } else {
          reply({ ok: true, format, data: element.exportScore(format) });
        }
        break;
      }
      case 'duoscore:play':
        element.play(typeof data.fromNote === 'number' ? data.fromNote : undefined);
        reply({ ok: true });
        break;
      case 'duoscore:pause':
        element.pause();
        reply({ ok: true });
        break;
      case 'duoscore:stop':
        element.stop();
        reply({ ok: true });
        break;
      case 'duoscore:setLoop':
        if (typeof data.start === 'number' && typeof data.end === 'number') {
          element.setLoopRange(data.start, data.end);
          reply({ ok: true, loop: element.getLoop() });
        }
        break;
      case 'duoscore:clearLoop':
        element.clearLoop();
        reply({ ok: true });
        break;
      case 'duoscore:setView':
        if (data.view === 'jianpu' || data.view === 'staff') element.setView(data.view);
        reply({ ok: true });
        break;
      case 'duoscore:setTheme':
        if (data.theme === 'auto' || data.theme === 'light' || data.theme === 'dark') element.setTheme(data.theme);
        reply({ ok: true });
        break;
      case 'duoscore:setLang':
        if (typeof data.lang === 'string') element.setLang(data.lang);
        reply({ ok: true });
        break;
      case 'duoscore:setReadonly':
        element.setReadonly(!!data.readonly);
        reply({ ok: true });
        break;
      case 'duoscore:setRate':
        if (typeof data.rate === 'number') element.setRate(data.rate);
        reply({ ok: true });
        break;
      default:
        reply({ ok: false, error: `Unknown command: ${type}` });
        break;
    }
  };

  view?.addEventListener('message', onMessage as EventListener);
  return () => {
    for (const unsubscribe of unsubscribers) unsubscribe();
    view?.removeEventListener('message', onMessage as EventListener);
  };
}
