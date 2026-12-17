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
/** Where the site is published; canonical URLs, link previews and the sitemap need absolute addresses. */
export const SITE_URL = 'https://dev-eyoungmin.github.io/healthspec/';
/** The absolute URL of a site page; `index.html` is written as its directory, the address people share. */
export const pageUrl = (out: string): string => SITE_URL + out.replace(/(^|\/)index\.html$/, '$1');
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
  /** Keep the page out of search results (the 404 page). */
  noindex?: boolean;
  /** Structured data for search engines, serialized as JSON-LD. */
  jsonLd?: object;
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
      { href: 'guides/comparison.html', label: 'Compared with other libraries' },
      { href: 'guides/index.html', label: 'Guides overview' },
    ],
  },
  {
    title: 'Guides',
    items: [
      { href: 'guides/incremental-sync.html', label: 'Keeping a copy in sync' },
      { href: 'guides/testing.html', label: 'Testing without a device' },
      { href: 'guides/errors.html', label: 'Errors' },
      { href: 'guides/ai-agents.html', label: 'With AI coding agents' },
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
    ],
  },
  {
    title: 'Project',
    items: [
      { href: 'changelog.html', label: 'Changelog' },
      { href: 'contributing.html', label: 'Contributing' },
      { href: 'verification.html', label: 'Device verification' },
    ],
  },
];
const READING_ORDER = SIDEBAR.flatMap((group) => group.items);

/** The sidebar entry a page belongs to: itself, or for a type page, the type reference. */
const sidebarHrefFor = (out: string): string | undefined =>
  READING_ORDER.some((item) => item.href === out) ? out : out.startsWith('types/') ? 'types/index.html' : undefined;

/** Applied in <head>, before paint, so a stored theme never flashes the other one. */
const THEME_SCRIPT = `<script>try{var t=localStorage.getItem('theme');if(t)document.documentElement.dataset.theme=t}catch(e){}</script>`;

/**
 * Theme switch, sidebar drawer, tabbed code, copy buttons, the table of contents' current section, and ⌘K search
 * over assets/search.json (pages, their sections, and every health type).
 */
const CHROME_SCRIPT = `<script>
(function () {
  var root = document.documentElement;
  var base = root.dataset.root || '';
  document.querySelectorAll('[data-set-theme]').forEach(function (b) {
    b.addEventListener('click', function () {
      root.dataset.theme = b.getAttribute('data-set-theme');
      try { localStorage.setItem('theme', root.dataset.theme); } catch (e) {}
    });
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

  var COPY = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>';
  var DONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>';
  document.querySelectorAll('pre').forEach(function (pre) {
    var code = pre.querySelector('code');
    if (!code || !navigator.clipboard) return;
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'copy';
    button.setAttribute('aria-label', 'Copy code');
    button.innerHTML = COPY;
    button.addEventListener('click', function () {
      navigator.clipboard.writeText(code.textContent).then(function () {
        button.innerHTML = DONE;
        setTimeout(function () { button.innerHTML = COPY; }, 1500);
      });
    });
    pre.appendChild(button);
  });

  var tocLinks = Array.prototype.slice.call(document.querySelectorAll('.toc a'));
  if (tocLinks.length && 'IntersectionObserver' in window) {
    var byId = {};
    tocLinks.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
    var visible = {};
    var observer = new IntersectionObserver(function (items) {
      items.forEach(function (item) { visible[item.target.id] = item.isIntersecting; });
      var first = tocLinks.find(function (a) { return visible[a.getAttribute('href').slice(1)]; });
      if (!first) return;
      tocLinks.forEach(function (a) { a.classList.toggle('active', a === first); });
    }, { rootMargin: '0px 0px -60% 0px' });
    Object.keys(byId).forEach(function (id) { var el = document.getElementById(id); if (el) observer.observe(el); });
  }

  var dialog = document.querySelector('.search-dialog');
  if (!dialog) return;
  var input = dialog.querySelector('input');
  var list = dialog.querySelector('ul');
  var index = null, results = [], selected = 0;
  function render() {
    list.textContent = '';
    if (!results.length) {
      var none = document.createElement('li');
      none.className = 'none';
      none.textContent = input.value ? 'No results' : 'Type to search pages, sections and health types';
      list.appendChild(none);
      return;
    }
    results.forEach(function (r, i) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.href = base + r.u;
      if (i === selected) a.setAttribute('aria-selected', 'true');
      [['kind', r.k], ['t', r.t], ['p', r.p]].forEach(function (part) {
        if (!part[1]) return;
        var span = document.createElement('span');
        span.className = part[0];
        span.textContent = part[1];
        a.appendChild(span);
      });
      li.appendChild(a);
      list.appendChild(li);
    });
    var cur = list.querySelector('[aria-selected]');
    if (cur) cur.scrollIntoView({ block: 'nearest' });
  }
  function search() {
    var q = input.value.trim().toLowerCase();
    selected = 0;
    if (!q || !index) { results = []; render(); return; }
    var words = q.split(/\\s+/);
    results = index.map(function (r) {
      var hay = (r.t + ' ' + (r.p || '') + ' ' + (r.d || '')).toLowerCase();
      if (!words.every(function (w) { return hay.indexOf(w) >= 0; })) return null;
      var t = r.t.toLowerCase();
      var score = (t === q ? 0 : t.indexOf(q) === 0 ? 1 : t.indexOf(q) >= 0 ? 2 : 3) + (r.k === 'Section' ? .5 : 0);
      return { r: r, s: score };
    }).filter(Boolean).sort(function (a, b) { return a.s - b.s; }).slice(0, 30).map(function (x) { return x.r; });
    render();
  }
  function open() {
    if (!index) fetch(base + 'assets/search.json').then(function (r) { return r.json(); }).then(function (d) { index = d; search(); });
    dialog.showModal();
    input.select();
    render();
  }
  document.querySelectorAll('.search-trigger').forEach(function (b) { b.addEventListener('click', open); });
  document.addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); dialog.open ? dialog.close() : open(); }
    else if (e.key === '/' && !dialog.open && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); open(); }
    else if (e.key === 'Escape') setOpen(false);
  });
  input.addEventListener('input', search);
  input.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!results.length) return;
      selected = (selected + (e.key === 'ArrowDown' ? 1 : results.length - 1)) % results.length;
      render();
    } else if (e.key === 'Enter' && results[selected]) {
      location.href = base + results[selected].u;
    }
  });
  dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });
})();
</script>`;

