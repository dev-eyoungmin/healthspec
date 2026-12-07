import { createHighlighter } from 'shiki';

/**
 * Syntax highlighting at build time, so pages ship no highlighter. Every token carries both themes' colours as
 * CSS variables (`--shiki-light`, `--shiki-dark`); the stylesheet picks one with the site's theme.
 */
const LANGS = ['ts', 'tsx', 'js', 'json', 'jsonc', 'sh', 'swift', 'kotlin', 'dart', 'yaml', 'diff'];

const highlighter = await createHighlighter({ themes: ['github-light', 'github-dark'], langs: LANGS });
const loaded = new Set(highlighter.getLoadedLanguages());

const unescape = (s: string): string =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

/** Highlights each `<pre><code class="language-…">` block; blocks without a known language stay as they are. */
export function highlightAll(html: string): string {
  return html.replace(/<pre><code class="language-([\w-]+)">([\s\S]*?)<\/code><\/pre>/g, (block, lang: string, body: string) => {
    if (!loaded.has(lang)) return block;
    const code = unescape(body).replace(/\n$/, '');
    const out = highlighter.codeToHtml(code, {
      lang,
      themes: { light: 'github-light', dark: 'github-dark' },
      defaultColor: false,
    });
    const inner = /<code>([\s\S]*)<\/code>/.exec(out)?.[1] ?? body;
    return `<pre class="shiki" data-lang="${lang}"><code class="language-${lang}">${inner}</code></pre>`;
  });
}
