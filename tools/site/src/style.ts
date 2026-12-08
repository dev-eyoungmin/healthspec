/**
 * The whole stylesheet: one file, no framework. A neutral palette (greys, black primary), light and dark following
 * the reader's system until they pick one. The only colour is the wordmark, the logo and the semantic callouts.
 */
export const STYLESHEET = `
:root {
  color-scheme: light;
  --bg: #f5f5f5;
  --fg: #0a0a0a;
  --muted: #636363;
  --line: #cccccc80;
  --line-strong: #d4d4d4;
  --card: #f1f1f1;
  --raised: #fafafa;
  --hover: #d1d1d180;
  --primary: #171717;
  --primary-fg: #fafafa;
  --code-bg: #f1f1f1;
  --info: #3080ff;
  --yes: #00a648;
  --no: #a3a3a3;
  --brand-1: #ff4d6d;
  --brand-2: #ff8a3d;
  --brand-3: #1fbf8f;
  --radius: 12px;
  --measure: 46rem;
  --top: 3.5rem;
  --side: 17rem;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    color-scheme: dark;
    --bg: #121212;
    --fg: #ebebeb;
    --muted: #b8b8b8;
    --line: #66666633;
    --line-strong: #333;
    --card: #191919;
    --raised: #1e1e1e;
    --hover: #6868684d;
    --primary: #fafafa;
    --primary-fg: #171717;
    --code-bg: #191919;
    --yes: #3ddc84;
    --no: #6b6b6b;
  }
}
:root[data-theme="dark"] {
  color-scheme: dark;
  --bg: #121212;
  --fg: #ebebeb;
  --muted: #b8b8b8;
  --line: #66666633;
  --line-strong: #333;
  --card: #191919;
  --raised: #1e1e1e;
  --hover: #6868684d;
  --primary: #fafafa;
  --primary-fg: #171717;
  --code-bg: #191919;
  --yes: #3ddc84;
  --no: #6b6b6b;
}

* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; scroll-padding-top: 1.5rem; }
body {
  margin: 0;
  background: var(--bg);
  color: var(--fg);
  font: 16px/1.75 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", "Noto Sans", "Apple SD Gothic Neo", sans-serif;
  -webkit-font-smoothing: antialiased;
}
code, pre, kbd, .mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
svg { flex: none; }

a { color: var(--fg); text-decoration: underline; text-decoration-color: var(--line-strong); text-decoration-thickness: 1px; text-underline-offset: 3px; font-weight: 500; }
a:hover { text-decoration-color: var(--fg); }

.skip { position: absolute; left: -9999px; }
.skip:focus { left: 1rem; top: 1rem; background: var(--raised); padding: .5rem 1rem; z-index: 50; border-radius: 8px; }
.visually-hidden { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }

/* ---------------------------------------------------------------- brand and controls */

.brand { display: inline-flex; align-items: center; gap: .55rem; font-weight: 650; font-size: .98rem; color: var(--fg); text-decoration: none; white-space: nowrap; letter-spacing: -.01em; }
.logo { display: inline-grid; place-items: center; width: 1.6rem; height: 1.6rem; border-radius: .45rem; background: linear-gradient(135deg, var(--brand-1), var(--brand-2)); }
.logo svg { width: 1.05rem; height: 1.05rem; fill: none; stroke: #fff; stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
.logo svg path:first-child { fill: #fff; stroke: none; opacity: .25; }
.version { font: 500 .7rem/1 ui-monospace, monospace; padding: .3rem .45rem; border: 1px solid var(--line); border-radius: 999px; color: var(--muted); text-decoration: none; }
.version:hover { color: var(--fg); }

.search-trigger {
  display: flex; align-items: center; gap: .5rem;
  width: 100%;
  padding: .45rem .5rem .45rem .65rem;
  font: inherit; font-size: .875rem; color: var(--muted);
  background: var(--raised);
  border: 1px solid var(--line);
  border-radius: 8px;
  cursor: pointer;
  transition: background .15s;
}
.search-trigger:hover { background: var(--hover); color: var(--fg); }
.search-trigger svg { width: 1rem; height: 1rem; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
.search-trigger span { flex: 1; text-align: left; }
kbd { font-size: .7rem; line-height: 1; padding: .2rem .35rem; border: 1px solid var(--line); border-radius: 5px; background: var(--bg); color: var(--muted); }

.theme-switch { display: inline-flex; padding: 2px; border: 1px solid var(--line); border-radius: 999px; }
.theme-switch button { display: grid; place-items: center; width: 1.6rem; height: 1.6rem; padding: 0; border: 0; border-radius: 999px; background: none; color: var(--muted); cursor: pointer; }
.theme-switch svg { width: .95rem; height: .95rem; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
.theme-switch button:hover { color: var(--fg); }
:root .theme-switch [data-set-theme="light"], :root[data-theme="dark"] .theme-switch [data-set-theme="dark"] { background: var(--hover); color: var(--fg); }
:root[data-theme="dark"] .theme-switch [data-set-theme="light"] { background: none; color: var(--muted); }
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) .theme-switch [data-set-theme="dark"] { background: var(--hover); color: var(--fg); }
  :root:not([data-theme="light"]) .theme-switch [data-set-theme="light"] { background: none; color: var(--muted); }
}
.gh { display: grid; place-items: center; width: 2rem; height: 2rem; border-radius: 8px; color: var(--fg); }
.gh svg { width: 1.2rem; height: 1.2rem; fill: currentColor; }
.gh:hover { background: var(--hover); }

/* ---------------------------------------------------------------- top bar (landing; every page on a phone) */

.top { position: sticky; top: 0; z-index: 20; height: var(--top); border-bottom: 1px solid var(--line); background: color-mix(in srgb, var(--bg) 85%, transparent); backdrop-filter: blur(12px); }
.top-inner { display: flex; align-items: center; gap: 1.75rem; height: 100%; max-width: 88rem; margin: 0 auto; padding: 0 1.5rem; }
.top nav { display: flex; gap: 1.25rem; }
.top nav a { color: var(--muted); font-size: .875rem; text-decoration: none; }
.top nav a:hover, .top nav a[aria-current="page"] { color: var(--fg); }
.top-actions { display: flex; align-items: center; gap: .5rem; margin-left: auto; }
.top-actions .search-trigger { width: 15rem; }
.menu-toggle { display: none; place-items: center; width: 2rem; height: 2rem; margin-left: -.4rem; border: 0; border-radius: 8px; background: none; color: var(--fg); cursor: pointer; }
.menu-toggle span, .menu-toggle span::before, .menu-toggle span::after { display: block; width: 1.05rem; height: 1.5px; background: currentColor; border-radius: 2px; position: relative; }
.menu-toggle span::before, .menu-toggle span::after { content: ""; position: absolute; left: 0; }
.menu-toggle span::before { top: -5px; }
.menu-toggle span::after { top: 5px; }
body.docs .top { display: none; }

/* ---------------------------------------------------------------- docs layout */

.page { display: flex; align-items: flex-start; }
main { flex: 1; min-width: 0; padding: 3.5rem clamp(1.25rem, 4vw, 4rem) 5rem; }
body.docs main > * { max-width: var(--measure); margin-inline: auto; }
body.wide main > * { max-width: 64rem; }

.sidebar {
  position: sticky; top: 0;
  display: flex; flex-direction: column; gap: .9rem;
  flex: none;
  width: var(--side);
  height: 100vh;
  padding: 1rem .9rem .9rem;
  border-right: 1px solid var(--line);
  background: var(--card);
  font-size: .875rem;
}
body.home .sidebar { display: none; }
.side-head { display: flex; align-items: center; justify-content: space-between; padding: .2rem .25rem; }
.sidebar nav { flex: 1; overflow-y: auto; margin: 0 -.9rem; padding: 0 .9rem; }
.sidebar section + section { margin-top: 1.25rem; }
.sidebar nav p { margin: 0 0 .25rem; padding: 0 .6rem; font-size: .875rem; font-weight: 500; color: var(--fg); }
.sidebar ul { list-style: none; margin: 0 0 0 .6rem; padding: 0 0 0 .5rem; border-left: 1px solid var(--line); }
.sidebar li { margin: .1rem 0; }
.sidebar nav a { position: relative; display: block; padding: .4rem .6rem; border-radius: 8px; color: var(--muted); text-decoration: none; font-weight: 400; line-height: 1.4; transition: background .15s, color .15s; }
.sidebar nav a:hover { background: var(--hover); color: var(--fg); }
.sidebar nav a[aria-current="page"] { background: var(--hover); color: var(--fg); font-weight: 500; }
.sidebar nav a[aria-current="page"]::before { content: ""; position: absolute; left: calc(-.5rem - 1px); top: .45rem; bottom: .45rem; width: 1.5px; background: var(--fg); border-radius: 2px; }
.side-foot { display: flex; align-items: center; justify-content: space-between; padding: .5rem .25rem 0; border-top: 1px solid var(--line); }

.group { margin-bottom: .35rem; font-size: .875rem; font-weight: 500; color: var(--muted); }

@media (max-width: 60rem) {
  body.docs .top { display: block; }
  .menu-toggle { display: inline-grid; }
  .top nav { display: none; }
  .top-actions .search-trigger { width: auto; }
  .top-actions .search-trigger span, .top-actions .search-trigger kbd { display: none; }
  .top-actions .theme-switch { display: none; }
  .sidebar { position: fixed; inset: 0 auto 0 0; z-index: 30; width: min(19rem, 86vw); transform: translateX(-100%); transition: transform .2s ease; }
  body.home .sidebar { display: flex; }
  body.sidebar-open .sidebar { transform: none; box-shadow: 0 0 0 100vmax rgb(0 0 0 / .4); }
  main { padding-top: 2rem; }
}

/* ---------------------------------------------------------------- table of contents */

.toc { position: sticky; top: 0; flex: none; width: 15rem; max-height: 100vh; overflow-y: auto; padding: 3.5rem 1.5rem 2rem 0; font-size: .85rem; }
.toc p { display: flex; align-items: center; gap: .45rem; margin: 0 0 .75rem; color: var(--muted); }
.toc p svg { width: .95rem; height: .95rem; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
.toc ul { list-style: none; margin: 0; padding: 0; border-left: 1px solid var(--line); }
.toc li { margin: 0; }
.toc a { position: relative; display: block; padding: .3rem 0 .3rem .85rem; color: var(--muted); text-decoration: none; font-weight: 400; line-height: 1.45; transition: color .15s; }
.toc a:hover { color: var(--fg); }
.toc a.active { color: var(--fg); }
.toc a.active::before { content: ""; position: absolute; left: -1px; top: .3rem; bottom: .3rem; width: 1.5px; background: var(--fg); }
.toc .toc-3 a { padding-left: 1.6rem; }
@media (max-width: 78rem) { .toc { display: none; } }

/* ---------------------------------------------------------------- prose */

h1 { font-size: 2rem; line-height: 1.2; letter-spacing: -.025em; margin: 0 0 1rem; font-weight: 700; }
h2 { font-size: 1.5rem; line-height: 1.3; margin: 3rem 0 1rem; letter-spacing: -.02em; font-weight: 600; }
h3 { font-size: 1.2rem; margin: 2.25rem 0 .6rem; font-weight: 600; letter-spacing: -.01em; }
h4 { font-size: 1rem; margin: 1.75rem 0 .5rem; font-weight: 600; }
p, ul, ol { margin: 0 0 1.15rem; }
ul, ol { padding-left: 1.4rem; }
li { margin: .35rem 0; }
li::marker { color: var(--muted); }
hr { border: 0; border-top: 1px solid var(--line); margin: 2.5rem 0; }
strong { font-weight: 600; }
.lede { font-size: 1.1rem; color: var(--muted); }
.crumbs { font-size: .875rem; color: var(--muted); margin-bottom: .35rem; }
.crumbs a { color: var(--muted); text-decoration: none; }
.crumbs a:hover { color: var(--fg); }
.hint { font-size: .9rem; color: var(--muted); }

h2 .anchor, h3 .anchor { float: left; margin-left: -1.1rem; width: 1.1rem; color: var(--muted); text-decoration: none; opacity: 0; font-weight: 400; }
h2:hover .anchor, h3:hover .anchor { opacity: 1; }
@media (max-width: 55rem) { h2 .anchor, h3 .anchor { display: none; } }

blockquote {
  position: relative;
  margin: 1.5rem 0;
  padding: .9rem 1.1rem .9rem 2.85rem;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--card);
  font-size: .94rem;
  color: var(--fg);
}
blockquote::before {
  content: "i";
  position: absolute; left: 1rem; top: 1.15rem;
  display: grid; place-items: center;
  width: 1.1rem; height: 1.1rem;
  border-radius: 999px;
  background: var(--info);
  color: #fff;
  font: 700 .7rem/1 Georgia, serif;
}
blockquote p:last-child { margin: 0; }

code { padding: .12em .35em; font-size: .84em; border: 1px solid var(--line); border-radius: 5px; background: var(--code-bg); overflow-wrap: break-word; }
a code { color: inherit; }
pre {
  position: relative;
  margin: 1.25rem 0;
  padding: 1rem 1.1rem;
  overflow-x: auto;
  font-size: .84rem;
  line-height: 1.7;
  background: var(--code-bg);
  border: 1px solid var(--line);
  border-radius: var(--radius);
}
pre code { padding: 0; border: 0; background: none; font-size: inherit; }
pre .copy {
  position: absolute; top: .55rem; right: .55rem;
  display: grid; place-items: center;
  width: 1.9rem; height: 1.9rem;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 7px;
  background: none;
  color: var(--muted);
  cursor: pointer;
  opacity: 0;
  transition: opacity .15s, background .15s;
}
pre .copy svg { width: 1rem; height: 1rem; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
pre:hover .copy, pre .copy:focus { opacity: 1; }
pre .copy:hover { background: var(--hover); color: var(--fg); }
pre[data-lang]::before { content: attr(data-lang); position: absolute; top: .7rem; right: .9rem; font: 500 .68rem/1 ui-monospace, monospace; color: var(--muted); transition: opacity .15s; }
pre[data-lang]:hover::before { opacity: 0; }

.code-group { margin: 1.25rem 0; border: 1px solid var(--line); border-radius: var(--radius); background: var(--code-bg); overflow: hidden; }
.code-group .tabs { display: flex; gap: .25rem; padding: 0 .6rem; border-bottom: 1px solid var(--line); overflow-x: auto; }
.code-group .tabs button {
  font: 500 .8rem/1 -apple-system, BlinkMacSystemFont, sans-serif;
  padding: .75rem .55rem .65rem;
  border: 0; border-bottom: 1.5px solid transparent;
  background: none; color: var(--muted);
  cursor: pointer; white-space: nowrap;
}
.code-group .tabs button:hover { color: var(--fg); }
.code-group .tabs button[aria-selected="true"] { color: var(--fg); border-bottom-color: var(--fg); }
.code-group pre { display: none; margin: 0; border: 0; border-radius: 0; }
.code-group pre[data-active] { display: block; }

.shiki span { color: var(--shiki-light); font-style: var(--shiki-light-font-style); }
:root[data-theme="dark"] .shiki span { color: var(--shiki-dark); font-style: var(--shiki-dark-font-style); }
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) .shiki span { color: var(--shiki-dark); font-style: var(--shiki-dark-font-style); }
}

table { border-collapse: separate; border-spacing: 0; width: 100%; margin: 1.5rem 0; font-size: .9rem; border: 1px solid var(--line); border-radius: var(--radius); overflow: hidden; background: var(--card); }
th, td { text-align: left; padding: .65rem .85rem; border: 0; border-bottom: 1px solid var(--line); vertical-align: top; }
th { font-weight: 500; background: var(--card); }
td { background: var(--bg); }
td + td, th + th { border-left: 1px solid var(--line); }
tbody tr:last-child td { border-bottom: 0; }
td code { white-space: nowrap; }
.prose table, .fields, .types, .summary { display: block; overflow-x: auto; }
@media (min-width: 45rem) { .prose table, .fields, .types, .summary { display: table; } }
@media (max-width: 45rem) { .prose td, .prose th { min-width: 9rem; } .prose td:first-child, .prose th:first-child { min-width: 0; } }

.pager { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-top: 4rem; }
.pager a { display: block; padding: .9rem 1.1rem; border: 1px solid var(--line); border-radius: var(--radius); background: var(--card); text-decoration: none; font-size: .95rem; transition: background .15s; }
.pager a:hover { background: var(--hover); }
.pager span { display: block; font-size: .8rem; font-weight: 400; color: var(--muted); }
.pager .next { grid-column: 2; text-align: right; }
.source { margin-top: 1.5rem; font-size: .85rem; color: var(--muted); }
.source a { color: var(--muted); }
.source code { font-size: .8rem; }

/* ---------------------------------------------------------------- search */

.search-dialog { width: min(36rem, calc(100vw - 2rem)); margin: 12vh auto auto; padding: 0; border: 1px solid var(--line); border-radius: 14px; background: var(--raised); color: var(--fg); box-shadow: 0 24px 64px rgb(0 0 0 / .25); }
.search-dialog::backdrop { background: rgb(0 0 0 / .3); backdrop-filter: blur(2px); }
.search-box { display: flex; align-items: center; gap: .6rem; padding: .85rem 1rem; border-bottom: 1px solid var(--line); }
.search-box svg { width: 1.1rem; height: 1.1rem; fill: none; stroke: var(--muted); stroke-width: 2; stroke-linecap: round; }
.search-box input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; color: var(--fg); font: inherit; font-size: 1rem; }
.search-dialog ul { list-style: none; margin: 0; padding: .4rem; max-height: 60vh; overflow-y: auto; }
.search-dialog li { margin: 0; }
.search-dialog a { display: flex; align-items: baseline; gap: .65rem; padding: .55rem .7rem; border-radius: 8px; text-decoration: none; font-weight: 400; }
.search-dialog a[aria-selected], .search-dialog a:hover { background: var(--hover); }
.search-dialog .kind { flex: none; width: 3.6rem; font-size: .7rem; color: var(--muted); text-transform: uppercase; letter-spacing: .04em; }
.search-dialog .t { font-weight: 500; }
.search-dialog .p { margin-left: auto; font-size: .8rem; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.search-dialog .none { padding: 1.5rem; text-align: center; color: var(--muted); font-size: .9rem; }

/* ---------------------------------------------------------------- landing */

body.home main { padding-top: 0; }
body.home main > * { max-width: 68rem; margin-inline: auto; }
.hero { display: flex; flex-direction: column; align-items: center; text-align: center; padding: clamp(4.5rem, 14vh, 9rem) 0 3.5rem; }
.pill { display: inline-flex; align-items: center; gap: .35rem; margin-bottom: 1.75rem; padding: .3rem .8rem; border: 1px solid var(--line-strong); border-radius: 999px; font-size: .8rem; font-weight: 500; color: var(--fg); text-decoration: none; background: var(--raised); }
.pill:hover { background: var(--hover); }
.hero h1 { margin: 0; line-height: 1; }
.wordmark {
  display: inline-block;
  padding: 0 .05em .12em;
  font-size: clamp(3.5rem, 11vw, 8.5rem);
  font-weight: 800;
  letter-spacing: -.055em;
  background: linear-gradient(100deg, var(--brand-1) 0%, var(--brand-2) 45%, var(--brand-3) 100%);
  -webkit-background-clip: text; background-clip: text; color: transparent;
}
.hero .lede { max-width: 36rem; margin: 1.5rem 0 0; font-size: 1.15rem; line-height: 1.65; }
.cta { display: flex; justify-content: center; gap: .65rem; flex-wrap: wrap; margin: 2rem 0 0; }
.button { display: inline-flex; align-items: center; padding: .55rem 1.2rem; border: 1px solid var(--primary); border-radius: 999px; background: var(--primary); color: var(--primary-fg); font-size: .9rem; font-weight: 500; text-decoration: none; transition: opacity .15s; }
.button:hover { opacity: .85; }
.button.ghost { background: var(--raised); color: var(--fg); border-color: var(--line-strong); }
.button.ghost:hover { opacity: 1; background: var(--hover); }
.install { display: inline-flex; align-items: center; gap: .6rem; margin: 1.25rem 0 0; padding: .45rem .9rem; border: 1px solid var(--line); border-radius: 10px; background: var(--card); font: .85rem/1.4 ui-monospace, monospace; color: var(--muted); }
.install code { padding: 0; border: 0; background: none; font-size: inherit; color: var(--fg); user-select: all; }

.home h2 { margin-top: 5rem; font-size: clamp(1.5rem, 3vw, 1.9rem); letter-spacing: -.03em; }
.home section > p { max-width: 62ch; }
.quick { margin-top: 1rem; }

.stats { display: grid; grid-template-columns: repeat(4, 1fr); border: 1px solid var(--line); border-radius: 16px; background: var(--card); overflow: hidden; }
.stats div { padding: 1.4rem 1.5rem; }
.stats div + div { border-left: 1px solid var(--line); }
.stats strong { display: block; font-size: 2rem; font-weight: 700; letter-spacing: -.04em; line-height: 1.1; font-variant-numeric: tabular-nums; }
.stats span { color: var(--muted); font-size: .875rem; }
@media (max-width: 760px) {
  .stats { grid-template-columns: 1fr 1fr; }
  .stats div:nth-child(3) { border-left: 0; }
  .stats div:nth-child(n + 3) { border-top: 1px solid var(--line); }
}

.tiles { display: grid; gap: 1rem; grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr)); counter-reset: tile; }
@media (min-width: 60rem) { .tiles.features { grid-template-columns: repeat(3, 1fr); } }
.tile { position: relative; padding: 1.35rem 1.4rem; border: 1px solid var(--line); border-radius: 16px; background: var(--card); }
.tile h3 { margin: 0 0 .4rem; font-size: 1rem; }
.tile p { margin: 0; color: var(--muted); font-size: .92rem; line-height: 1.65; }
.tile-icon { width: 2.1rem; height: 2.1rem; padding: .42rem; margin-bottom: 1rem; border: 1px solid var(--line); border-radius: 9px; background: var(--raised); fill: none; stroke: var(--fg); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
a.tile.link { display: block; color: inherit; text-decoration: none; font-weight: 400; transition: background .15s; }
a.tile.link:hover { background: var(--hover); }
a.tile.link::after { content: "→"; position: absolute; top: 1.15rem; right: 1.3rem; color: var(--muted); transition: transform .15s; }
a.tile.link:hover::after { transform: translateX(3px); color: var(--fg); }
.home a.tile.link { counter-increment: tile; }
.home a.tile.link::before { content: counter(tile, decimal-leading-zero); display: block; margin-bottom: 1.25rem; font: 500 .75rem/1 ui-monospace, monospace; color: var(--muted); }

.summary td:first-child { white-space: nowrap; }
.summary .num { text-align: right; font-variant-numeric: tabular-nums; font-weight: 600; }

.device-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(20rem, 100%), 1fr)); gap: 1rem; margin: 1.5rem 0 1rem; }
.device { padding: 1.4rem 1.5rem; border: 1px solid var(--line); border-radius: 16px; background: var(--card); }
.device-name { display: flex; flex-wrap: wrap; align-items: baseline; gap: .5rem; margin: 0 0 .9rem; font-weight: 650; font-size: 1.05rem; }
.device-name span { font: 400 .75rem/1 ui-monospace, monospace; color: var(--muted); }
.device ul { list-style: none; padding: 0; margin: 0; }
.device li { position: relative; padding-left: 1.65rem; margin: .55rem 0; color: var(--muted); font-size: .93rem; }
.device li::before { content: "✓"; position: absolute; left: 0; top: .2rem; display: grid; place-items: center; width: 1.1rem; height: 1.1rem; border-radius: 999px; background: color-mix(in srgb, var(--yes) 18%, transparent); color: var(--yes); font-size: .65rem; font-weight: 700; }
.device b { color: var(--fg); font-weight: 600; }

footer { margin-top: 6rem; padding: 3rem 1.5rem; border-top: 1px solid var(--line); color: var(--muted); font-size: .875rem; }
footer p { margin: .25rem 0; }
.footer-inner { display: grid; grid-template-columns: 2fr repeat(3, 1fr); gap: 2rem; max-width: 68rem; margin: 0 auto; }
.footer-brand p { max-width: 32ch; margin-top: .75rem; }
.footer-title { margin-bottom: .6rem !important; font-weight: 500; color: var(--fg); }
footer ul { list-style: none; margin: 0; padding: 0; }
footer li { margin: .4rem 0; }
footer li a { color: var(--muted); text-decoration: none; font-weight: 400; }
footer li a:hover { color: var(--fg); }
.pre { font-size: .8rem; }
@media (max-width: 45rem) { .footer-inner { grid-template-columns: 1fr 1fr; } .footer-brand { grid-column: 1 / -1; } }

/* ---------------------------------------------------------------- type reference */

.badges { display: flex; gap: .4rem; flex-wrap: wrap; margin: 0 0 1.75rem; }
.badge { font-size: .78rem; font-weight: 500; padding: .2rem .65rem; border: 1px solid var(--line); border-radius: 999px; background: var(--card); color: var(--muted); }
.badge.yes { color: var(--yes); border-color: color-mix(in srgb, var(--yes) 35%, var(--line)); }
.badge.no { color: var(--no); }
code.title { padding: 0; border: 0; background: none; font-size: 1.85rem; letter-spacing: -.02em; }

.cards { display: grid; gap: 1rem; grid-template-columns: repeat(auto-fit, minmax(17rem, 1fr)); }
.card { padding: 1.1rem 1.25rem; border: 1px solid var(--line); border-radius: var(--radius); background: var(--card); }
.card h3 { margin: 0 0 .8rem; font-size: .75rem; font-weight: 500; text-transform: uppercase; letter-spacing: .06em; color: var(--muted); }
.card.absent { background: none; border-style: dashed; }
.card.absent p { margin: 0; color: var(--muted); font-size: .95rem; }
.card dl { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: .4rem .9rem; margin: 0; font-size: .9rem; }
.card dt { color: var(--muted); white-space: nowrap; }
.card dd { margin: 0; min-width: 0; overflow-wrap: anywhere; }
.card dd code { overflow-wrap: anywhere; white-space: normal; }
.notes li { color: var(--muted); }
.req { color: var(--brand-1); font-weight: 700; }
.more { color: var(--muted); font-size: .85em; }
.only { font-size: .75rem; color: var(--muted); border: 1px solid var(--line); border-radius: 999px; padding: 0 .4rem; white-space: nowrap; }

.filters { display: flex; gap: .6rem; flex-wrap: wrap; align-items: center; margin: 1.75rem 0 .6rem; }
.search { flex: 1 1 18rem; }
.filters input[type="search"], .filters select { width: 100%; padding: .5rem .75rem; font: inherit; font-size: .9rem; color: var(--fg); background: var(--raised); border: 1px solid var(--line); border-radius: 8px; }
.filters input[type="search"]:focus, .filters select:focus { outline: 2px solid var(--line-strong); outline-offset: 1px; }
.filters select { width: auto; }
.chips { display: flex; gap: 2px; padding: 2px; border: 1px solid var(--line); border-radius: 9px; background: var(--card); }
.chips button { padding: .35rem .75rem; font: inherit; font-size: .85rem; color: var(--muted); background: none; border: 0; border-radius: 7px; cursor: pointer; }
.chips button:hover { color: var(--fg); }
.chips button.on { color: var(--fg); background: var(--raised); box-shadow: 0 1px 2px rgb(0 0 0 / .08); font-weight: 500; }
.count { color: var(--muted); font-size: .875rem; margin: 0 0 1rem; }
.empty { color: var(--muted); }
.types td:first-child { min-width: 14rem; }
.types td:first-child a { text-decoration: none; }
.types .desc { display: block; margin-top: .2rem; color: var(--muted); font-size: .85rem; }
.types .mark { text-align: center; }
.types .mark .yes { display: inline-grid; place-items: center; width: 1.3rem; height: 1.3rem; border-radius: 999px; background: color-mix(in srgb, var(--yes) 16%, transparent); color: var(--yes); font-size: .72rem; font-weight: 700; }
.types .mark .no { color: var(--no); }
.types tr:hover td { background: var(--card); }
`;
