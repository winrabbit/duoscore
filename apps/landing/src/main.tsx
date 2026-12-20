import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { DUOSCORE_THEME_CSS } from '@duoscore/render';
import { resolveLanguage, resolveTheme } from '@duoscore/editor';
import { App } from './App';
import './styles.css';

// Shared design tokens (same CSS variables the editor and renderer consume).
if (!document.getElementById('duoscore-theme-tokens')) {
  const style = document.createElement('style');
  style.id = 'duoscore-theme-tokens';
  style.textContent = DUOSCORE_THEME_CSS;
  document.head.appendChild(style);
}

const initialTheme = resolveTheme('auto');
document.documentElement.setAttribute('data-duoscore-theme', initialTheme);
document.documentElement.style.colorScheme = initialTheme;
document.documentElement.lang = resolveLanguage('auto') === 'zh' ? 'zh-CN' : 'en';

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
