import { readFileSync } from 'node:fs';
import { marked, type Tokens } from 'marked';

/** The npm version shown in the header, from the package an app installs. */
export const VERSION: string = JSON.parse(
  readFileSync(new URL('../../../libraries/expo-health/package.json', import.meta.url), 'utf8'),
).version;

/** Where a repo-relative path ends up on the site; anything absent stays a link to GitHub. */
export const PAGES: Record<string, string> = {
  'README.md': 'index.html',
  'spec/SPEC.md': 'spec.html',
  'CHANGELOG.md': 'changelog.html',
  'docs/guides/installation.md': 'guides/installation.html',
  'docs/guides/incremental-sync.md': 'guides/incremental-sync.html',
  'docs/guides/testing.md': 'guides/testing.html',
  'docs/guides/errors.md': 'guides/errors.html',
  'docs/migration/from-react-native-healthkit.md': 'migration/from-react-native-healthkit.html',
  'docs/migration/from-react-native-health-connect.md': 'migration/from-react-native-health-connect.html',
  'docs/migration/from-react-native-health.md': 'migration/from-react-native-health.html',
  'docs/mapping/README.md': 'types/index.html',
  'docs/NATIVE-VERIFICATION.md': 'verification.html',
  'CONTRIBUTING.md': 'contributing.html',
};

export const GITHUB = 'https://github.com/dev-eyoungmin/healthspec';
const BLOB = `${GITHUB}/blob/main/`;

export const escapeHtml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** `guides/testing.html` is two levels in, so its links to the root need `../`. */
export const prefixFor = (out: string): string => '../'.repeat(out.split('/').length - 1);

export const slug = (text: string): string =>
  text
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');

