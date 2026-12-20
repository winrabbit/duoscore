# iframe & postMessage integration

Some CMS platforms and sandboxed environments do not allow third-party `<script>` tags on the host page. In that case, host a small page that contains the editor and communicate with it through `postMessage`.

## 1. Host page (inside the iframe)

Create `editor.html` that loads the CDN bundle, renders the custom element and attaches the bridge exported by `@duoscore/embed`:

```html
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <script src="https://cdn.jsdelivr.net/npm/@duoscore/embed@latest/dist/duoscore.min.js"></script>
    <style>
      html,
      body,
      duoscore-editor {
        margin: 0;
        width: 100%;
        height: 100%;
      }
      body {
        background: #fffdf8;
      }
    </style>
  </head>
  <body>
    <duoscore-editor lang="auto" theme="auto"></duoscore-editor>
    <script>
      const el = document.querySelector('duoscore-editor');
      // Restrict to the embedding origin in production:
      DuoScore.attachIframeBridge(el, { targetOrigin: window.location.ancestorOrigins?.[0] || '*' });
    </script>
  </body>
</html>
```

`attachIframeBridge` is exported from `@duoscore/embed` (ESM and IIFE global `DuoScore.attachIframeBridge`). It forwards editor events to the parent window and handles incoming commands.

## 2. Host page (parent)

```html
<iframe src="https://example.com/editor.html" style="width: 100%; height: 620px; border: 0" title="DuoScore editor">
</iframe>
<script>
  const frame = document.querySelector('iframe');
  const origin = 'https://example.com';

  function send(message) {
    frame.contentWindow.postMessage(message, origin);
  }

  // Load a score
  frame.addEventListener('load', () => {
    send({ type: 'duoscore:load', score: myScore });
  });

  // Control playback + loop
  function loopBars() {
    // Example: loop notes 8..15 (bars 3–4 in 4/4 with quarter notes)
    send({ type: 'duoscore:setLoop', start: 8, end: 15 });
    send({ type: 'duoscore:play' });
  }

  // Receive events and command replies
  window.addEventListener('message', (event) => {
    if (event.origin !== origin || event.data?.source !== 'duoscore') return;
    switch (event.data.type) {
      case 'duoscore:change':
        save(event.data.score);
        break;
      case 'duoscore:selectionChange':
        console.log('loop selection', event.data.selection);
        break;
      case 'duoscore:playhead':
        console.log('playing note', event.data.noteIndex);
        break;
      case 'duoscore:getScore': // reply to duoscore:getScore
      case 'duoscore:load':
        if (event.data.ok === false) console.error(event.data.error);
        break;
    }
  });

  // Request the current score
  send({ type: 'duoscore:getScore' });
</script>
```

## Commands (parent → iframe)

All commands are plain objects with `type` starting with `duoscore:`.

| `type`                 | Payload                                                        | Reply / effect                                                         |
| ---------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `duoscore:load`        | `{ score: Score \| jsonString }`                               | `{ ok: true }` or `{ ok: false, error }`; also emits `duoscore:change` |
| `duoscore:getScore`    | —                                                              | `{ score: Score \| null }`                                             |
| `duoscore:export`      | `{ format: 'json' \| 'musicxml' \| 'midi' \| 'pdf' }`          | `{ ok: true, format, data }` (string or `Uint8Array`; pdf is async)    |
| `duoscore:play`        | `{ fromNote?: number }`                                        | `{ ok: true }`                                                         |
| `duoscore:pause`       | —                                                              | `{ ok: true }`                                                         |
| `duoscore:stop`        | —                                                              | `{ ok: true }`                                                         |
| `duoscore:setLoop`     | `{ start: number, end: number }` (note indices, end exclusive) | `{ ok: true, loop }`                                                   |
| `duoscore:clearLoop`   | —                                                              | `{ ok: true }`                                                         |
| `duoscore:setView`     | `{ view: 'jianpu' \| 'staff' }`                                | `{ ok: true }`                                                         |
| `duoscore:setTheme`    | `{ theme: 'auto' \| 'light' \| 'dark' }`                       | `{ ok: true }`                                                         |
| `duoscore:setLang`     | `{ lang: 'auto' \| 'en' \| 'zh' }`                             | `{ ok: true }`                                                         |
| `duoscore:setReadonly` | `{ readonly: boolean }`                                        | `{ ok: true }`                                                         |
| `duoscore:setRate`     | `{ rate: number }`                                             | `{ ok: true }`                                                         |

## Events (iframe → parent)

Event messages include `{ source: 'duoscore', type: 'duoscore:<event>', ...detail }`:

| `type`                                                   | Payload                               |
| -------------------------------------------------------- | ------------------------------------- |
| `duoscore:change`                                        | `{ score }`                           |
| `duoscore:selectionChange`                               | `{ selection }`                       |
| `duoscore:playStateChange`                               | `{ playing }`                         |
| `duoscore:loopChange`                                    | `{ loop }`                            |
| `duoscore:playhead`                                      | `{ noteIndex }`                       |
| `duoscore:viewChange` / `themeChange` / `languageChange` | `{ view }` / `{ theme }` / `{ lang }` |
| `duoscore:load` / `duoscore:loaderror`                   | `{ score }` / `{ error }`             |
| `duoscore:play`, `pause`, `stop`, `end`, `loop`          | `{ iteration? }`                      |

## Security

- Always pass an explicit `targetOrigin` in production instead of `'*'`.
- In the parent, validate `event.origin` and `event.data.source === 'duoscore'` before acting on messages.
- The iframe page should only accept messages from the host origin; pass the same origin to `attachIframeBridge`.
- Set `sandbox="allow-scripts allow-same-origin"` if your CMS requires it; the bridge does not need other permissions. AudioContext resumption requires a user gesture inside the iframe (clicking Play or a note satisfies this).
