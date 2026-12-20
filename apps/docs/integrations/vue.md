# Vue integration

DuoScore is framework-agnostic; a Vue wrapper is about twenty lines. Works in Vue 3 with `<script setup>`.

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
    <button @click="editor?.setLoopRange(8, 16)">Loop bars 3–4</button>
    <button @click="editor?.play()">Play</button>
  </div>
</template>

<style scoped>
.score-wrap {
  max-width: 960px;
}
</style>
```

## Notes

- Keep the editor instance in a plain `ref` or `shallowRef`; it is a class instance, not reactive data. `shallowRef` avoids Vue proxying internals.
- Because `createEditor` needs a real DOM element, only mount it in `onMounted` (or guard with `<ClientOnly>` in Nuxt).
- Brand colours can be overridden with CSS variables on the wrapper:

```css
.score-wrap {
  --duoscore-accent: #7c3aed;
  --duoscore-accent-hover: #6d28d9;
  --duoscore-accent-soft: #ede9fe;
}
```

## Alternative: use the Web Component

Vue 3 treats custom elements as native HTML. Import `@duoscore/embed` in your entry (or load the CDN script) and configure Vite to recognise `<duoscore-editor>` as a custom element if needed:

```ts
// vite.config.ts
export default defineConfig({ vue: { compilerOptions: { isCustomElement: (tag) => tag === 'duoscore-editor' } } });
```

```vue
<template>
  <duoscore-editor view="jianpu" lang="auto" :readonly="isReadonly" @change="(event) => save(event.detail.score)" />
</template>
```