const ICON_LOGO = `<svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.3 3 4.5 6.7 4.5c2.1 0 3.7 1.2 4.4 2.6h1.8c.7-1.4 2.3-2.6 4.4-2.6 3.7 0 5.8 3.8 4.3 7.2C19.5 16.4 12 21 12 21Z"/><path class="pulse" d="M5 12h3.2l1.6-3 2.6 6 1.8-3.6H19"/></svg>`;
const ICON_SUN = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>`;
const ICON_MOON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>`;
const ICON_SEARCH = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>`;
const ICON_TOC = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h10M4 18h13"/></svg>`;
const ICON_GITHUB = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></svg>`;

const brand = (p: string) =>
  `<a class="brand" href="${p}index.html"><span class="logo" aria-hidden="true">${ICON_LOGO}</span>HealthSpec</a>`;
const searchButton = (label = 'Search') =>
  `<button class="search-trigger" type="button" aria-label="Search">${ICON_SEARCH}<span>${label}</span><kbd>⌘</kbd><kbd>K</kbd></button>`;
const themeSwitch = `<div class="theme-switch" role="group" aria-label="Theme"><button type="button" data-set-theme="light" aria-label="Light theme">${ICON_SUN}</button><button type="button" data-set-theme="dark" aria-label="Dark theme">${ICON_MOON}</button></div>`;
const githubLink = `<a class="gh" href="${GITHUB}" rel="noreferrer" aria-label="GitHub" title="GitHub">${ICON_GITHUB}</a>`;
const SEARCH_DIALOG = `<dialog class="search-dialog" aria-label="Search the documentation"><div class="search-box">${ICON_SEARCH}<input type="search" placeholder="Search pages, sections, health types" autocomplete="off" spellcheck="false"><kbd>esc</kbd></div><ul role="listbox"></ul></dialog>`;

/** The sidebar group a page sits in, shown above its title like a breadcrumb. */
const groupOf = (href: string | undefined): string | undefined =>
  href ? SIDEBAR.find((g) => g.items.some((i) => i.href === href))?.title : undefined;

export function layout(options: LayoutOptions): string {
  const p = prefixFor(options.out);
  const home = options.section === 'home';
  const nav = NAV.filter((item) => item.section !== 'home')
    .map((item) => `<a href="${p}${item.href}"${options.section === item.section ? ' aria-current="page"' : ''}>${item.label}</a>`)
    .join('');
  const toc =
    options.toc && options.toc.length > 2
      ? `<nav class="toc" aria-label="On this page"><p>${ICON_TOC}On this page</p><ul>${options.toc
          .map((h) => `<li class="toc-${h.level}"><a href="#${h.id}">${h.text.replace(/<a [^>]*>|<\/a>/g, '')}</a></li>`)
          .join('')}</ul></nav>`
      : '';
  const current = sidebarHrefFor(options.out);
  const sidebar = `<aside class="sidebar" id="sidebar" aria-label="Documentation">
  <div class="side-head">${brand(p)}<a class="version" href="${p}changelog.html" title="Changelog">v${VERSION}</a></div>
  ${searchButton()}
  <nav>${SIDEBAR.map(
    (group) =>
      `<section><p>${group.title}</p><ul>${group.items
        .map((item) => `<li><a href="${p}${item.href}"${item.href === current ? ' aria-current="page"' : ''}>${item.label}</a></li>`)
        .join('')}</ul></section>`,
  ).join('')}</nav>
  <div class="side-foot">${githubLink}${themeSwitch}</div>
