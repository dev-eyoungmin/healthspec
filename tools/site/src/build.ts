/**
 * Builds the documentation site published at https://dev-eyoungmin.github.io/healthspec/.
 *
 * Everything on it comes from the repository: the guides and the specification are the markdown files, and the
 * type reference is generated from `spec/schema` — the same source the TypeScript, Swift, Kotlin and Dart
 * definitions are generated from, so the site cannot drift from what the packages do.
 *
 * `pnpm site` writes `site/`; `pnpm site:serve` looks at it.
 */
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSpec } from '../../codegen/src/load.js';
import { highlightAll } from './highlight.js';
import { GITHUB, layout, pageUrl, renderMarkdown, SITE_URL, VERSION } from './pages.js';
import { categoriesOf, entryFor, typeIndexPage, typePage, type TypeEntry } from './types-pages.js';
import { STYLESHEET } from './style.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = path.join(ROOT, 'site');

/** Markdown documents rendered as they are, with their links rewritten to site pages. */
const DOCUMENTS: Array<{ source: string; out: string; section?: string; title?: string; description: string }> = [
  { source: 'spec/SPEC.md', out: 'spec.html', section: 'spec', description: 'The specification every HealthSpec provider implements: types, permissions, reads, aggregation, writes, cursors and errors.' },
  { source: 'docs/guides/installation.md', out: 'guides/installation.html', section: 'guides', description: 'Installing @healthspec/expo: which package to install, requirements, the config plugin, a development build and the first read.' },
  { source: 'docs/guides/comparison.md', out: 'guides/comparison.html', section: 'guides', description: 'HealthSpec compared with react-native-healthkit, react-native-health and react-native-health-connect: one API for iOS and Android.' },
  { source: 'docs/guides/incremental-sync.md', out: 'guides/incremental-sync.html', section: 'guides', description: 'Keeping a copy of health data in sync: cursors, at-least-once delivery, expired cursors and background work on both platforms.' },
  { source: 'docs/guides/testing.md', out: 'guides/testing.html', section: 'guides', description: 'Testing an app that reads health data, without a device: MockProvider, denied permissions, missing platforms and empty stores.' },
  { source: 'docs/guides/ai-agents.md', out: 'guides/ai-agents.html', section: 'guides', description: 'Using HealthSpec with AI coding agents: the agent skill shipped in @healthspec/expo, how to install it, and llms.txt.' },
  { source: 'docs/guides/errors.md', out: 'guides/errors.html', section: 'guides', description: 'Every HealthSpec error code, what causes it, and what an app should do about it.' },
  { source: 'docs/migration/from-react-native-healthkit.md', out: 'migration/from-react-native-healthkit.html', section: 'guides', description: 'Moving an app from @kingstinct/react-native-healthkit to HealthSpec.' },
  { source: 'docs/migration/from-react-native-health-connect.md', out: 'migration/from-react-native-health-connect.html', section: 'guides', description: 'Moving an app from react-native-health-connect to HealthSpec.' },
  { source: 'docs/migration/from-react-native-health.md', out: 'migration/from-react-native-health.html', section: 'guides', description: 'Moving an app from react-native-health to HealthSpec.' },
  { source: 'docs/NATIVE-VERIFICATION.md', out: 'verification.html', description: 'What has been verified on real devices, and what is still open.' },
  { source: 'CONTRIBUTING.md', out: 'contributing.html', description: 'How to add a health type, change a mapping, implement a provider, and release.' },
  { source: 'CHANGELOG.md', out: 'changelog.html', description: 'What changed in each release of the HealthSpec packages.' },
];

const written: string[] = [];

/** One entry of assets/search.json: kind, title, URL, parent page, and text searched but not shown. */
interface SearchEntry { k: string; t: string; u: string; p?: string; d?: string }
const searchIndex: SearchEntry[] = [];
const plain = (html: string) => html.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
async function write(out: string, contents: string): Promise<void> {
  const file = path.join(OUT, out);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, out.endsWith('.html') ? highlightAll(contents) : contents);
  written.push(out);
}

