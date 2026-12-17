<div align="center">

<h1><img src=".github/assets/logo.png" alt="HealthSpec" width="380"></h1>

**Expo에서 Apple HealthKit과 Android Health Connect를 하나의 타입 안전한 API로**

[![npm](https://img.shields.io/npm/v/@healthspec/expo?label=%40healthspec%2Fexpo&color=17634f)](https://www.npmjs.com/package/@healthspec/expo)
[![npm downloads](https://img.shields.io/npm/dm/@healthspec/expo?color=17634f)](https://www.npmjs.com/package/@healthspec/expo)
[![CI](https://github.com/dev-eyoungmin/healthspec/actions/workflows/ci.yml/badge.svg)](https://github.com/dev-eyoungmin/healthspec/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/@healthspec/expo?color=17634f)](LICENSE)

[문서 사이트](https://dev-eyoungmin.github.io/healthspec/) · [설치](#설치) · [사용법](#사용법) · [헬스 타입](https://dev-eyoungmin.github.io/healthspec/types/) · [다른 라이브러리와 비교](docs/guides/comparison.md) · [AI 에이전트용 Skill](docs/guides/ai-agents.md) · [예제 앱](example)

[English](README.md) · [한국어](README.ko.md)

</div>

> **Preview (0.4.x).** 0.2.0은 iPhone과 Android 15 에뮬레이터에서 테스트했고, 0.3과 0.4에서 추가된 기능은 CI에서만
> 실행했습니다. 출시 전에 [검증 현황](#검증-현황)을 확인하세요.

## 사용법

같은 코드로 iOS에서는 Apple 건강, Android에서는 Health Connect 데이터를 읽습니다:

```ts
import { HealthStore } from '@healthspec/expo';

const store = HealthStore.default();          // Apple Health · Health Connect · Expo Go와 테스트에서는 Mock

await store.requestSupportedPermissions({ read: ['steps', 'heart_rate', 'sleep_session'], write: ['weight'] });

const end = new Date();
const start = new Date(end.getTime() - 7 * 86_400_000);

const daily = await store.aggregate('steps', { start, end, fn: 'sum', bucket: 'day' });
const [latest] = await store.read('heart_rate', { start, end, order: 'desc', limit: 1 });
const now = end.toISOString(); // 기록의 시각은 ISO 문자열
await store.write([{ type: 'weight', start: now, end: now, value: { kilograms: 72.4 } }]);
```

`app.json`에 타입만 선언하면 config plugin이 네이티브 권한·entitlement·사용 설명 문자열을 스펙에서 만들어냅니다:

```json
["@healthspec/expo", { "read": ["steps", "heart_rate", "sleep_session"], "write": ["weight"], "background": true }]
```

화면으로 먼저 보려면 [예제 앱](example)을 실행하세요. Expo Go에서는 mock 데이터, development build에서는 실제 데이터로 동작합니다.

## HealthSpec을 쓰는 이유

- **두 플랫폼을 하나의 API로.** 같은 호출이 HealthKit과 Health Connect에서 같은 모양과 단위의 기록을 돌려줍니다.
  헬스 타입 184개를 지원하고, 그중 38개는 양쪽 플랫폼에 모두 있습니다.
- **기기 없이 개발.** Expo Go와 테스트에서는 플랫폼의 동작을 본뜬 [mock 데이터](docs/guides/testing.md)로 실행되고,
  권한 거부 같은 실패 상황도 재현할 수 있습니다.
- **권한 목록을 직접 관리하지 않아도 됩니다.** `app.json`에 사용할 타입만 적으면 config plugin이 Health Connect 권한,
  HealthKit entitlement, 사용 설명 문자열을 만듭니다.
- **플랫폼 차이를 코드에서 확인.** `store.support(type)`이 플랫폼에 없는 것과 가장 가까운 대안을
  [미리 알려줍니다](#헬스-타입).
- **증분 동기화.** [커서](docs/guides/incremental-sync.md)로 삭제를 포함해 바뀐 것만 받고, 백그라운드 작업에 맞게
  작은 배치로 나눌 수 있습니다.

다른 라이브러리를 쓰고 있다면 [비교 문서](docs/guides/comparison.md)와
[react-native-healthkit](docs/migration/from-react-native-healthkit.md),
[react-native-health-connect](docs/migration/from-react-native-health-connect.md),
[react-native-health](docs/migration/from-react-native-health.md) 마이그레이션 가이드를 참고하세요.

## 설치

```sh
npx expo install @healthspec/expo
```

패키지 매니저로 직접 설치해도 됩니다: `npm install`, `pnpm add`, `yarn add`, `bun add @healthspec/expo`.
`npx expo install`을 권장합니다 — 프로젝트의 패키지 매니저를 그대로 쓰고, Expo SDK에 맞는지 확인해 줍니다.

앱에는 이 패키지 하나만 설치하면 됩니다. `@healthspec/core`와 `@healthspec/schema`는 함께 설치됩니다.
Expo SDK 54 이상(New Architecture), iOS 15.1 이상, Android 8.0(API 26) 이상이 필요합니다. 실제 헬스 데이터는
[development build](https://docs.expo.dev/develop/development-builds/introduction/)에서만 읽을 수 있고, Expo Go에서는
mock 데이터로 동작합니다.

1. `app.json`의 config plugin에 사용할 타입을 선언합니다([위 예제](#사용법) 참고).
2. `npx expo prebuild` 후 `npx expo run:ios` 또는 `npx expo run:android`로 빌드합니다.
3. `npx @healthspec/cli doctor`(또는 `pnpm dlx`, `yarn dlx`, `bunx`)로 App Review·Play Console에서
   반려될 설정이 없는지 점검합니다.

단계별 설명, 어떤 패키지를 언제 설치하는지, Health Connect가 없는 Android 기기 처리는
[설치 가이드](docs/guides/installation.md)(영문)를 참고하세요.

## 헬스 타입

184개 — 양 플랫폼 **38** · Apple 전용 **130** · Android 전용 **16**.
생성된 [매핑표](docs/mapping/README.md)를 참고하세요.

차이는 발견하는 게 아니라 선언되어 있습니다:

```ts
store.support('hrv_sdnn').read;            // Android에서는 false
store.support('hrv_sdnn').counterparts;    // [{ type: 'hrv_rmssd', interchangeable: false, reason: … }]
store.support('cervical_mucus').missingFields;  // iOS에서는 ['sensation']
```

`interchangeable: false`는 두 타입이 서로 다른 것을 측정하므로 **절대 변환하면 안 된다**는 뜻입니다.

## 문서

| | |
|---|---|
| [문서 사이트](https://dev-eyoungmin.github.io/healthspec/) | 아래 문서 전체와 헬스 타입별 페이지 |
| [스펙](spec/SPEC.md) | 규범적 동작 |
| [플랫폼 매핑](docs/mapping/README.md) | 생성물 — 타입별·필드별 |
| [검증](docs/VERIFICATION.md) | 무엇이 어느 증거 등급으로 확인됐는가 |
| [네이티브 검증](docs/NATIVE-VERIFICATION.md) | 실기기가 필요한 항목 |
| [기존 라이브러리 비교](docs/PARITY.md) | 기능 대조 |
| 가이드 | [설치](docs/guides/installation.md) · [증분 동기화](docs/guides/incremental-sync.md) · [기기 없이 테스트하기](docs/guides/testing.md) · [오류](docs/guides/errors.md) · [AI 코딩 에이전트](docs/guides/ai-agents.md) |

## 검증 현황

Expo 모듈은 0.2.0에서 iPhone과 Android 15 에뮬레이터의 conformance 스위트를 통과했습니다. 0.3.0과 0.4.0에서 추가된
기능은 CI에서만 검증했고 실기기에서는 아직 실행하지 않았습니다. Android 13 이하와 다른 앱 데이터가 있는 실제 폰도
검증 전입니다. Maven·CocoaPods·pub.dev에는 아직 배포하지 않았습니다. 자세한 내용은
[NATIVE-VERIFICATION.md](docs/NATIVE-VERIFICATION.md)를 참고하세요.

| | iOS (HealthKit) | Android (Health Connect) |
|---|---|---|
| Expo 앱 안에서 컴파일 (CI, 매 변경) | ✅ | ✅ |
| 네이티브 모듈 가짜 구현에 대한 conformance 스위트 (CI) | ✅ | ✅ |
| 기기 conformance 스위트, 읽기 전용·쓰기 포함 | ✅ 7개 타입 · iPhone 12 Pro, iOS 27 | ✅ 7개 타입 · Android 15 에뮬레이터 |
| 기기 권한 창 | ✅ | ✅ Android 15 · ⏳ Android 13 이하 |
| 실제 데이터의 스키마 일치 | ✅ 걸음 수·거리·에너지 | ⏳ 데이터가 있는 실기기 필요 |
| 백그라운드 전달, ECG, 임상 기록, 복약 | ⏳ | ⏳ (개인 건강 기록, 운동 경로) |

## 스펙

HealthSpec은 Apple HealthKit과 Android Health Connect를 한자리에 기술합니다 — 184개 헬스 타입, 각 플랫폼이
그 타입에 쓰는 식별자와 단위, 그리고 클라이언트가 구현해야 할 동작(권한·가용성·증분 동기화·집계·중복 제거).

**스펙이 제품입니다.** [`spec/schema`](spec/schema)가 단일 원천이고, 타입·검증기·매핑 테이블·네이티브
패키지가 전부 여기서 생성됩니다. 어떤 라이브러리든 이 스펙을 구현하고 conformance 스위트로 증명할 수 있습니다.

타입 의미론은 [IEEE 1752 / Open mHealth](https://www.openmhealth.org/)가 정의한 범위에서 그에 정렬합니다.

## 패키지

| 패키지 | 언어 | 내용 |
|---|---|---|
| [`spec`](spec) | — | [`SPEC.md`](spec/SPEC.md)와 184개 JSON Schema |
| [`@healthspec/schema`](packages/schema) | TypeScript | 타입·검증기·플랫폼 테이블 |
| [`@healthspec/core`](packages/core) | TypeScript | `Provider` 계약, `HealthStore`, `MockProvider` |
| [`@healthspec/conformance`](packages/conformance) | TypeScript | conformance 스위트 |
| [`@healthspec/cli`](packages/cli) | TypeScript | `healthspec doctor` · `healthspec mapping` |
| [`HealthSpec`](packages/apple) | Swift | HealthKit 매핑 — SPM·CocoaPods |
| [`dev.healthspec:healthspec`](packages/google) | Kotlin | Health Connect 매핑·직렬화·집계 |
| [`healthspec`](packages/dart) | Dart | 타입 체계와 매핑 |

플랫폼 패키지에는 프레임워크 의존성이 없어, 순수 Swift·Kotlin·Flutter 프로젝트도 스펙을 바로 쓸 수 있습니다.

## 라이브러리

| 프레임워크 | 플랫폼 | 패키지 | 상태 |
|---|---|---|---|
| [Expo · React Native](libraries/expo-health) (bare React Native도 [Expo 모듈 설치 후](docs/guides/installation.md#bare-react-native) 사용 가능) | iOS, Android | [`@healthspec/expo`](https://www.npmjs.com/package/@healthspec/expo) | preview (0.4.x) |
| Flutter | iOS, Android | — | 예정 |
| Kotlin Multiplatform | iOS, Android | — | 예정 |
| .NET MAUI | iOS, Android | — | 예정 |

## Conformance

```ts
import { runConformanceSuite } from '@healthspec/conformance';

const report = await runConformanceSuite(myProvider);
report.conformant;   // 모든 시나리오가 자신이 강제하는 SPEC 조항을 명시합니다
```

Expo 프로바이더는 CI에서 네이티브 모듈 fake 위에서 이 스위트를 통과하며, 예제 앱은 실기기에서 같은 스위트를 실행합니다.

## 개발

```sh
pnpm install
pnpm codegen        # 스펙 → 생성 코드·문서
pnpm verify         # 코드젠 최신성 + 빌드 + 타입체크 + 테스트 + Swift 런타임 검사
```

헬스 타입 추가 = `spec/schema/types/`에 JSON 파일 하나 + `pnpm codegen`.
[CONTRIBUTING.md](CONTRIBUTING.md) 참조.

## 감사의 말

서드파티 런타임 의존성은 없습니다. 개발 과정에서 MIT 라이선스 라이브러리 세 개를 검증 대조군이자 선행
연구로 참고했습니다 — 각각의 기여는 [NOTICE.md](NOTICE.md)에 밝혀두었습니다.

## 라이선스

MIT
