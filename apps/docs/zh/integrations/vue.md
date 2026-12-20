# Vue 集成

DuoScore 不绑定框架，Vue 3 `<script setup>` 封装约二十行即可。

```vue
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { createEditor, type DuoScoreEditor } from '@duoscore/editor';
import { createDemoScore } from '@duoscore/core';

const host = ref<HTMLDivElement | null>(null);
const editor = ref<DuoScoreEditor | null>(null);
const props = defineProps<{ readonly?: boolean; theme?: 'auto' | 'light' | 'dark' }>();

onMounted(() => {
  if (!host.value) return;
  editor.value = createEditor({
    container: host.value,
    score: createDemoScore(),
    lang: 'auto',
    theme: props.theme ?? 'auto',
    readonly: props.readonly ?? false,
    onChange: (score) => localStorage.setItem('duoscore-score', JSON.stringify(score)),
  });
});
watch(
  () => props.theme,
  (theme) => editor.value?.setTheme(theme ?? 'auto'),
);
onBeforeUnmount(() => editor.value?.destroy());
</script>

<template>
  <div class="score-wrap">
    <div ref="host" />
    <button @click="editor?.setLoopRange(8, 16)">循环第 3–4 小节</button>
    <button @click="editor?.play()">播放</button>
  </div>
</template>

<style scoped>
.score-wrap {
  max-width: 960px;
}
</style>
```

## 说明

- 编辑器实例是类对象，建议使用 `shallowRef` 避免 Vue 代理内部状态；
- `createEditor` 需要真实 DOM，只在 `onMounted` 中调用（Nuxt 中配合 `<ClientOnly>`）；
- 通过外层元素的 CSS 变量覆盖品牌色：

```css
.score-wrap {
  --duoscore-accent: #7c3aed;
  --duoscore-accent-hover: #6d28d9;
  --duoscore-accent-soft: #ede9fe;
}
```

## 备选：直接使用 Web Component

Vue 3 默认识别自定义元素。引入 `@duoscore/embed` 或加载 CDN 脚本后即可使用：

```ts
// vite.config.ts
export default defineConfig({ vue: { compilerOptions: { isCustomElement: (tag) => tag === 'duoscore-editor' } } });
```

```vue
<template>
  <duoscore-editor view="jianpu" lang="auto" :readonly="isReadonly" @change="(event) => save(event.detail.score)" />
</template>
```