function landing(entries: TypeEntry[]): string {
  const both = entries.filter((e) => e.ios && e.android).length;
  const ios = entries.filter((e) => e.ios && !e.android).length;
  const android = entries.filter((e) => e.android && !e.ios).length;

  const body = `
<section class="hero" aria-labelledby="home-title">
  <a class="pill" href="changelog.html">v${VERSION} · what's new <span aria-hidden="true">→</span></a>
  <h1 id="home-title"><span class="wordmark">HealthSpec</span></h1>
  <p class="lede">Apple HealthKit and Android Health Connect in one typed API for Expo and React Native.
  ${entries.length} health types, canonical units, errors you can branch on.</p>
  <p class="cta">
    <a class="button" href="guides/installation.html">Read the docs</a>
    <a class="button ghost" href="https://github.com/dev-eyoungmin/healthspec" rel="noreferrer">GitHub</a>
  </p>
  <p class="install"><span aria-hidden="true">$</span><code>npx expo install @healthspec/expo</code></p>
</section>

<section class="stats" aria-label="At a glance">
  <div><strong>${entries.length}</strong><span>health types</span></div>
  <div><strong>${both}</strong><span>on both platforms</span></div>
  <div><strong>8</strong><span>typed error codes</span></div>
  <div><strong>2</strong><span><a href="verification.html">platforms tested on devices</a></span></div>
</section>

<section class="quick" id="quick-start">
<h2>Read your first health record</h2>
<p>Install with <code>npx expo install @healthspec/expo</code>, list the types you use in the config plugin, and
make a development build — the <a href="guides/installation.html">installation guide</a> walks through each step.
Or run the <a href="https://github.com/dev-eyoungmin/healthspec/tree/main/example">example app</a> from the repository. Use Expo Go for mock data or a development build for native health data.</p>
<pre><code class="language-ts">import { HealthStore } from '@healthspec/expo';

const store = HealthStore.default();
const end = new Date();
const start = new Date(end.getTime() - 7 * 86_400_000);

await store.requestSupportedPermissions({ read: ['steps'] });
const steps = await store.read('steps', { start, end });</code></pre>
</section>

<section aria-labelledby="tasks-title">
<h2 id="tasks-title">What are you building?</h2>
<div class="tiles">
  <a class="tile link" href="guides/incremental-sync.html"><h3>Sync changes</h3><p>Keep a local copy current with cursors and incremental updates.</p></a>
  <a class="tile link" href="guides/testing.html"><h3>Test a health screen</h3><p>Exercise permissions, empty results, and expired cursors with mock data.</p></a>
  <a class="tile link" href="types/index.html"><h3>Check platform support</h3><p>Look up fields, units, and platform mappings for each health type.</p></a>
</div>
</section>

<section>
<h2 id="what">What it decides for you</h2>
<div class="tiles features">
  <div class="tile">
    <svg class="tile-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17h18M6 17v-3M10 17v-5M14 17v-3M18 17v-5"/></svg>
    <h3>Canonical units</h3>
    <p>Kilograms, meters, percent 0–100 — converted before the record reaches your app, whichever platform it came
    from. Conversions for display live in <code>units</code>.</p>
  </div>
  <div class="tile">
    <svg class="tile-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/></svg>
    <h3>Differences, written down</h3>
    <p>HealthKit never reveals read permission; Health Connect cursors expire after 30 days; sleep stages become
    sessions. Each is a clause in the <a href="spec.html">specification</a>, not a surprise in production.</p>
  </div>
  <div class="tile">
    <svg class="tile-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3v6a6 6 0 0 0 6 6h6"/><path d="M15 12l3 3-3 3M6 21v-6"/></svg>
    <h3>Errors you can branch on</h3>
    <p>Eight codes cross the native boundary, never a platform message. HealthKit's uncatchable exceptions are
    caught natively and become <a href="guides/errors.html">ordinary rejections</a>.</p>
  </div>
  <div class="tile">
    <svg class="tile-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3v6L4 19a1.5 1.5 0 0 0 1.3 2h13.4a1.5 1.5 0 0 0 1.3-2L15 9V3M8 3h8M7 15h10"/></svg>
    <h3>Testable without a device</h3>
    <p><code>MockProvider</code> produces denied permissions, missing types, expired cursors and empty stores — and
    it is what runs in Expo Go, so a screen can be <a href="guides/testing.html">built before the build</a>.</p>
  </div>
  <div class="tile">
    <svg class="tile-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 0 1-14.3 4.9M4 12A8 8 0 0 1 18.3 7.1"/><path d="M18 3v4h-4M6 21v-4h4"/></svg>
    <h3>Sync that survives a crash</h3>
    <p><code>syncTypes</code> stores a cursor only after its batch is handled, resyncs when one expires, and
    <code>readChunks</code> walks a year of history <a href="guides/incremental-sync.html">a week at a time</a>.</p>
  </div>
  <div class="tile">
    <svg class="tile-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l5 5L20 6"/></svg>
    <h3>Configuration checked</h3>
    <p>The config plugin derives entitlements, usage descriptions and Android permissions from the types you list;
    <code>npx @healthspec/cli doctor</code> finds what App Review and Play Console would reject.</p>
  </div>
</div>
</section>

<section>
<h2 id="types">${entries.length} types, and what has them</h2>
<table class="summary">
  <tbody>
    <tr><td><a href="types/index.html#">Both platforms</a></td><td class="num">${both}</td><td>the same call works on iOS and Android</td></tr>
    <tr><td>Apple HealthKit only</td><td class="num">${ios}</td><td><code>store.support(type)</code> names the nearest Android counterpart</td></tr>
    <tr><td>Android Health Connect only</td><td class="num">${android}</td><td>…and the nearest iOS one</td></tr>
  </tbody>
</table>
<p>Every type page lists its fields, units, aggregation functions and the exact HealthKit identifier or Health
Connect record it maps to. <a href="types/index.html">Browse the type reference</a></p>
</section>

<section>
<h2 id="packages">Packages</h2>
<table class="summary">
  <tbody>
    <tr><td><code>@healthspec/expo</code></td><td>Expo / React Native module — the one an app installs. ESM and CommonJS.</td></tr>
    <tr><td><code>@healthspec/core</code></td><td>Provider contract, <code>HealthStore</code>, <code>MockProvider</code>, cursors, buckets, <code>syncTypes</code>. No React Native.</td></tr>
    <tr><td><code>@healthspec/schema</code></td><td>Generated types, mapping tables, unit helpers.</td></tr>
    <tr><td><code>@healthspec/conformance</code></td><td>The suite a provider has to pass to claim compatibility.</td></tr>
    <tr><td><code>@healthspec/cli</code></td><td><code>healthspec doctor</code>, <code>healthspec mapping &lt;type&gt;</code>.</td></tr>
  </tbody>
</table>
</section>

`;

  return layout({
    out: 'index.html',
    title: 'HealthSpec — Apple HealthKit and Health Connect in one API for Expo and React Native',
    description: `Open-source health data SDK for Expo and React Native: read and write Apple HealthKit and Android Health Connect through one typed API. ${entries.length} health types, canonical units, typed errors, verified on devices.`,
    section: 'home',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'WebSite', name: 'HealthSpec', url: SITE_URL },
        {
          '@type': 'SoftwareSourceCode',
          name: 'HealthSpec',
          description: 'A specification and SDK that puts Apple HealthKit and Android Health Connect behind one typed, tested API for Expo and React Native.',
          url: SITE_URL,
          codeRepository: GITHUB,
          programmingLanguage: ['TypeScript', 'Swift', 'Kotlin'],
          runtimePlatform: ['iOS', 'Android', 'React Native', 'Expo'],
          license: 'https://opensource.org/licenses/MIT',
          version: VERSION,
          keywords: 'HealthKit, Health Connect, Expo, React Native, health data, fitness, steps, heart rate, sleep',
        },
      ],
    },
    body,
    bodyClass: 'home',
  });
}

