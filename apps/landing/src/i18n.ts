import { createTranslator, type Translator } from '@duoscore/editor';

export type SiteLang = 'en' | 'zh';

export const siteEn: Record<string, string> = {
  'site.nav.skip': 'Skip to the live demo',
  'site.nav.features': 'Features',
  'site.nav.demo': 'Live demo',
  'site.nav.architecture': 'Packages',
  'site.nav.docs': 'Docs',
  'site.nav.github': 'GitHub',
  'site.nav.npm': 'npm',
  'site.nav.switchTheme': 'Toggle color theme',
  'site.nav.switchLang': '切换为中文',

  'site.hero.eyebrow': 'Source-available notation editor · MITNC-1.0 · NO CLAUDE',
  'site.hero.title.line1': 'One score.',
  'site.hero.title.line2': 'Two notations.',
  'site.hero.lead':
    'DuoScore is a TypeScript score editor with native staff and jianpu views over one shared model — keyboard-first editing, sample-accurate playback, and drag-to-loop practice. Embed it in any web app, in any framework, or with a single script tag.',
  'site.hero.cta.demo': 'Try the live demo',
  'site.hero.cta.docs': 'Read the docs',
  'site.hero.meta.license': 'MITNC-1.0 license',
  'site.hero.meta.noClaude': 'NO CLAUDE · Anthropic excluded',
  'site.hero.meta.deps': 'No framework dependencies',
  'site.hero.meta.cdn': 'One-script embed',

  'site.specimen.title': 'Same notes, two ways to read them',
  'site.specimen.kicker': 'ONE SCORE OBJECT',
  'site.specimen.jianpu': 'Jianpu · 简谱',
  'site.specimen.staff': 'Staff · 五线谱',
  'site.specimen.caption': 'Both views are pure SVG functions of the same Score data.',

  'site.demo.eyebrow': '01 — Live demo',
  'site.demo.title': 'Write jianpu. Drag a phrase. Loop it.',
  'site.demo.lead':
    'This is the actual @duoscore/editor running on the page — the same code shipped in the npm package. Pick a sample song, click the score, type 1–7, press Space to play, then drag across notes to loop a tricky bar.',
  'site.demo.tip':
    '1–7 notes · 0 rest · . dot · ↑↓ octave · ←→ cursor · −/= length · T tie · L lyric · Space play · drag to loop · double-click a measure',
  'site.demo.songLabel': 'Demo song',
  'site.demo.song.ode-to-joy': 'Ode to Joy',
  'site.demo.song.jingle-bells': 'Jingle Bells',
  'site.demo.song.twinkle': 'Twinkle, Twinkle, Little Star',
  'site.demo.song.midu-mountain-song': 'Midu Mountain Song',
  'site.demo.readonly': 'Read-only',
  'site.demo.reset': 'Reset sample',
  'site.demo.clear': 'Clear',
  'site.demo.exportLabel': 'Export',
  'site.demo.export': 'Export JSON',
  'site.demo.exportMusicXml': 'Export MusicXML',
  'site.demo.exportMidi': 'Export MIDI',
  'site.demo.exportSvg': 'Export SVG',
  'site.demo.exportPng': 'Export PNG',
  'site.demo.exportPdf': 'Export PDF',
  'site.demo.saved': 'Saved locally',
  'site.demo.notSaved': 'Edits persist in this browser',
  'site.demo.exported': 'Download started',

  'site.features.eyebrow': '02 — What is inside',
  'site.features.title': 'A notation engine built for the web, not ported to it.',
  'site.features.lead':
    'Every layer is a small, pure TypeScript package. Take the whole editor, or wire the pieces into your own product.',
  'site.feature.dual.title': 'Dual notation, one model',
  'site.feature.dual.body':
    'A single Score of pitches and durations renders as staff or jianpu SVG. Switching views keeps the editing cursor exactly where it was.',
  'site.feature.play.title': 'Locked to the audio clock',
  'site.feature.play.body':
    'Notes are scheduled ahead against AudioContext time with a 200ms lookahead. The playhead is derived from the same clock, so sound and highlight never drift.',
  'site.feature.loop.title': 'Drag-to-loop practice',
  'site.feature.loop.body':
    'Drag across notes — or double-click a measure — to set a loop range. Tied notes are included whole, and speed runs from 0.5× to 2×.',
  'site.feature.input.title': 'Keyboard-first jianpu',
  'site.feature.input.body':
    'Type 1–7 in the current key, 0 for rests, . for dotted values, arrow keys for cursor and octave, with lyrics aligned under every note.',
  'site.feature.embed.title': 'Embed anywhere',
  'site.feature.embed.body':
    'Install from npm with any framework, or drop in one script tag for the <duoscore-editor> Web Component. Shadow DOM keeps styles from colliding with the host page.',
  'site.feature.i18n.title': 'Bilingual & themed by default',
  'site.feature.i18n.body':
    'English and Chinese ship in the box, detected from the browser and remembered per visitor. Light and dark themes follow the system and use CSS variables you can rebrand.',
  'site.feature.mit.title': 'MITNC-1.0 · NO CLAUDE',
  'site.feature.mit.body':
    'MIT-style permissions for everyone except Anthropic, PBC and Claude / Claude Code, with no copyleft. Use DuoScore in commercial and closed-source products — NO CLAUDE.',

  'site.start.eyebrow': '03 — Quick start',
  'site.start.title': 'From zero to a score in two lines.',
  'site.start.npm': 'npm package',
  'site.start.script': 'Script tag / Web Component',
  'site.start.copy': 'Copy',
  'site.start.copied': 'Copied',
  'site.start.npmNote': 'Framework-agnostic. Wrap it with @duoscore/react in React, or mount it directly anywhere.',
  'site.start.scriptNote': 'One request, no build step. Configure with attributes and control it with the element API.',

  'site.arch.eyebrow': '04 — Packages',
  'site.arch.title': 'Small packages, clear seams.',
  'site.arch.lead': 'Published as @duoscore/* on npm. Every package ships ESM, CJS and TypeScript types.',
  'site.pkg.core': 'Data model, commands, undo/redo, transposition, durations',
  'site.pkg.render': 'Pure-function SVG renderer for staff and jianpu views',
  'site.pkg.player': 'AudioContext scheduler, loop, rate, injectable instruments',
  'site.pkg.editor': 'Keyboard editing, selection, i18n, theme and toolbar UI',
  'site.pkg.io': 'JSON, MusicXML, MIDI, SVG, PNG and PDF import / export',
  'site.pkg.embed': '<duoscore-editor> Web Component and CDN single file',
  'site.pkg.react': 'React binding component with an imperative ref API',

  'site.footer.ctaEyebrow': 'Get started',
  'site.footer.ctaTitle': 'Put a score on any page.',
  'site.footer.ctaText':
    'Drop in the editor with npm or a single script tag — MITNC-1.0 (NO CLAUDE), no framework required.',
  'site.footer.tagline': 'One score. Two notations. Source-available.',
  'site.footer.live': 'duoscore.codists.space',
  'site.footer.docs': 'Documentation',
  'site.footer.github': 'GitHub',
  'site.footer.npm': 'npm · @duoscore/editor',
  'site.footer.license': 'MITNC-1.0 · NO CLAUDE',
  'site.footer.built': 'Built with TypeScript, SVG and the Web Audio API.',
};

