import type { SpecBundle } from './load.js';

/**
 * skills/healthspec/types.md: every type id an agent may use, with its value fields and where it can be read and
 * written, so the skill never has to guess identifiers.
 */
export function emitSkillTypes(b: SpecBundle): string {
  const lines = [
    '# HealthSpec type ids',
    '',
    '<!-- GENERATED from spec/schema by `pnpm codegen` — edit the JSON, not this file. -->',
    '',
    `${b.types.length} types. Use these ids — never HealthKit identifiers or Health Connect record names — in \`read\`, \`write\`, \`aggregate\`, permissions and the config plugin.`,
    '',
    'Columns: **iOS** / **Android** — `rw` read and write, `r` read only, `—` not on that platform (rejects with `NOT_SUPPORTED`). **Value** — fields of `record.value`, with their canonical unit; `?` marks optional fields. **Aggregate** — the `fn` values `aggregate` accepts.',
    '',
  ];
  const access = (p: any) => (!p ? '—' : p.read && p.write ? 'rw' : p.read ? 'r' : p.write ? 'w' : '—');
  const field = (name: string, v: any, required: boolean) => {
    const unit = v['x-unit'] ? ` (${v['x-unit']})` : '';
    const only = v['x-platform'] === 'healthkit' ? ' iOS only' : v['x-platform'] === 'healthconnect' ? ' Android only' : '';
    return `\`${name}${required ? '' : '?'}\`${unit}${only}`;
  };
  const byCategory = new Map<string, typeof b.types>();
  for (const t of b.types) {
    const c = t.json['x-healthspec'].category as string;
    byCategory.set(c, [...(byCategory.get(c) ?? []), t]);
  }
  for (const [category, types] of [...byCategory].sort(([a], [z]) => a.localeCompare(z))) {
    lines.push(`## ${category}`, '', '| Type | Kind | iOS | Android | Aggregate | Value |', '|---|---|---|---|---|---|');
    for (const t of [...types].sort((a, z) => a.json.title.localeCompare(z.json.title))) {
      const x = t.json['x-healthspec'];
      const required = new Set<string>(t.json.required ?? []);
      const fields = Object.entries<any>(t.json.properties ?? {}).map(([k, v]) => field(k, v, required.has(k)));
      lines.push(`| \`${t.json.title}\` | ${x.kind} | ${access(x.platforms?.healthkit)} | ${access(x.platforms?.healthconnect)} | ${(x.aggregate ?? []).join(', ') || '—'} | ${fields.join(', ') || '—'} |`);
    }
    lines.push('');
  }
  return lines.join('\n');
}
