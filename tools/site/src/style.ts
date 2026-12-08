/** The whole stylesheet: one file, no framework; light and dark follow the reader's system until they pick one. */
export const STYLESHEET = `
:root {
  color-scheme: light;
  --bg: #ffffff;
  --bg-soft: #f6f6f7;
  --fg: #1b1b1f;
  --muted: #67676c;
  --line: #e2e2e3;
  --card: #ffffff;
  --accent: #17634f;
  --accent-strong: #0f4a3a;
  --accent-soft: #e6f4ed;
  --code-bg: #f6f6f7;
  --yes: #2f7a4f;
  --no: #a8a29a;
  --radius: 10px;
  --shadow: 0 1px 2px rgb(16 24 40 / .04), 0 4px 16px -4px rgb(16 24 40 / .08);
  --measure: 48rem;
  --top: 3.75rem;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    color-scheme: dark;
    --bg: #1b1b1f;
    --bg-soft: #161618;
    --fg: #dfdfd6;
    --muted: #98989f;
    --line: #2e2e32;
    --card: #202127;
    --accent: #8de0bb;
    --accent-strong: #b6f0d4;
    --accent-soft: #19352b;
    --code-bg: #161618;
    --yes: #67b98a;
    --no: #6b6862;
  }
}
:root[data-theme="dark"] {
  color-scheme: dark;
  --bg: #1b1b1f;
  --bg-soft: #161618;
  --fg: #dfdfd6;
  --muted: #98989f;
  --line: #2e2e32;
  --card: #202127;
  --accent: #8de0bb;
  --accent-strong: #b6f0d4;
  --accent-soft: #19352b;
  --code-bg: #161618;
  --yes: #67b98a;
  --no: #6b6862;
}

* { box-sizing: border-box; }

html { -webkit-text-size-adjust: 100%; scroll-padding-top: calc(var(--top) + 1rem); }

body {
  margin: 0;
  background: var(--bg);
  color: var(--fg);
  font: 16px/1.7 Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif;
  text-rendering: optimizeLegibility;
  -webkit-font-smoothing: antialiased;
}

code, pre, .mono { font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace; }

a { color: var(--accent); text-decoration: none; }
a:hover { text-decoration: underline; text-underline-offset: 3px; }

.skip { position: absolute; left: -9999px; }
.skip:focus { left: 1rem; top: 1rem; background: var(--card); padding: .5rem 1rem; z-index: 30; border-radius: var(--radius); }

/* ---------------------------------------------------------------- chrome */

.top {
  height: var(--top);
  border-bottom: 1px solid var(--line);
  position: sticky;
  top: 0;
  background: color-mix(in srgb, var(--bg) 88%, transparent);
  backdrop-filter: blur(10px);
  z-index: 20;
}
.top-inner { display: flex; align-items: center; gap: 1rem; height: 100%; max-width: 90rem; margin: 0 auto; padding: 0 1.5rem; }
.brand { display: inline-flex; align-items: center; gap: .5rem; }
.logo { display: inline-grid; place-items: center; width: 1.75rem; height: 1.75rem; border-radius: .5rem; background: var(--accent); }
.logo svg { width: 1.15rem; height: 1.15rem; fill: none; stroke: var(--bg); stroke-width: 1.8; stroke-linejoin: round; stroke-linecap: round; }
.logo svg path:first-child { fill: var(--bg); stroke: none; opacity: .22; }
.version {
  font: 600 .72rem/1 ui-monospace, SFMono-Regular, Menlo, monospace;
  padding: .3rem .5rem;
  border: 1px solid var(--line);
  border-radius: 999px;
  color: var(--muted);
}
.version:hover { color: var(--accent); border-color: var(--accent); text-decoration: none; }
.brand { font-weight: 650; font-size: 1.05rem; color: var(--fg); letter-spacing: -.01em; white-space: nowrap; }
.brand:hover { text-decoration: none; }
.brand span { color: var(--accent); }
.top nav { display: flex; gap: .25rem; margin-left: auto; }
.top nav a { color: var(--muted); font-size: .9rem; font-weight: 500; padding: .4rem .75rem; border-radius: 8px; }
.top nav a:hover { color: var(--fg); background: var(--bg-soft); text-decoration: none; }
.top nav a[aria-current="page"] { color: var(--accent); background: var(--accent-soft); }
.top-actions { display: flex; align-items: center; gap: .25rem; padding-left: 1rem; border-left: 1px solid var(--line); }
.theme-toggle, .gh, .menu-toggle {
  display: inline-grid;
  place-items: center;
  width: 2.25rem;
  height: 2.25rem;
  border: 0;
  border-radius: 8px;
  background: none;
  color: var(--muted);
  cursor: pointer;
}
.theme-toggle:hover, .gh:hover, .menu-toggle:hover { color: var(--fg); background: var(--bg-soft); }
.theme-toggle svg { width: 1.15rem; height: 1.15rem; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
.gh svg { width: 1.2rem; height: 1.2rem; fill: currentColor; }
.theme-toggle .sun { display: none; }
:root[data-theme="dark"] .theme-toggle .sun { display: block; }
:root[data-theme="dark"] .theme-toggle .moon { display: none; }
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) .theme-toggle .sun { display: block; }
  :root:not([data-theme="light"]) .theme-toggle .moon { display: none; }
}
.menu-toggle { display: none; margin-left: -.5rem; }
.menu-toggle span, .menu-toggle span::before, .menu-toggle span::after {
  display: block; width: 1.1rem; height: 2px; background: currentColor; border-radius: 2px; position: relative;
}
.menu-toggle span::before, .menu-toggle span::after { content: ""; position: absolute; left: 0; }
.menu-toggle span::before { top: -6px; }
.menu-toggle span::after { top: 6px; }

.page { display: flex; align-items: flex-start; max-width: 90rem; margin: 0 auto; padding: 0 1.5rem; }
main { flex: 1; min-width: 0; padding: 2.5rem 0 4rem; max-width: var(--measure); margin-inline: auto; }
body.docs main { padding-inline: clamp(1rem, 4vw, 4rem); }
body.wide main { max-width: none; }
body.home { --measure: 72rem; }

/* ---------------------------------------------------------------- sidebar */

.sidebar {
  position: sticky;
  top: var(--top);
  flex: none;
  width: 16rem;
  height: calc(100vh - var(--top));
  overflow-y: auto;
  padding: 1.75rem 1.5rem 2rem 0;
  border-right: 1px solid var(--line);
  font-size: .9rem;
}
.sidebar section + section { margin-top: 1.5rem; }
.sidebar p { margin: 0 0 .35rem; font-weight: 700; font-size: .875rem; color: var(--fg); }
.sidebar ul { list-style: none; margin: 0; padding: 0; }
.sidebar li { margin: 0; }
.sidebar a { display: block; padding: .35rem .65rem; margin-left: -.65rem; border-radius: 6px; color: var(--muted); line-height: 1.45; }
.sidebar a:hover { color: var(--fg); background: var(--bg-soft); text-decoration: none; }
.sidebar a[aria-current="page"] { color: var(--accent); background: var(--accent-soft); font-weight: 600; }
.sidebar p { text-transform: uppercase; letter-spacing: .06em; font-size: .72rem !important; color: var(--muted) !important; }

@media (min-width: 60.01rem) { body.home .sidebar { display: none; } }
@media (max-width: 60rem) {
  .menu-toggle { display: inline-grid; }
  .top nav { display: none; }
  .top-actions { margin-left: auto; border-left: 0; }
  .sidebar {
    position: fixed;
    inset: var(--top) auto 0 0;
    width: min(20rem, 85vw);
    padding: 1.5rem;
    background: var(--bg);
    z-index: 15;
    transform: translateX(-100%);
    transition: transform .2s ease;
  }
  body.sidebar-open .sidebar { transform: none; box-shadow: 0 0 0 100vmax rgb(0 0 0 / .35); }
}

/* ---------------------------------------------------------------- pager */

.pager { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-top: 3.5rem; }
.pager a {
  display: block;
  padding: .8rem 1rem;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  font-weight: 600;
  font-size: .95rem;
}
.pager a:hover { border-color: var(--accent); text-decoration: none; box-shadow: var(--shadow); }
.pager span { display: block; font-size: .78rem; font-weight: 500; color: var(--muted); }
.pager .next { grid-column: 2; text-align: right; }

footer {
  border-top: 1px solid var(--line);
  padding: 3rem 1.5rem 2.5rem;
  color: var(--muted);
  font-size: .875rem;
  background: var(--bg-soft);
}
footer p { margin: .25rem 0; }
.footer-inner { display: grid; grid-template-columns: 2fr repeat(3, 1fr); gap: 2rem; max-width: 72rem; margin: 0 auto; }
.footer-brand p { max-width: 32ch; margin-top: .75rem; }
.footer-title { font-weight: 600; color: var(--fg); margin-bottom: .6rem !important; }
footer ul { list-style: none; margin: 0; padding: 0; }
footer li { margin: .35rem 0; }
footer li a { color: var(--muted); }
footer li a:hover { color: var(--accent); }
@media (max-width: 45rem) { .footer-inner { grid-template-columns: 1fr 1fr; } .footer-brand { grid-column: 1 / -1; } }
.pre { font-size: .8rem; }

/* ---------------------------------------------------------------- prose */

h1 { font-size: 2rem; line-height: 1.25; letter-spacing: -.02em; margin: 0 0 1rem; font-weight: 650; }
h2 {
  font-size: 1.45rem;
  margin: 3rem 0 1rem;
  padding-top: 1.75rem;
  border-top: 1px solid color-mix(in srgb, var(--line) 70%, transparent);
  letter-spacing: -.015em;
  font-weight: 600;
}
h3 { font-size: 1.15rem; margin: 2rem 0 .5rem; font-weight: 600; }
p, ul, ol { margin: 0 0 1rem; }
li { margin: .25rem 0; }
hr { border: 0; border-top: 1px solid var(--line); margin: 2.5rem 0; }
blockquote {
  margin: 1.25rem 0;
  padding: .75rem 1rem;
  border: 0;
  border-left: 3px solid var(--accent);
  border-radius: 0 8px 8px 0;
  background: var(--accent-soft);
  color: var(--fg);
}
blockquote p:last-child { margin: 0; }
strong { font-weight: 600; }

.lede { font-size: 1.1rem; color: var(--muted); }
.crumbs { font-size: .875rem; color: var(--muted); margin-bottom: .5rem; }
.hint { font-size: .9rem; color: var(--muted); }
.source { margin-top: 2rem; padding-top: 1rem; border-top: 1px solid var(--line); font-size: .85rem; color: var(--muted); }

h2 .anchor, h3 .anchor {
  float: left;
  margin-left: -1.1rem;
  width: 1.1rem;
  color: var(--accent);
  opacity: 0;
}
h2:hover .anchor, h3:hover .anchor { opacity: 1; }
@media (max-width: 55rem) { h2 .anchor, h3 .anchor { display: none; } }

code {
  background: var(--code-bg);
  padding: .15em .4em;
  border-radius: 4px;
  font-size: .85em;
  color: var(--accent-strong);
  border: 1px solid color-mix(in srgb, var(--line) 60%, transparent);
  overflow-wrap: break-word;
}
a code { color: inherit; }
pre {
  position: relative;
  background: var(--code-bg);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 1.1rem 1.25rem;
  overflow-x: auto;
  font-size: .875rem;
  line-height: 1.65;
}
pre code { background: none; padding: 0; border: 0; font-size: inherit; color: var(--fg); }
pre .copy {
  position: absolute;
  top: .5rem;
  right: .5rem;
  font: 500 .75rem/1 ui-sans-serif, system-ui, sans-serif;
  padding: .4rem .6rem;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: var(--bg);
  color: var(--muted);
  cursor: pointer;
  opacity: 0;
  transition: opacity .15s;
}
pre:hover .copy, pre .copy:focus { opacity: 1; }
pre[data-lang]::before {
  content: attr(data-lang);
  position: absolute;
  top: .55rem;
  right: .8rem;
  font: 500 .7rem/1 ui-sans-serif, system-ui, sans-serif;
  color: var(--muted);
  transition: opacity .15s;
}
pre[data-lang]:hover::before { opacity: 0; }

/* Tabbed code blocks (sh [pnpm] fences): one pane shows at a time. */
.code-group { margin: 1rem 0; border: 1px solid var(--line); border-radius: 12px; background: var(--code-bg); overflow: hidden; }
.code-group .tabs { display: flex; gap: .25rem; padding: 0 .75rem; border-bottom: 1px solid var(--line); overflow-x: auto; }
.code-group .tabs button {
  font: 500 .8rem/1 ui-sans-serif, system-ui, sans-serif;
  padding: .75rem .6rem .65rem;
  border: 0;
  border-bottom: 2px solid transparent;
  background: none;
  color: var(--muted);
  cursor: pointer;
  white-space: nowrap;
}
.code-group .tabs button:hover { color: var(--fg); }
.code-group .tabs button[aria-selected="true"] { color: var(--fg); border-bottom-color: var(--accent); }
.code-group pre { display: none; margin: 0; border: 0; border-radius: 0; }
.code-group pre[data-active] { display: block; }

/* Shiki: each token carries both themes' colours; pick the one for the current theme. */
.shiki span { color: var(--shiki-light); font-style: var(--shiki-light-font-style); }
:root[data-theme="dark"] .shiki span { color: var(--shiki-dark); font-style: var(--shiki-dark-font-style); }
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) .shiki span { color: var(--shiki-dark); font-style: var(--shiki-dark-font-style); }
}

table {
  border-collapse: separate;
  border-spacing: 0;
  width: 100%;
  margin: 1.25rem 0;
  font-size: .9rem;
  border: 1px solid var(--line);
  border-radius: 12px;
  overflow: hidden;
}
th, td { text-align: left; padding: .65rem .9rem; border: 0; border-bottom: 1px solid var(--line); vertical-align: top; }
tbody tr:last-child td { border-bottom: 0; }
th { font-weight: 600; font-size: .8rem; color: var(--muted); background: var(--bg-soft); }
td code { white-space: nowrap; }
.prose table, .fields, .types, .summary { display: block; overflow-x: auto; white-space: normal; }
@media (min-width: 45rem) { .prose table, .fields, .types, .summary { display: table; } }

/* ---------------------------------------------------------------- table of contents */

.toc {
  position: sticky;
  top: var(--top);
  width: 14rem;
  flex: none;
  padding: 2.5rem 0 2rem 1rem;
  font-size: .82rem;
  max-height: calc(100vh - var(--top));
  overflow-y: auto;
}
.toc p { font-weight: 600; font-size: .82rem; margin: 0 0 .5rem; color: var(--fg); }
.toc ul { list-style: none; margin: 0; padding: 0 0 0 .75rem; border-left: 1px solid var(--line); }
.toc a { color: var(--muted); display: block; padding: .2rem 0; line-height: 1.45; }
.toc a:hover { color: var(--accent); text-decoration: none; }
.toc .toc-3 { padding-left: .9rem; }
@media (max-width: 75rem) { .toc { display: none; } }

/* ---------------------------------------------------------------- landing */

.hero {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
  align-items: center;
  gap: clamp(1.5rem, 5vw, 5rem);
  padding: clamp(2.5rem, 8vw, 6rem) 0 clamp(2rem, 5vw, 4rem);
}
.hero h1 { font-size: clamp(2.5rem, 5.5vw, 4.25rem); line-height: 1.05; letter-spacing: -.045em; font-weight: 700; margin-bottom: 1.25rem; }
.hero h1 span {
  display: block;
  background: linear-gradient(120deg, var(--accent) 20%, #3aa57d);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.hero .lede { max-width: 42ch; font-size: 1.2rem; line-height: 1.6; }
.pill {
  display: inline-flex;
  align-items: center;
  gap: .6rem;
  margin-bottom: 1.5rem;
  padding: .3rem .85rem .3rem .3rem;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--card);
  color: var(--fg);
  font-size: .85rem;
  font-weight: 500;
  box-shadow: var(--shadow);
}
.pill:hover { text-decoration: none; border-color: var(--accent); }
.pill-tag { padding: .2rem .55rem; border-radius: 999px; background: var(--accent); color: var(--bg); font: 600 .72rem/1.2 ui-monospace, monospace; }
.hero-label {
  color: var(--accent);
  font: 600 .78rem/1.5 ui-monospace, monospace;
  letter-spacing: .12em;
  text-transform: uppercase;
  margin-bottom: 1rem;
}
.hero-flow {
  display: grid;
  justify-items: center;
  padding: clamp(1.5rem, 4vw, 3rem);
  border: 1px solid var(--line);
  border-radius: 1.25rem;
  background:
    radial-gradient(circle at 50% 50%, color-mix(in srgb, var(--accent) 14%, transparent), transparent 70%),
    radial-gradient(var(--line) 1px, transparent 1px) 0 0 / 16px 16px,
    var(--bg-soft);
  text-align: center;
  font-size: .92rem;
}
.flow-sources { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; width: 100%; max-width: 22rem; }
.flow-sources span, .flow-app, .hero-flow strong {
  display: grid;
  gap: .15rem;
  padding: .7rem 1rem;
  border: 1px solid var(--line);
  border-radius: .75rem;
  background: var(--bg);
  box-shadow: var(--shadow);
  font-weight: 600;
}
.hero-flow small { font: 500 .68rem/1.3 ui-monospace, monospace; letter-spacing: .04em; color: var(--muted); text-transform: uppercase; }
.hero-flow strong { width: 100%; max-width: 22rem; font-size: 1.05rem; padding: 1rem; }
.hero-flow strong small { color: var(--accent); text-transform: none; letter-spacing: 0; }
.flow-join { display: grid; grid-template-columns: 1fr 1fr; width: 100%; max-width: 22rem; height: 1.75rem; }
.flow-join i { justify-self: center; width: 2px; height: 100%; background: linear-gradient(var(--accent), color-mix(in srgb, var(--accent) 30%, transparent)); }
.hero-flow strong { color: var(--accent); background: var(--accent-soft); border-color: color-mix(in srgb, var(--accent) 35%, var(--line)); }
.flow-line { width: 2px; height: 1.75rem; background: linear-gradient(var(--accent), color-mix(in srgb, var(--accent) 30%, transparent)); }
@media (max-width: 760px) {
  .hero { grid-template-columns: 1fr; }
}
.cta { display: flex; gap: .75rem; flex-wrap: wrap; margin-top: 2rem; }
.install { margin: 1rem 0 0; }
.install code { font-size: .9rem; padding: .45rem .8rem; border: 1px solid var(--line); border-radius: .5rem; background: var(--code-bg); color: var(--fg); user-select: all; }
.button {
  display: inline-block;
  background: var(--accent);
  color: var(--bg);
  padding: .65rem 1.35rem;
  border-radius: 999px;
  font-weight: 600;
  font-size: .95rem;
  border: 1px solid var(--accent);
}
.button:hover { text-decoration: none; background: var(--accent-strong); border-color: var(--accent-strong); box-shadow: var(--shadow); }
.button:first-child::after { content: " →"; }
.button.ghost { background: var(--bg-soft); color: var(--fg); border-color: var(--line); }
.button.ghost::after { content: none; }
.button.ghost:hover { border-color: var(--accent); }
.quick { margin: 1rem 0 2rem; }
.home h2 { border-top: 0; padding-top: 0; margin-top: 4.5rem; font-size: clamp(1.6rem, 3vw, 2rem); letter-spacing: -.025em; }
.home section > p { max-width: 60ch; }

.tiles { display: grid; gap: 1rem; grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr)); counter-reset: tile; }
.tile {
  position: relative;
  background: var(--bg-soft);
  border: 1px solid transparent;
  border-radius: 12px;
  padding: 1.35rem 1.4rem;
}
.tile h3 { margin: 0 0 .45rem; font-size: 1rem; }
@media (min-width: 60rem) { .tiles.features { grid-template-columns: repeat(3, 1fr); } }
.tile-icon { width: 2.25rem; height: 2.25rem; padding: .45rem; margin-bottom: .9rem; border-radius: .6rem; background: var(--accent-soft); fill: none; stroke: var(--accent); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.tile p { margin: 0; color: var(--muted); font-size: .92rem; line-height: 1.6; }
a.tile.link { color: inherit; display: block; border-color: var(--line); background: var(--card); transition: border-color .15s, transform .15s; }
a.tile.link:hover { text-decoration: none; border-color: var(--accent); box-shadow: var(--shadow); transform: translateY(-1px); }
a.tile.link h3 { color: var(--fg); }
a.tile.link::after { content: "↗"; position: absolute; top: 1.1rem; right: 1.2rem; color: var(--muted); }
a.tile.link:hover::after { color: var(--accent); }
.home a.tile.link { counter-increment: tile; padding-top: 1.1rem; }
.home a.tile.link::before {
  content: counter(tile, decimal-leading-zero);
  display: block;
  margin-bottom: 1.5rem;
  font: 600 .8rem/1 ui-monospace, monospace;
  color: var(--accent);
}

.stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--card);
  box-shadow: var(--shadow);
}
.stats div { padding: 1.25rem 1.5rem; }
.stats div + div { border-left: 1px solid var(--line); }
.stats strong { display: block; font-size: 1.9rem; letter-spacing: -.03em; line-height: 1.1; color: var(--accent); font-variant-numeric: tabular-nums; }
.stats span { color: var(--muted); font-size: .88rem; }
@media (max-width: 760px) {
  .stats { grid-template-columns: 1fr 1fr; }
  .stats div:nth-child(3) { border-left: 0; }
  .stats div:nth-child(n + 3) { border-top: 1px solid var(--line); }
}
.verified { margin-top: 1rem; }
.device-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(20rem, 100%), 1fr)); gap: 1rem; margin: 1.5rem 0 1rem; }
.device { padding: 1.4rem 1.5rem; border: 1px solid var(--line); border-radius: 14px; background: var(--card); box-shadow: var(--shadow); }
.device-name { font-weight: 650; font-size: 1.05rem; margin: 0 0 .9rem; display: flex; flex-wrap: wrap; align-items: baseline; gap: .5rem; }
.device-name span { font: 500 .75rem/1 ui-monospace, monospace; color: var(--muted); }
.device ul { list-style: none; padding: 0; margin: 0; }
.device li { position: relative; padding-left: 1.6rem; margin: .55rem 0; color: var(--muted); font-size: .93rem; }
.device li::before { content: "✓"; position: absolute; left: 0; top: .1rem; display: grid; place-items: center; width: 1.1rem; height: 1.1rem; border-radius: 999px; background: var(--accent-soft); color: var(--accent); font-size: .65rem; font-weight: 700; }
.device b { color: var(--fg); }
.summary td:first-child { white-space: nowrap; }
.summary .num { text-align: right; font-variant-numeric: tabular-nums; font-weight: 600; }
.status {
  margin-top: 4rem;
  padding: 1.5rem 1.75rem;
  border-radius: 12px;
  background: var(--accent-soft);
}
.status h2 { margin-top: 0 !important; font-size: 1.25rem !important; }
.status p { color: var(--fg); margin: 0; }

/* ---------------------------------------------------------------- type reference */

.badges { display: flex; gap: .4rem; flex-wrap: wrap; margin: 0 0 1.5rem; }
.badge {
  font-size: .8rem;
  background: var(--code-bg);
  border: 1px solid var(--line);
  border-radius: 999px;
  padding: .15rem .65rem;
  color: var(--muted);
}
.badge.yes { color: var(--yes); border-color: color-mix(in srgb, var(--yes) 35%, var(--line)); }
.badge.no { color: var(--no); }
code.title { background: none; padding: 0; font-size: 1.9rem; }

.cards { display: grid; gap: 1rem; grid-template-columns: repeat(auto-fit, minmax(17rem, 1fr)); }
.card { background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 1.1rem 1.3rem; box-shadow: var(--shadow); }
.card h3 { margin: 0 0 .75rem; font-size: .78rem; text-transform: uppercase; letter-spacing: .04em; color: var(--muted); }
.card.absent { background: none; border-style: dashed; }
.card.absent p { color: var(--muted); font-size: .95rem; margin: 0; }
.card dl { margin: 0; display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: .35rem .9rem; font-size: .92rem; }
.card dt { color: var(--muted); white-space: nowrap; }
.card dd { margin: 0; min-width: 0; overflow-wrap: anywhere; }
.card dd code { overflow-wrap: anywhere; }
.notes li { color: var(--muted); }
.req { color: var(--accent); font-weight: 700; }
.more { color: var(--muted); font-size: .85em; }
.only { font-size: .75rem; color: var(--muted); border: 1px solid var(--line); border-radius: 999px; padding: 0 .4rem; white-space: nowrap; }

/* ---------------------------------------------------------------- type index */

.filters { display: flex; gap: .75rem; flex-wrap: wrap; align-items: center; margin: 1.5rem 0 .5rem; }
.search { flex: 1 1 18rem; }
.filters input[type="search"], .filters select {
  width: 100%;
  font: inherit;
  font-size: .95rem;
  padding: .5rem .7rem;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--card);
  color: var(--fg);
}
.filters select { width: auto; }
.chips { display: flex; gap: .3rem; flex-wrap: wrap; }
.chips button {
  font: inherit;
  font-size: .9rem;
  padding: .45rem .8rem;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--muted);
  border-radius: var(--radius);
  cursor: pointer;
}
.chips button.on { color: var(--bg); background: var(--accent); border-color: var(--accent); }
.count { color: var(--muted); font-size: .9rem; margin: 0 0 1rem; }
.empty { color: var(--muted); }

.types td:first-child { min-width: 14rem; }
.types .desc { display: block; color: var(--muted); font-size: .85rem; }
.types .mark { text-align: center; }
.types .mark .yes { display: inline-grid; place-items: center; width: 1.35rem; height: 1.35rem; border-radius: 999px; background: var(--accent-soft); color: var(--yes); font-size: .75rem; font-weight: 700; }
.types .mark .no { color: var(--no); }
.types tr:hover td { background: var(--accent-soft); }

.visually-hidden {
  position: absolute;
  width: 1px; height: 1px;
  padding: 0; margin: -1px;
  overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0;
}
`;