function guidesIndex(): string {
  const card = (href: string, title: string, blurb: string) =>
    `<a class="tile link" href="${href}"><h3>${title}</h3><p>${blurb}</p></a>`;
  const body = `
<h1>Guides</h1>
<p class="lede">The problems every app that reads health data runs into, and what this SDK decides about them.</p>
<div class="tiles">
${card('installation.html', 'Installation', 'Which package to install, requirements, the config plugin, a development build, and the first read.')}
${card('comparison.html', 'Compared with other libraries', 'What one API over HealthKit and Health Connect gives you, and which platform features stay available.')}
${card('incremental-sync.html', 'Keeping a copy in sync', 'Cursors, at-least-once delivery, expired cursors, background work on iOS and Android, and the two record shapes a mirror has to handle.')}
${card('testing.html', 'Testing without a device', 'MockProvider: denied permissions, a platform that lacks the type, expired cursors, an empty store — and the conformance suite against your own provider.')}
${card('ai-agents.html', 'With AI coding agents', 'The agent skill in the package — rules, examples and every type id — and llms.txt, so Claude Code and other agents write correct HealthSpec code.')}
${card('errors.html', 'Errors, and what to do about them', 'Every code that crosses the boundary, what causes it, and the two cases that look like errors but are not.')}
</div>
<h2 id="migration">Coming from another library</h2>
<div class="tiles">
${card('../migration/from-react-native-healthkit.html', 'from react-native-healthkit', 'Identifier-by-identifier, with the units that change.')}
${card('../migration/from-react-native-health-connect.html', 'from react-native-health-connect', 'Records to types, permissions to declarations.')}
${card('../migration/from-react-native-health.html', 'from react-native-health', 'The callback API to promises, and what has no counterpart.')}
</div>
<h2 id="more">Also</h2>
<ul>
  <li><a href="../spec.html">The specification</a> — what a provider must do, clause by clause.</li>
  <li><a href="../types/index.html">Health types</a> — fields, units and platform mapping for each of them.</li>
  <li><a href="../contributing.html">Contributing</a> — adding a type, changing a mapping, implementing a provider.</li>
  <li><a href="../changelog.html">Changelog</a>.</li>
</ul>
`;
  return layout({
    out: 'guides/index.html',
    title: 'Guides · HealthSpec',
    description: 'Guides for syncing health data, testing without a device, handling errors, and migrating from other React Native health libraries.',
    section: 'guides',
    body,
  });
}