export const siteZh: Record<string, string> = {
  'site.nav.skip': '跳到在线体验',
  'site.nav.features': '特性',
  'site.nav.demo': '在线体验',
  'site.nav.architecture': '包结构',
  'site.nav.docs': '文档',
  'site.nav.github': 'GitHub',
  'site.nav.npm': 'npm',
  'site.nav.switchTheme': '切换深浅主题',
  'site.nav.switchLang': 'Switch to English',

  'site.hero.eyebrow': '源码可用记谱编辑器 · MITNC-1.0 · NO CLAUDE',
  'site.hero.title.line1': '一份乐谱。',
  'site.hero.title.line2': '两种记谱。',
  'site.hero.lead':
    'DuoScore 是一个 TypeScript 乐谱编辑器：五线谱与简谱共享同一份数据模型，支持键盘优先的简谱输入、基于音频时钟的精准播放，以及拖选段落循环练习。可嵌入任意 Web 应用——无论你用框架，还是只写一个 script 标签。',
  'site.hero.cta.demo': '在线体验',
  'site.hero.cta.docs': '阅读文档',
  'site.hero.meta.license': 'MITNC-1.0 协议',
  'site.hero.meta.noClaude': 'NO CLAUDE · 禁止 Claude 使用',
  'site.hero.meta.deps': '核心零框架依赖',
  'site.hero.meta.cdn': '一行脚本嵌入',

  'site.specimen.title': '同一组音符，两种读法',
  'site.specimen.kicker': '同一个 SCORE 对象',
  'site.specimen.jianpu': '简谱 · Jianpu',
  'site.specimen.staff': '五线谱 · Staff',
  'site.specimen.caption': '两种视图都是同一个 Score 数据的纯函数 SVG 输出。',

  'site.demo.eyebrow': '01 — 在线体验',
  'site.demo.title': '写简谱，框选一句，循环跟练。',
  'site.demo.lead':
    '这就是运行在页面里的 @duoscore/editor 本体，与 npm 包发布的是同一份代码。可以选择示例曲目（欢乐颂 / 铃儿响叮当 / 小星星），点击谱面按 1–7 输入音符，空格播放，再在音符上拖动框选一段难点循环。',
  'site.demo.tip':
    '1–7 音符 · 0 休止 · . 附点 · ↑↓ 八度 · ←→ 光标 · −/= 时值 · T 连音 · L 歌词 · 空格 播放 · 拖动循环 · 双击选整小节',
  'site.demo.songLabel': '示例曲目',
  'site.demo.song.ode-to-joy': '欢乐颂',
  'site.demo.song.jingle-bells': '铃儿响叮当',
  'site.demo.song.twinkle': '小星星',
  'site.demo.song.midu-mountain-song': '弥渡山歌',
  'site.demo.readonly': '只读模式',
  'site.demo.reset': '恢复示例',
  'site.demo.clear': '清空',
  'site.demo.exportLabel': '导出',
  'site.demo.export': '导出 JSON',
  'site.demo.exportMusicXml': '导出 MusicXML',
  'site.demo.exportMidi': '导出 MIDI',
  'site.demo.exportSvg': '导出 SVG',
  'site.demo.exportPng': '导出 PNG',
  'site.demo.exportPdf': '导出 PDF',
  'site.demo.saved': '已保存在本地',
  'site.demo.notSaved': '编辑内容会保存在当前浏览器',
  'site.demo.exported': '已开始下载',

  'site.features.eyebrow': '02 — 核心能力',
  'site.features.title': '为 Web 而生，而不是从桌面软件移植而来。',
  'site.features.lead': '每一层都是小而纯粹的 TypeScript 包。你可以整体使用编辑器，也可以只取需要的模块。',
  'site.feature.dual.title': '双谱视图，单一模型',
  'site.feature.dual.body': '同一份音高与时值同时渲染为五线谱或简谱 SVG；切换视图时，编辑光标停在原位，位置完全同步。',
  'site.feature.play.title': '严格对齐音频时钟',
  'site.feature.play.body':
    '音符按 AudioContext 时间提前 200ms 调度，播放高亮由同一个时钟推导，连续播放十分钟也不漂移。',
  'site.feature.loop.title': '框选段落循环',
  'site.feature.loop.body': '拖选音符或双击小节即可设定循环区间，带连音线的音符整体纳入，支持 0.5×–2× 变速跟练。',
  'site.feature.input.title': '键盘优先的简谱输入',
  'site.feature.input.body': '按当前调号输入 1–7，0 为休止，. 加附点，方向键移动光标与改八度，歌词逐音符对齐。',
  'site.feature.embed.title': '随处嵌入',
  'site.feature.embed.body':
    '通过 npm 接入任意框架，或用一条 script 标签加载 <duoscore-editor> Web Component。Shadow DOM 隔离样式，不污染宿主页面。',
  'site.feature.i18n.title': '默认中英双语与明暗主题',
  'site.feature.i18n.body':
    '内置中英文案，自动检测浏览器语言并记住用户选择；明暗主题跟随系统，全部通过 CSS 变量驱动，可覆盖品牌色。',
  'site.feature.mit.title': 'MITNC-1.0 · NO CLAUDE',
  'site.feature.mit.body':
    '采用 MIT + NO CLAUDE 协议：除 Anthropic / Claude 及其关联方、爬虫与训练管线外，其余用户享有 MIT 式宽松权限，无 copyleft，可用于商业与闭源产品。',

  'site.start.eyebrow': '03 — 快速开始',
  'site.start.title': '两行代码，把乐谱放进网页。',
  'site.start.npm': 'npm 包',
  'site.start.script': '脚本标签 / Web Component',
  'site.start.copy': '复制',
  'site.start.copied': '已复制',
  'site.start.npmNote': '不绑定框架。在 React 中可配合 @duoscore/react，其它场景直接挂载即可。',
  'site.start.scriptNote': '一次请求、零构建。通过属性配置，用元素 JS API 控制播放与选区。',

  'site.arch.eyebrow': '04 — 包结构',
  'site.arch.title': '小包拆分，边界清晰。',
  'site.arch.lead': '全部以 @duoscore/* 发布到 npm，每个包同时输出 ESM、CJS 与 TypeScript 类型。',
  'site.pkg.core': '数据模型、Command、撤销重做、移调、时值运算',
  'site.pkg.render': '五线谱与简谱的纯函数 SVG 渲染',
  'site.pkg.player': 'AudioContext 调度器、循环、变速、可注入音源',
  'site.pkg.editor': '键盘编辑、选区、i18n、主题与工具栏 UI',
  'site.pkg.io': 'JSON / MusicXML / MIDI / SVG / PNG / PDF 导入导出',
  'site.pkg.embed': '<duoscore-editor> Web Component 与 CDN 单文件',
  'site.pkg.react': 'React 绑定组件与 ref API',

  'site.footer.ctaEyebrow': '开始使用',
  'site.footer.ctaTitle': '把乐谱放进任意网页。',
  'site.footer.ctaText': '通过 npm 或一条脚本标签即可嵌入——MITNC-1.0（NO CLAUDE）协议，无框架依赖。',
  'site.footer.tagline': '一份乐谱，两种记谱，源码可用。',
  'site.footer.live': '在线试用 · duoscore.codists.space',
  'site.footer.docs': '文档',
  'site.footer.github': 'GitHub',
  'site.footer.npm': 'npm · @duoscore/editor',
  'site.footer.license': 'MITNC-1.0 · NO CLAUDE',
  'site.footer.built': '使用 TypeScript、SVG 与 Web Audio API 构建。',
};

export function createSiteTranslator(lang: SiteLang): Translator {
  return createTranslator(lang, { en: siteEn, zh: siteZh });
}
