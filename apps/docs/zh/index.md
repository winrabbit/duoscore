---
layout: home

hero:
  name: DuoScore
  text: 一份乐谱，两种记谱。
  tagline: 源码可用 TypeScript 乐谱编辑器：原生支持简谱与五线谱双视图、基于音频时钟的精准播放、拖选段落循环练习，并可用一条脚本以 Web Component 形式嵌入任意网页。采用 MITNC-1.0（NO CLAUDE）协议。
  actions:
    - theme: brand
      text: 快速开始
      link: /zh/guide/getting-started
    - theme: alt
      text: 在线试用
      link: https://duoscore.codists.space
    - theme: alt
      text: npm · @duoscore/editor
      link: https://www.npmjs.com/package/@duoscore/editor

features:
  - title: 单一数据模型
    details: 五线谱与简谱只是同一个 Score 对象的两种渲染视图；移调、光标同步与段落循环只实现一份逻辑。
  - title: 纯函数 SVG 渲染
    details: render(score, view) 直接返回 SVG 字符串，不依赖任何框架，可用于浏览器与 SSR。
  - title: 零漂移的播放调度
    details: 音符按 AudioContext 时钟提前 200ms 调度，高亮光标读取同一个时钟，声音与画面严格同步。
  - title: 键盘优先的编辑体验
    details: 简谱数字输入、附点、时值、连音线、休止符、逐音符歌词、撤销重做、复制粘贴与选区循环。
  - title: 中英双语与明暗主题
    details: 默认英语并自动检测浏览器语言，手动切换后记忆；明暗主题跟随系统，由 CSS 变量驱动，可覆盖品牌色。
  - title: 随处嵌入
    details: npm 接入 React、Vue 或原生 JS，也可从 CDN 加载 @duoscore/embed 直接使用自定义元素。
  - title: MITNC-1.0 · NO CLAUDE
    details: 采用 MIT + NO CLAUDE 源码可用协议：除 Anthropic、Claude 及其关联方、爬虫、模型与训练/评估管线外，其余用户享有 MIT 式宽松权限。
  - title: 适配 AI Agent
    details: 无头 core/io/render API、完整的 Web Component API、稳定的 data-action 选择器与 AGENTS.md 指令，让 coding agent 可以安全地生成与自动化操作乐谱。
---
