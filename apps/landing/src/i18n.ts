import { createTranslator, type Translator } from '@duoscore/editor';

export type SiteLang = 'en' | 'zh';

export const siteEn: Record<string, string> = {
  'site.nav.skip': 'Skip to the live demo',
  'site.nav.features': 'Features',
  'site.nav.demo': 'Live demo',
  'site.nav.architecture': 'Packages',
  'site.nav.plugins': 'Plugins',
  'site.nav.docs': 'Docs',
  'site.nav.github': 'GitHub',
  'site.nav.npm': 'npm',
  'site.nav.switchTheme': 'Toggle color theme',
  'site.nav.switchLang': '切换为中文',

  'site.hero.eyebrow': 'Source-available notation editor · MITNC-1.0 · NO CLAUDE',
  'site.hero.title.line1': 'One score.',
  'site.hero.title.line2': 'Two notations.',
  'site.hero.lead':
    'DuoScore is a TypeScript score editor with native staff and jianpu views over one shared model — dual jianpu/staff keyboard input, traditional printed layout, grace notes and sharp accidentals, JSON/MusicXML/MIDI import, SVG/PNG/PDF export, sample-accurate playback, external audio sync, drag-to-loop practice, and a plugin marketplace. Embed it in any web app, in any framework, or with a single script tag.',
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
  'site.demo.title': 'Write staff or jianpu. Drag a phrase. Loop it.',
  'site.demo.lead':
    'This is the actual @duoscore/editor running on the page — the same code shipped in the npm package. Pick a sample song, click the score, type C–B in staff notation or 1–7 in jianpu (input method Auto / Jianpu / Staff in the toolbar), toggle note-input sound or score zoom in the toolbar, press Space to play, drag across notes to loop a tricky bar, import JSON/MusicXML/MIDI, or export SVG, PNG and PDF.',
  'site.demo.tip':
    '1–7 or C–B notes · 0 rest · . dot · # sharp · ↑↓ octave · ←→ cursor · −/= length · T tie · G grace (staff input: Shift+G) · L lyric · Space play · drag to loop · double-click a measure',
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
    'A single Score renders as staff or jianpu SVG with a shared printed header, title/author and continuous selection ribbons. Switching views keeps the cursor and selection in place — and remembers your last view.',
  'site.feature.play.title': 'Locked to the audio clock',
  'site.feature.play.body':
    'Notes are scheduled ahead against AudioContext time with a 200ms lookahead. The playhead is derived from the same clock, so sound and highlight never drift.',
  'site.feature.sync.title': 'Sync to external audio & instruments',
  'site.feature.sync.body':
    'Bind an <audio> or <video> element, or drive the playhead from any external clock with setExternalPlayhead(). The active note is highlighted and auto-scrolled into view — ideal for following a real recording or hardware instrument.',
  'site.feature.io.title': 'Import & export six formats',
  'site.feature.io.body':
    'Import JSON, MusicXML and MIDI from the toolbar or importFile(). Export JSON, MusicXML, MIDI, SVG, PNG and PDF with watermarks from the editor, Web Component or React ref — and gate import/export from the host with importEnabled / exportEnabled.',
  'site.feature.loop.title': 'Drag-to-loop practice',
  'site.feature.loop.body':
    'Drag across notes — or double-click a measure — to set a loop range. Tied notes are included whole, non-contiguous multi-select is supported, and speed runs from 0.5× to 2×.',
  'site.feature.grace.title': 'Grace notes & engraved layout',
  'site.feature.grace.body':
    'Add 倚音 / grace notes on any note and choose degrees 1–7 from the toolbar or G shortcut. Jianpu uses extension dashes, stacked time signatures and a large key signature; both views stay in sync.',
  'site.feature.watermark.title': 'Optional watermark',
  'site.feature.watermark.body':
    'Stamp any text diagonally behind the score with setWatermark(), toggle it at runtime, or pass ?watermark=… on the demo. Watermarks carry through into SVG, PNG and PDF exports.',
  'site.feature.readonly.title': 'Read-only presentation mode',
  'site.feature.readonly.body':
    'Hide editing controls for performance or sharing while playback, view switching, loop selection, export and theme/language controls stay available.',
  'site.feature.input.title': 'Keyboard-first jianpu & staff input',
  'site.feature.input.body':
    'Switch between jianpu input (1–7 scale degrees) and staff input (C D E F G A B, C4 = 60); Auto follows the active view. Both support 0 rests, dots, # sharp accidentals (升号), arrow-key octave/cursor, optional note-input sound (Sound toggle), 50%–200% score zoom with −/+/100% controls, inline title/author editing, multi-select copy/paste, lyrics and full undo/redo.',
  'site.feature.embed.title': 'Embed anywhere',
  'site.feature.embed.body':
    'Install from npm with any framework, or drop in one script tag for the <duoscore-editor> Web Component. Shadow DOM isolates styles, and API toggles for import, export, theme and language keep the host in control.',
  'site.feature.i18n.title': 'Bilingual & themed across the ecosystem',
  'site.feature.i18n.body':
    'English and Chinese ship in the box, detected from the browser and remembered per visitor; light and dark themes follow the system with CSS variables you can rebrand. Landing page, docs and plugin marketplace share the same language and theme preferences. Disable switching (themeEnabled / languageEnabled) and the editor always follows the OS color scheme or browser language.',
  'site.feature.mit.title': 'MITNC-1.0 · NO CLAUDE',
  'site.feature.mit.body':
    'MIT-style permissions for everyone except Anthropic, PBC and Claude / Claude Code, with no copyleft. Use DuoScore in commercial and closed-source products — NO CLAUDE.',
  'site.feature.plugins.title': 'Plugin marketplace & open-core extensions',
  'site.feature.plugins.body':
    'Install official plugins at runtime — Ornaments & Articulations (staccato, tenuto, accents, marcato, trills, mordents, turns, slurs), Pitch Marks (sharp, flat, natural, double accidentals, 8va/8vb/15ma/15mb and explicit pitch spelling) and Duration Marks (double dots, fermatas, tremolo and tie controls) — all with staff and jianpu rendering, automatic playback of ornaments/articulations/octave marks/fermatas/tremolos, SHA-256 verified manifests, toolbar actions, panels and reversible score updates. Base packages stay MITNC-1.0 while commercial extensions can ship as separate packages.',
  'site.feature.plugins.cta': 'Explore the plugin marketplace',

  'site.start.eyebrow': '03 — Quick start',
  'site.start.title': 'From zero to a score in two lines.',
  'site.start.npm': 'npm package',
  'site.start.script': 'Script tag / Web Component',
  'site.start.copy': 'Copy',
  'site.start.copied': 'Copied',
  'site.start.npmNote':
    'Framework-agnostic. Wrap it with @duoscore/react in React, or mount it anywhere. Toggle import/export, theme and language at runtime through the API.',
  'site.start.scriptNote':
    'One request, no build step. Configure with attributes (including import-enabled, export-enabled, theme-enabled, language-enabled) and control it with the element API.',

  'site.arch.eyebrow': '04 — Packages',
  'site.arch.title': 'Small packages, clear seams.',
  'site.arch.lead': 'Published as @duoscore/* on npm. Every package ships ESM, CJS and TypeScript types.',
  'site.pkg.core': 'Data model, commands, undo/redo, transposition, durations',
  'site.pkg.render': 'Pure SVG renderer: staff, jianpu, grace notes and watermarks',
  'site.pkg.player': 'AudioContext scheduler, loop, rate, injectable instruments',
  'site.pkg.editor': 'Keyboard editing, selection, import/export, watermark, external sync, i18n/theme toggles',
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
  'site.nav.plugins': '插件市场',
  'site.nav.docs': '文档',
  'site.nav.github': 'GitHub',
  'site.nav.npm': 'npm',
  'site.nav.switchTheme': '切换深浅主题',
  'site.nav.switchLang': 'Switch to English',

  'site.hero.eyebrow': '源码可用记谱编辑器 · MITNC-1.0 · NO CLAUDE',
  'site.hero.title.line1': '一份乐谱。',
  'site.hero.title.line2': '两种记谱。',
  'site.hero.lead':
    'DuoScore 是一个 TypeScript 乐谱编辑器：五线谱与简谱共享同一份数据模型，支持简谱 / 五线谱双输入法与输入音效、传统印刷谱版式、倚音与升号、JSON/MusicXML/MIDI 导入、SVG/PNG/PDF 导出、基于音频时钟的精准播放、外部音源同步、拖选段落循环练习，以及插件市场。可嵌入任意 Web 应用——无论你用框架，还是只写一个 script 标签。',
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
  'site.demo.title': '写五线谱或简谱，框选一句，循环跟练。',
  'site.demo.lead':
    '这就是运行在页面里的 @duoscore/editor 本体，与 npm 包发布的是同一份代码。可以选择示例曲目（欢乐颂 / 铃儿响叮当 / 小星星 / 弥渡山歌），点击谱面在五线谱输入法按 C–B 或在简谱输入法按 1–7 输入音符（工具栏可切换自动 / 简谱 / 五线谱输入法、输入音效与 50%–200% 曲谱缩放），空格播放，拖动框选难点循环，也可以导入 JSON/MusicXML/MIDI，或导出 SVG、PNG 与 PDF。',
  'site.demo.tip':
    '1–7 或 C–B 音符 · 0 休止 · . 附点 · # 升号 · ↑↓ 八度 · ←→ 光标 · −/= 时值 · T 连音 · G 倚音（五线谱输入：Shift+G）· L 歌词 · 空格 播放 · 拖动循环 · 双击选整小节',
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
  'site.feature.dual.body':
    '同一份乐谱同时渲染为五线谱或简谱 SVG，共用印刷谱头部、标题作者与连续选区色带；切换视图时编辑光标与选区停在原位，并记住上次选择的视图。',
  'site.feature.play.title': '严格对齐音频时钟',
  'site.feature.play.body':
    '音符按 AudioContext 时间提前 200ms 调度，播放高亮由同一个时钟推导，连续播放十分钟也不漂移。',
  'site.feature.sync.title': '外部音频与乐器同步',
  'site.feature.sync.body':
    '可绑定 <audio> / <video> 元素，或用 setExternalPlayhead() 让任意外部时钟驱动播放高亮；当前音符自动高亮并滚动到可视区域，适合跟随真实录音或硬件乐器。',
  'site.feature.io.title': '六种格式导入导出',
  'site.feature.io.body':
    '工具栏或 importFile() 可导入 JSON、MusicXML、MIDI；编辑器、Web Component 与 React ref 可导出 JSON、MusicXML、MIDI、SVG、PNG、PDF（支持水印）。宿主还可用 importEnabled / exportEnabled 开关导入导出功能。',
  'site.feature.loop.title': '框选段落循环',
  'site.feature.loop.body':
    '拖选音符或双击小节即可设定循环区间，带连音线的音符整体纳入，支持非连续多选与 0.5×–2× 变速跟练。',
  'site.feature.grace.title': '倚音与传统印刷谱版式',
  'site.feature.grace.body':
    '任意音符可添加倚音，并通过工具栏下拉或 G 快捷键选择音级 1–7；简谱支持增时线、叠排拍号与大号调号，五线谱与简谱同步显示。',
  'site.feature.watermark.title': '可开关水印',
  'site.feature.watermark.body':
    '用 setWatermark() 在谱面背景平铺斜向水印，可运行时开关，也可通过 Demo 的 ?watermark=… 测试；水印会自动带入 SVG、PNG 与 PDF 导出。',
  'site.feature.readonly.title': '只读演示模式',
  'site.feature.readonly.body':
    '开启只读模式后隐藏全部编辑控件，同时保留播放、视图切换、框选循环、导出以及主题/语言控制，适合演出或分享展示。',
  'site.feature.input.title': '键盘优先的简谱与五线谱输入',
  'site.feature.input.body':
    '支持简谱输入法（1–7 音级）与五线谱输入法（C D E F G A B，C4 = 60），输入法可设为自动跟随视图或手动切换；两者均支持 0 休止、附点、# 升号（♯ 变音记号）、方向键改八度/移光标、可开关的输入提示音、50%–200% 曲谱缩放（−/+/100% 控制）、歌曲名称/作者行内编辑、多选复制粘贴、歌词逐音符对齐与完整撤销重做。',
  'site.feature.embed.title': '随处嵌入',
  'site.feature.embed.body':
    '通过 npm 接入任意框架，或用一条 script 标签加载 <duoscore-editor> Web Component。Shadow DOM 隔离样式，导入/导出、明暗模式与多语言开关都可由宿主 API 控制。',
  'site.feature.i18n.title': '中英双语与明暗主题，全站同步',
  'site.feature.i18n.body':
    '内置中英文案，自动检测浏览器语言并记住用户选择；明暗主题跟随系统，全部通过 CSS 变量驱动，可覆盖品牌色。落地页、文档站与插件市场共享同一套语言与主题偏好。关闭 themeEnabled / languageEnabled 后，编辑器始终跟随系统明暗模式与浏览器/系统语言。',
  'site.feature.mit.title': 'MITNC-1.0 · NO CLAUDE',
  'site.feature.mit.body':
    '采用 MIT + NO CLAUDE 协议：除 Anthropic / Claude 及其关联方、爬虫与训练管线外，其余用户享有 MIT 式宽松权限，无 copyleft，可用于商业与闭源产品。',
  'site.feature.plugins.title': '插件市场与 Open-core 扩展',
  'site.feature.plugins.body':
    '在运行时安装官方插件：「装饰音与演奏法记号」（断奏、保持音、重音、强重音、颤音、波音、回音与连音线）、「音高类记号」（升号、降号、还原号、重升、重降、8va/8vb/15ma/15mb 与显式音高拼写）与「时值类记号」（复附点、延长记号、震音与延音线控制），均支持五线谱和简谱渲染、播放时自动演奏装饰音/演奏法/八度/延长/震音、SHA-256 校验 manifest、工具栏动作、面板与可撤销乐谱更新。基础包保持 MITNC-1.0，商业扩展可作为独立协议包发布。',
  'site.feature.plugins.cta': '浏览插件市场',

  'site.start.eyebrow': '03 — 快速开始',
  'site.start.title': '两行代码，把乐谱放进网页。',
  'site.start.npm': 'npm 包',
  'site.start.script': '脚本标签 / Web Component',
  'site.start.copy': '复制',
  'site.start.copied': '已复制',
  'site.start.npmNote':
    '不绑定框架。在 React 中可配合 @duoscore/react，其它场景直接挂载即可；导入/导出、明暗模式与多语言均可在运行时通过 API 开关。',
  'site.start.scriptNote':
    '一次请求、零构建。通过属性配置（含 import-enabled、export-enabled、theme-enabled、language-enabled），用元素 JS API 控制播放与选区。',

  'site.arch.eyebrow': '04 — 包结构',
  'site.arch.title': '小包拆分，边界清晰。',
  'site.arch.lead': '全部以 @duoscore/* 发布到 npm，每个包同时输出 ESM、CJS 与 TypeScript 类型。',
  'site.pkg.core': '数据模型、Command、撤销重做、移调、时值运算',
  'site.pkg.render': '五线谱与简谱纯函数 SVG 渲染，含倚音与水印',
  'site.pkg.player': 'AudioContext 调度器、循环、变速、可注入音源',
  'site.pkg.editor': '键盘编辑、选区、导入导出、水印、外部同步、i18n/主题开关',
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
