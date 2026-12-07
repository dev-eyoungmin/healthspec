# @healthspec/schema

[![npm](https://img.shields.io/npm/v/@healthspec/schema?color=17634f)](https://www.npmjs.com/package/@healthspec/schema) [![CI](https://github.com/dev-eyoungmin/healthspec/actions/workflows/ci.yml/badge.svg)](https://github.com/dev-eyoungmin/healthspec/actions/workflows/ci.yml) [![license](https://img.shields.io/npm/l/@healthspec/schema?color=17634f)](https://github.com/dev-eyoungmin/healthspec/blob/main/LICENSE)

Generated from the HealthSpec specification (`spec/schema`). Contains:

- `HealthType`, per-type `…Value` / `…Record` interfaces and the `HealthRecord` union
- `TYPE_MAPPINGS`, `HEALTHKIT_IDENTIFIERS`, `HEALTH_CONNECT_PERMISSIONS` and enum mapping tables
- `validateRecord` / `validateValue` — dependency-free validators generated from the schemas
- `TYPE_EXAMPLES` — each type's schema examples, all valid
- `SCHEMA_BUNDLE` — every JSON Schema verbatim, for Ajv and tooling. Import it from `@healthspec/schema/bundle`; it
  is not part of the main entry point, so apps do not bundle half a megabyte of schemas
- `units` — conversions between canonical units and common display units
- API semantics shared by every provider: `PermissionStatus`, `Availability`, `HealthErrorCode`

No runtime dependencies.

## Install

```sh
npm install @healthspec/schema
pnpm add @healthspec/schema
yarn add @healthspec/schema
bun add @healthspec/schema
```

Building an Expo or React Native app? Install [`@healthspec/expo`](https://www.npmjs.com/package/@healthspec/expo) instead — it includes this package.

[Documentation](https://dev-eyoungmin.github.io/healthspec/) · [Installation guide](https://dev-eyoungmin.github.io/healthspec/guides/installation.html) · [GitHub](https://github.com/dev-eyoungmin/healthspec)