/** Resolves `../../spec/SPEC.md` from a source file to a site page, a GitHub blob, or leaves it alone. */
function resolveLink(href: string, sourceFile: string, out: string): string {
  if (/^(https?:|mailto:|#)/.test(href)) return href;
  const [target, hash = ''] = href.split('#');
  const fragment = hash ? `#${hash}` : '';
  if (!target) return fragment;
  const dir = sourceFile.split('/').slice(0, -1).join('/');
  const parts = (dir ? `${dir}/${target}` : target).split('/');
  const resolved: string[] = [];
  for (const part of parts) {
    if (part === '.' || part === '') continue;
    if (part === '..') resolved.pop();
    else resolved.push(part);
  }
  const repoPath = resolved.join('/');
  const page = PAGES[repoPath];
  if (page) return prefixFor(out) + page + fragment;
  // A directory README, e.g. docs/mapping/ → its page.
  const asReadme = PAGES[`${repoPath}/README.md`];
  if (asReadme) return prefixFor(out) + asReadme + fragment;
  return BLOB + repoPath + fragment;
}

export interface RenderedMarkdown {
  html: string;
  /** `##` headings, for the in-page table of contents. */
  headings: Array<{ level: number; text: string; id: string }>;
  /** The first `#` heading, used as the page title. */
  title?: string;
}

/** Renders one markdown document, rewriting its links and collecting its headings. */
export function renderMarkdown(source: string, sourceFile: string, out: string): RenderedMarkdown {
  const headings: RenderedMarkdown['headings'] = [];
  let title: string | undefined;

  const renderer = new marked.Renderer();
  renderer.link = ({ href, title: linkTitle, tokens }: Tokens.Link) => {
    const text = marked.Parser.parseInline(tokens);
    const resolved = resolveLink(href, sourceFile, out);
    const external = /^https?:/.test(resolved);
    return `<a href="${escapeHtml(resolved)}"${linkTitle ? ` title="${escapeHtml(linkTitle)}"` : ''}${external ? ' rel="noreferrer"' : ''}>${text}</a>`;
  };
  renderer.heading = ({ tokens, depth }: Tokens.Heading) => {
    const text = marked.Parser.parseInline(tokens);
    const id = slug(text);
    if (depth === 1 && !title) {
      title = text.replace(/<[^>]+>/g, '');
      return `<h1 id="${id}">${text}</h1>`;
    }
    if (depth <= 3) headings.push({ level: depth, text, id });
    return `<h${depth} id="${id}"><a class="anchor" href="#${id}" aria-hidden="true">#</a>${text}</h${depth}>`;
  };

  // ```sh [pnpm]: a labelled block; consecutive labelled blocks become one tabbed group (highlight.ts).
  const plainCode = renderer.code.bind(renderer);
  renderer.code = (token: Tokens.Code) => {
    const tab = /^(\S+)\s+\[(.+)\]$/.exec(token.lang ?? '');
    if (!tab) return plainCode(token);
    return `<pre data-tab="${escapeHtml(tab[2]!)}"><code class="language-${tab[1]}">${escapeHtml(token.text)}</code></pre>\n`;
  };

  const html = marked.parse(source, { renderer, async: false, gfm: true }) as string;
  return { html, headings, ...(title === undefined ? {} : { title }) };
}

export interface LayoutOptions {
  /** Site-relative output path, e.g. `guides/testing.html`. */
  out: string;
  title: string;
  description: string;
  body: string;
  /** Which top-level navigation entry to mark as current. */
  section?: string;
  toc?: RenderedMarkdown['headings'];
  /** Extra markup before `</body>`, e.g. the type index's search script. */
  scripts?: string;
  /** The repo-relative file this page was generated from, linked at the bottom. */
  sourceFile?: string;
  wide?: boolean;
  /** Extra class on <body>, e.g. the landing page's wider measure. */
  bodyClass?: string;
}

const NAV: Array<{ href: string; label: string; section: string }> = [
  { href: 'index.html', label: 'Overview', section: 'home' },
  { href: 'types/index.html', label: 'Health types', section: 'types' },
  { href: 'guides/index.html', label: 'Guides', section: 'guides' },
  { href: 'spec.html', label: 'Specification', section: 'spec' },
];

/** The documentation sidebar, in reading order; the pager walks the same order. */
const SIDEBAR: Array<{ title: string; items: Array<{ href: string; label: string }> }> = [
  {
    title: 'Get started',
    items: [
      { href: 'index.html', label: 'Overview' },
      { href: 'guides/installation.html', label: 'Installation' },
      { href: 'guides/index.html', label: 'Guides overview' },
    ],
  },
  {
    title: 'Guides',
    items: [
      { href: 'guides/incremental-sync.html', label: 'Keeping a copy in sync' },
      { href: 'guides/testing.html', label: 'Testing without a device' },
      { href: 'guides/errors.html', label: 'Errors' },
    ],
  },
  {
    title: 'Migration',
    items: [
      { href: 'migration/from-react-native-healthkit.html', label: 'From react-native-healthkit' },
      { href: 'migration/from-react-native-health-connect.html', label: 'From react-native-health-connect' },
      { href: 'migration/from-react-native-health.html', label: 'From react-native-health' },
    ],
  },
  {
    title: 'Reference',
    items: [
      { href: 'types/index.html', label: 'Health types' },
      { href: 'spec.html', label: 'Specification' },
      { href: 'verification.html', label: 'Device verification' },
      { href: 'changelog.html', label: 'Changelog' },
      { href: 'contributing.html', label: 'Contributing' },
    ],
  },
];
const READING_ORDER = SIDEBAR.flatMap((group) => group.items);

/** The sidebar entry a page belongs to: itself, or for a type page, the type reference. */
const sidebarHrefFor = (out: string): string | undefined =>
  READING_ORDER.some((item) => item.href === out) ? out : out.startsWith('types/') ? 'types/index.html' : undefined;

/** Applied in <head>, before paint, so a stored theme never flashes the other one. */
const THEME_SCRIPT = `<script>try{var t=localStorage.getItem('theme');if(t)document.documentElement.dataset.theme=t}catch(e){}</script>`;

const CHROME_SCRIPT = `<script>
(function () {
  var root = document.documentElement;
  var toggle = document.querySelector('.theme-toggle');
  if (toggle) toggle.addEventListener('click', function () {
    var dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark';
    try { localStorage.setItem('theme', root.dataset.theme); } catch (e) {}
  });
  var menu = document.querySelector('.menu-toggle');
  var sidebar = document.getElementById('sidebar');
  function setOpen(open) {
    document.body.classList.toggle('sidebar-open', open);
    if (menu) menu.setAttribute('aria-expanded', String(open));
  }
  if (menu) menu.addEventListener('click', function (event) {
    event.stopPropagation();
    setOpen(!document.body.classList.contains('sidebar-open'));
  });
  document.addEventListener('click', function (event) {
    if (document.body.classList.contains('sidebar-open') && sidebar && !sidebar.contains(event.target)) setOpen(false);
  });
  document.addEventListener('keydown', function (event) { if (event.key === 'Escape') setOpen(false); });
  document.querySelectorAll('.code-group').forEach(function (group) {
    var tabs = group.querySelectorAll('.tabs button');
    var panes = group.querySelectorAll('pre');
    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () {
        tabs.forEach(function (t, j) { t.setAttribute('aria-selected', String(i === j)); });
        panes.forEach(function (p, j) { p.toggleAttribute('data-active', i === j); });
      });
    });
  });
  document.querySelectorAll('pre').forEach(function (pre) {
    var code = pre.querySelector('code');
    if (!code || !navigator.clipboard) return;
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'copy';
    button.textContent = 'Copy';
    button.addEventListener('click', function () {
      navigator.clipboard.writeText(code.textContent).then(function () {
        button.textContent = 'Copied';
        setTimeout(function () { button.textContent = 'Copy'; }, 1500);
      });
    });
    pre.appendChild(button);
  });
})();
</script>`;

const ICON_LOGO = `<svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.3 3 4.5 6.7 4.5c2.1 0 3.7 1.2 4.4 2.6h1.8c.7-1.4 2.3-2.6 4.4-2.6 3.7 0 5.8 3.8 4.3 7.2C19.5 16.4 12 21 12 21Z"/><path class="pulse" d="M5 12h3.2l1.6-3 2.6 6 1.8-3.6H19"/></svg>`;
const ICON_SUN = `<svg class="sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>`;
const ICON_MOON = `<svg class="moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>`;
const ICON_GITHUB = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></svg>`;

export function layout(options: LayoutOptions): string {
  const p = prefixFor(options.out);
  const home = options.section === 'home';
  const nav = NAV.map(
    (item) => `<a href="${p}${item.href}"${options.section === item.section ? ' aria-current="page"' : ''}>${item.label}</a>`,
  ).join('');
  const toc =
    options.toc && options.toc.length > 2
      ? `<nav class="toc" aria-label="On this page"><p>On this page</p><ul>${options.toc
          .map((h) => `<li class="toc-${h.level}"><a href="#${h.id}">${h.text}</a></li>`)
          .join('')}</ul></nav>`
      : '';
  const current = sidebarHrefFor(options.out);
  // The landing page has no sidebar on a wide screen, but on a narrow one it is the menu.
  const sidebar = `<nav class="sidebar" id="sidebar" aria-label="Documentation">${SIDEBAR.map(
        (group) =>
          `<section><p>${group.title}</p><ul>${group.items
            .map(
              (item) =>
                `<li><a href="${p}${item.href}"${item.href === current ? ' aria-current="page"' : ''}>${item.label}</a></li>`,
            )
            .join('')}</ul></section>`,
      ).join('')}</nav>`;
  // Only a page that is itself in the sidebar gets a pager; a type page is reached from the type index.
  const index = READING_ORDER.findIndex((item) => item.href === options.out);
  const prev = index > 0 ? READING_ORDER[index - 1] : undefined;
  const next = index >= 0 ? READING_ORDER[index + 1] : undefined;
  const pager =
    home || index < 0
      ? ''
      : `<nav class="pager" aria-label="Previous and next page">${
          prev ? `<a class="prev" href="${p}${prev.href}"><span>Previous</span>${prev.label}</a>` : '<span></span>'
        }${next ? `<a class="next" href="${p}${next.href}"><span>Next</span>${next.label}</a>` : ''}</nav>`;
  const source = options.sourceFile
    ? `<p class="source">This page is generated from <a href="${BLOB}${options.sourceFile}" rel="noreferrer">${options.sourceFile}</a>.</p>`
    : '';
  const bodyClass = [options.wide ? 'wide' : '', options.bodyClass ?? '', home ? '' : 'docs'].filter(Boolean).join(' ');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(options.title)}</title>
<meta name="description" content="${escapeHtml(options.description)}">
<meta property="og:title" content="${escapeHtml(options.title)}">
<meta property="og:description" content="${escapeHtml(options.description)}">
<meta property="og:type" content="website">
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>♥</text></svg>">
<link rel="stylesheet" href="${p}assets/site.css">
${THEME_SCRIPT}
</head>
<body${bodyClass ? ` class="${bodyClass}"` : ''}>
<a class="skip" href="#main">Skip to content</a>
<header class="top"><div class="top-inner">
  <button class="menu-toggle" type="button" aria-controls="sidebar" aria-expanded="false" aria-label="Menu"><span></span></button>
  <a class="brand" href="${p}index.html"><span class="logo" aria-hidden="true">${ICON_LOGO}</span>HealthSpec</a>
  <a class="version" href="${p}changelog.html" title="Changelog">v${VERSION}</a>
  <nav aria-label="Main">${nav}</nav>
  <div class="top-actions">
    <button class="theme-toggle" type="button" aria-label="Toggle dark mode" title="Appearance">${ICON_SUN}${ICON_MOON}</button>
    <a class="gh" href="${GITHUB}" rel="noreferrer" aria-label="GitHub" title="GitHub">${ICON_GITHUB}</a>
  </div>
</div></header>
<div class="page">
${sidebar}
<main id="main">
${options.body}
${pager}
${source}
</main>
${toc}
</div>
<footer>
  <div class="footer-inner">
    <div class="footer-brand">
      <a class="brand" href="${p}index.html"><span class="logo" aria-hidden="true">${ICON_LOGO}</span>HealthSpec</a>
      <p>Apple HealthKit and Android Health Connect behind one specified, tested API for Expo and React Native.</p>
      <p class="pre">v${VERSION} · preview · MIT licensed</p>
    </div>
    <div><p class="footer-title">Get started</p><ul>
      <li><a href="${p}guides/installation.html">Installation</a></li>
      <li><a href="${p}guides/index.html">Guides</a></li>
      <li><a href="${p}migration/from-react-native-healthkit.html">Migrating</a></li>
    </ul></div>
    <div><p class="footer-title">Reference</p><ul>
      <li><a href="${p}types/index.html">Health types</a></li>
      <li><a href="${p}spec.html">Specification</a></li>
      <li><a href="${p}verification.html">Device verification</a></li>
    </ul></div>
    <div><p class="footer-title">Project</p><ul>
      <li><a href="${GITHUB}" rel="noreferrer">GitHub</a></li>
      <li><a href="https://www.npmjs.com/package/@healthspec/expo" rel="noreferrer">npm</a></li>
      <li><a href="${p}changelog.html">Changelog</a></li>
      <li><a href="${p}contributing.html">Contributing</a></li>
    </ul></div>
  </div>
</footer>
${CHROME_SCRIPT}
${options.scripts ?? ''}
</body>
</html>
`;
}