/** 404 on GitHub Pages: same shell, so a mistyped type id still offers the browser. */
function notFound(): string {
  return layout({
    out: '404.html',
    title: 'Not found · HealthSpec',
    description: 'That page does not exist.',
    noindex: true,
    body: `<h1>Not found</h1>
<p class="lede">That page does not exist. If you were looking for a health type, the
<a href="types/index.html">type browser</a> searches all of them.</p>`,
  });
}

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });

const bundle = await loadSpec(ROOT);
const entries = bundle.types.map(entryFor).sort((a, b) => a.id.localeCompare(b.id));
const byId = new Map(bundle.types.map((t) => [t.json.title as string, t]));

await write('index.html', landing(entries));
await write('guides/index.html', guidesIndex());
await write('404.html', notFound());
await write('types/index.html', typeIndexPage(entries, categoriesOf(entries)));
for (const entry of entries) await write(`types/${entry.id}.html`, typePage(byId.get(entry.id)!, bundle, entry));

const docTitles = new Map<string, string>();
for (const doc of DOCUMENTS) {
  const source = await readFile(path.join(ROOT, doc.source), 'utf8');
  const rendered = renderMarkdown(source, doc.source, doc.out);
  const pageTitle = doc.title ?? rendered.title ?? doc.out;
  docTitles.set(doc.out, plain(pageTitle));
  searchIndex.push({ k: 'Page', t: pageTitle, u: doc.out, d: doc.description });
  for (const h of rendered.headings) searchIndex.push({ k: 'Section', t: plain(h.text), u: `${doc.out}#${h.id}`, p: pageTitle });
  await write(
    doc.out,
    layout({
      out: doc.out,
      title: `${doc.title ?? rendered.title ?? doc.out} · HealthSpec`,
      description: doc.description,
      body: `<article class="prose">${rendered.html}</article>`,
      toc: rendered.headings,
      sourceFile: doc.source,
      ...(doc.section ? { section: doc.section } : {}),
    }),
  );
}