</aside>`;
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
    ? `<p class="source"><a href="${BLOB}${options.sourceFile}" rel="noreferrer">Edit on GitHub</a> · generated from <code>${options.sourceFile}</code></p>`
    : '';
  const group = home ? undefined : groupOf(current ?? options.out);
  const bodyClass = [options.wide ? 'wide' : '', options.bodyClass ?? '', home ? '' : 'docs'].filter(Boolean).join(' ');
  const topbar = `<header class="top"><div class="top-inner">
  <button class="menu-toggle" type="button" aria-controls="sidebar" aria-expanded="false" aria-label="Menu"><span></span></button>
  ${brand(p)}
  ${home ? `<nav aria-label="Main">${nav}</nav>` : ''}
  <div class="top-actions">${searchButton()}${themeSwitch}${githubLink}</div>
</div></header>`;
  const footer = home
    ? `<footer>
  <div class="footer-inner">
    <div class="footer-brand">
      ${brand(p)}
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
    </ul></div>
    <div><p class="footer-title">Project</p><ul>
      <li><a href="${GITHUB}" rel="noreferrer">GitHub</a></li>
      <li><a href="https://www.npmjs.com/package/@healthspec/expo" rel="noreferrer">npm</a></li>
      <li><a href="${p}changelog.html">Changelog</a></li>
      <li><a href="${p}contributing.html">Contributing</a></li>
      <li><a href="${p}verification.html">Device verification</a></li>
    </ul></div>
  </div>
</footer>`
    : '';

  return `<!doctype html>
<html lang="en" data-root="${p}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(options.title)}</title>
<meta name="description" content="${escapeHtml(options.description)}">
${options.noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${pageUrl(options.out)}">`}
<meta name="theme-color" content="#f5f5f5" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#121212" media="(prefers-color-scheme: dark)">
<meta property="og:site_name" content="HealthSpec">
<meta property="og:type" content="${home ? 'website' : 'article'}">
<meta property="og:url" content="${pageUrl(options.out)}">
<meta property="og:title" content="${escapeHtml(options.title)}">
<meta property="og:description" content="${escapeHtml(options.description)}">
<meta property="og:image" content="${SITE_URL}og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="HealthSpec: Apple HealthKit and Android Health Connect behind one typed, tested API for Expo and React Native">
<meta property="og:locale" content="en_US">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapeHtml(options.title)}">
<meta name="twitter:description" content="${escapeHtml(options.description)}">
<meta name="twitter:image" content="${SITE_URL}og.png">
<link rel="icon" href="${p}favicon.ico" sizes="32x32">
<link rel="icon" href="${p}favicon-48.png" type="image/png" sizes="48x48">
<link rel="icon" href="${p}favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${p}apple-touch-icon.png">
${options.jsonLd ? `<script type="application/ld+json">${JSON.stringify(options.jsonLd).replace(/</g, '\\u003c')}</script>\n` : ''}<link rel="stylesheet" href="${p}assets/site.css">
${THEME_SCRIPT}
</head>
<body${bodyClass ? ` class="${bodyClass}"` : ''}>
<a class="skip" href="#main">Skip to content</a>
${topbar}
<div class="page">
${sidebar}
<main id="main">
${group ? `<p class="group">${group}</p>` : ''}
${options.body}
${pager}
${source}
</main>
${toc}
</div>
${footer}
${SEARCH_DIALOG}
${CHROME_SCRIPT}
${options.scripts ?? ''}
</body>
</html>
`;
}
