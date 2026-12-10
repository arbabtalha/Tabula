# Tabula — Testing strategy

(See TESTING-REPORT.md for the evidence of this release run.)

## Layers

1. **Unit** (`tests/unit/`): pure logic only. Every semantic decision in `docs/quality-rules.md` has a test. 8 files, ~120 tests.
2. **Integration** (`tests/integration/`): the real `App` in jsdom — journey, language switching, RTL, disabled states.
3. **Performance** (`tests/perf/`): synthetic 8.8 MB CSV through the whole pipeline with printed timings and generous assertion limits.
4. **E2E** (`tests/e2e/`, Playwright + Chromium): the built app — full journey, Urdu RTL, privacy copy, axe WCAG 2.1 AA scan on four screens.

## Rules of the road

- **Tests before code.** The RED run for this project is preserved in `test-evidence/red-run-summary.txt` (76 failing). If you add a feature, add the failing test first and paste the new RED evidence into TESTING-REPORT.md before writing the implementation.
- **Assertions are contracts.** If a test contradicts the documented rule, decide which one is right, change the other, and say so in the report (this happened twice during development: the "all quoting quotes the header too" expectation, and the small-sample email severity — both resolved in favor of the documented semantics, tests updated, noted in TESTING-REPORT §2.2).
- **No fake passes.** Never weaken an assertion to make a suite green; never skip a failing gate silently. Label gaps honestly (NOT RUN / PARTIAL).

## Running

```bash
npm run test          # everything under tests/unit|integration|perf
npm run test:watch    # watch mode
npm run test:e2e      # playwright (build first: npm run build)
npm run check         # typecheck + lint + test
```

## Adding tests

- A new cleaning op needs: unit tests for `applyOp` and `previewOp`, an i18n key `ops.<type>` in **all 6 locales**, and a form in `CleaningScreen`.
- A new quality rule needs: unit tests with a positive + negative case, threshold documentation in `docs/quality-rules.md`, key `quality.<rule>` in all locales.
- Locale dictionaries are parity-tested; run `npm run test -- tests/unit/i18n.test.ts` after any dictionary change (it also checks placeholder parity).
