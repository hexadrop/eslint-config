---
"@hexadrop/eslint-config-typescript": minor
"@hexadrop/eslint-config": minor
---

Add the opt-in `noStandaloneFunctions` option to the TypeScript slice and forward it through the meta-package `typescript` option. It flags top-level function declarations and module-level function/arrow bindings with `no-restricted-syntax`; class static methods pass. The option is off by default, so React components, scripts, tests and framework handlers are unaffected unless the consumer enables it and adds overrides.
