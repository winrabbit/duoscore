# iframe 与 postMessage 集成

部分 CMS 或沙箱环境不允许宿主页面加载第三方 `<script>`。此时可托管一个包含编辑器的中间页面，通过 `postMessage` 与宿主通信。

## 1. iframe 内页面

创建 `editor.html`，加载 CDN 产物、渲染自定义元素，并调用 `@duoscore/embed` 导出的 `attachIframeBridge`：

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
      // 生产环境请指定宿主 origin：
      DuoScore.attachIframeBridge(el, { targetOrigin: window.location.ancestorOrigins?.[0] || '*' });
    </script>
  </body>
</html>
```

`attachIframeBridge` 由 `@duoscore/embed` 导出（ESM 与 IIFE 全局 `DuoScore.attachIframeBridge`），负责把编辑器事件转发给父窗口并处理传入命令。

## 2. 宿主页面

```html
<iframe src="https://example.com/editor.html" style="width:100%;height:620px;border:0" title="DuoScore editor"></iframe>
<script>
  const frame = document.querySelector('iframe');
  const origin = 'https://example.com';
  const send = (message) => frame.contentWindow.postMessage(message, origin);

  frame.addEventListener('load', () => send({ type: 'duoscore:load', score: myScore }));

  function loopBars() {
    send({ type: 'duoscore:setLoop', start: 8, end: 15 }); // 音符下标，end 不含
    send({ type: 'duoscore:play' });
  }

  window.addEventListener('message', (event) => {
    if (event.origin !== origin || event.data?.source !== 'duoscore') return;
    switch (event.data.type) {
      case 'duoscore:change':
        save(event.data.score);
        break;
      case 'duoscore:selectionChange':
        console.log('循环选区', event.data.selection);
        break;
      case 'duoscore:playhead':
        console.log('播放音符', event.data.noteIndex);
        break;
    }
  });

  send({ type: 'duoscore:getScore' });
</script>
```

## 命令（父窗口 → iframe）

| `type`                             | 负载                                                  | 回复/效果                                                            |
| ---------------------------------- | ----------------------------------------------------- | -------------------------------------------------------------------- |
| `duoscore:load`                    | `{ score: Score \| jsonString }`                      | `{ ok: true }` 或 `{ ok: false, error }`；同时发出 `duoscore:change` |
| `duoscore:getScore`                | —                                                     | `{ score: Score \| null }`                                           |
| `duoscore:export`                  | `{ format: 'json' \| 'musicxml' \| 'midi' \| 'pdf' }` | `{ ok: true, format, data }`（字符串或 `Uint8Array`，pdf 为异步）    |
| `duoscore:play`                    | `{ fromNote?: number }`                               | `{ ok: true }`                                                       |
| `duoscore:pause` / `duoscore:stop` | —                                                     | `{ ok: true }`                                                       |
| `duoscore:setLoop`                 | `{ start: number, end: number }`                      | `{ ok: true, loop }`                                                 |
| `duoscore:clearLoop`               | —                                                     | `{ ok: true }`                                                       |
| `duoscore:setView`                 | `{ view: 'jianpu' \| 'staff' }`                       | `{ ok: true }`                                                       |
| `duoscore:setTheme`                | `{ theme: 'auto' \| 'light' \| 'dark' }`              | `{ ok: true }`                                                       |
| `duoscore:setLang`                 | `{ lang: 'auto' \| 'en' \| 'zh' }`                    | `{ ok: true }`                                                       |
| `duoscore:setReadonly`             | `{ readonly: boolean }`                               | `{ ok: true }`                                                       |
| `duoscore:setRate`                 | `{ rate: number }`                                    | `{ ok: true }`                                                       |

## 事件（iframe → 父窗口）

事件形如 `{ source: 'duoscore', type: 'duoscore:<event>', ...detail }`：

| `type`                                                   | 负载                                  |
| -------------------------------------------------------- | ------------------------------------- |
| `duoscore:change`                                        | `{ score }`                           |
| `duoscore:selectionChange`                               | `{ selection }`                       |
| `duoscore:playStateChange`                               | `{ playing }`                         |
| `duoscore:loopChange`                                    | `{ loop }`                            |
| `duoscore:playhead`                                      | `{ noteIndex }`                       |
| `duoscore:viewChange` / `themeChange` / `languageChange` | `{ view }` / `{ theme }` / `{ lang }` |
| `duoscore:load` / `duoscore:loaderror`                   | `{ score }` / `{ error }`             |
| `duoscore:play` / `pause` / `stop` / `end` / `loop`      | `{ iteration? }`                      |

## 安全建议

- 生产环境始终传入明确 `targetOrigin`，不要使用 `'*'`；
- 父页面校验 `event.origin` 与 `event.data.source === 'duoscore'`；
- iframe 页面只接受宿主 origin 的消息；
- 如平台要求可加 `sandbox="allow-scripts allow-same-origin"`；AudioContext 恢复需要 iframe 内有用户手势（点击播放或音符即可满足）。