searchIndex.push(
  { k: 'Page', t: 'Overview', u: 'index.html' },
  { k: 'Page', t: 'Guides', u: 'guides/index.html' },
  { k: 'Page', t: 'Health types', u: 'types/index.html', d: 'type reference browser' },
);
for (const e of entries) searchIndex.push({ k: 'Type', t: e.id, u: `types/${e.id}.html`, d: `${e.description} ${e.category}` });
await write('assets/search.json', JSON.stringify(searchIndex));
await write('assets/site.css', STYLESHEET);
// GitHub Pages runs Jekyll otherwise, which drops files beginning with an underscore.
await write('.nojekyll', '');
for (const file of ['og.png', 'favicon.svg', 'favicon.ico', 'favicon-48.png', 'apple-touch-icon.png'])
  await cp(path.join(ROOT, 'tools/site/static', file), path.join(OUT, file));
// Every page but the 404, for search engines. On a project site robots.txt is not read (crawlers look only at the
// domain root), so the sitemap is submitted in Google Search Console and Bing Webmaster Tools instead.
const pages = written.filter((out) => out.endsWith('.html') && out !== '404.html');
await write(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages
    .map((out) => `  <url><loc>${pageUrl(out)}</loc></url>`)
    .join('\n')}\n</urlset>\n`,
);
// llms.txt (llmstxt.org): what an AI coding agent should read first, as links to the pages above.
await write(
  'llms.txt',
  `# HealthSpec

> One API for Apple HealthKit and Android Health Connect in React Native / Expo (\`@healthspec/expo\`), defined by
> a specification with ${entries.length} health types. Values are in canonical units; platform differences are declared
> through \`store.capabilities()\` and \`store.support(type)\`.

Install with \`npx expo install @healthspec/expo\`, list the type ids the app reads and writes in the config plugin,
then \`const store = HealthStore.default()\`. Type ids are snake_case (\`steps\`, \`heart_rate\`, \`sleep_session\`).

The package ships an agent skill with rules, examples and every type id: \`node_modules/@healthspec/expo/skills/healthspec/SKILL.md\`
(also on GitHub: https://github.com/dev-eyoungmin/healthspec/tree/main/skills/healthspec).

## Docs

${DOCUMENTS.filter((d) => d.out !== 'verification.html')
  .map((d) => `- [${docTitles.get(d.out) ?? d.out}](${pageUrl(d.out)}): ${d.description}`)
  .join('\n')}

## Reference

- [Health types](${pageUrl('types/index.html')}): every type id with its fields, units and platform mapping
- [JSON Schemas](https://github.com/dev-eyoungmin/healthspec/tree/main/spec/schema): the specification's types as JSON Schema
`,
);
await cp(path.join(ROOT, 'LICENSE'), path.join(OUT, 'LICENSE'));

console.log(`✔ site: ${written.length} files in site/, ${entries.length} of them type pages`);
console.log('  open site/index.html, or run `pnpm site:serve`');
