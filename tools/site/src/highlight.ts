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
  return groupTabs(highlightBlocks(html));
}

function highlightBlocks(html: string): string {
  return html.replace(/<pre((?: data-tab="[^"]*")?)><code class="language-([\w-]+)">([\s\S]*?)<\/code><\/pre>/g, (block, tab: string, lang: string, body: string) => {
    if (!loaded.has(lang)) return block;
    const code = unescape(body).replace(/\n$/, '');
    const out = highlighter.codeToHtml(code, {
      lang,
      themes: { light: 'github-light', dark: 'github-dark' },
      defaultColor: false,
    });
    const inner = /<code>([\s\S]*)<\/code>/.exec(out)?.[1] ?? body;
    return `<pre class="shiki"${tab} data-lang="${lang}"><code class="language-${lang}">${inner}</code></pre>`;
  });
}

/** Runs of two or more labelled blocks (```sh [pnpm]) become one block with a tab per label. */
function groupTabs(html: string): string {
  return html.replace(/(?:<pre[^>]* data-tab="[^"]*"[^>]*>[\s\S]*?<\/pre>\s*){2,}/g, (run) => {
    const panes = run.match(/<pre[^>]* data-tab="[^"]*"[^>]*>[\s\S]*?<\/pre>/g) ?? [];
    const labels = panes.map((p) => /data-tab="([^"]*)"/.exec(p)![1]!);
    const tabs = labels
      .map((label, i) => `<button type="button" role="tab" aria-selected="${i === 0}">${label}</button>`)
      .join('');
    const body = panes.map((p, i) => (i === 0 ? p.replace('<pre', '<pre data-active') : p)).join('\n');
    return `<div class="code-group"><div class="tabs" role="tablist">${tabs}</div>${body}</div>\n`;
  });
}
