# Tabula — Quality rules and their exact thresholds

All rules run per dataset (row-level rules) or per column (column-level rules). `''` is missing. Severity: **confirmed** (needs action), **possible** (needs judgment), **info/observation** (worth knowing). Findings carry `rule, severity, messageKey, params, rows (capped), examples (≤5), column?, count`.

## Row-level rules

| Rule | Severity | Trigger |
|---|---|---|
| `empty-row` | confirmed | every cell in the row is missing |
| `duplicate-row` | confirmed | row equals an earlier row (first occurrence not flagged) |
| `empty-column` | confirmed | a column has zero non-empty values |

## Column-level rules

| Rule | Severity | Trigger |
|---|---|---|
| `missing-values` | info | `missing > 0` (message includes total) |
| `whitespace` | confirmed | value differs from its trimmed form |
| `inconsistent-casing` | possible | ≥2 distinct case variants of the same lowercase value (at least 1 row per variant) |
| `invalid-number` | confirmed | column numeric-share ≥ 0.7 (non-empty values that parse after comma-stripping) and at least one non-numeric non-missing value |
| `invalid-email` | possible → **confirmed** only when ≥10 invalid of ≥25 non-empty values with <50% invalid | column email-likely: valid-email share ≥ 0.5, or the name matches /e-?mail/i; invalid = non-empty value failing strict RFC-like regex (`TLD ≥ 2 chars`) |
| `mixed-types` | possible | ≥5 non-empty values and the dominant type share < 1 (types: number/date/boolean/text) |
| `date-format-mixed` | possible | ≥5 date-parsable values using ≥2 distinct date shapes (e.g. `2024-01-05` vs `05/02/2024`) |
| `outlier` | info | ≥8 numeric values and a value outside `[Q1 − 1.5·IQR, Q3 + 1.5·IQR]` |
| `long-value` | info | non-empty value longer than 500 characters |
| `low-cardinality` | info | ≥20 rows and ≤3 distinct non-empty values |
| `generated-name` | info | column name matches `^Column \d+$` (auto-generated header) |

## Column profile

Per column: missing count, unique (distinct non-empty), inferred type (share ≥ 0.8 → number|text|date|boolean, else mixed; all empty → empty), numeric `{min, max, mean, median, invalidCount}`, dates `{min, max (ISO), invalidCount}`, top 5 values with counts.

## Type classification

- **number:** parses as float after removing thousands separators (`,`); `N/A`, `n/a`, `NA`, `null`, `-` count as missing tokens for numeric validity, empty string is missing.
- **date:** parses via `parseDateLoose` — `YYYY-MM-DD`, `YYYY/MM/DD`, `DD/MM/YYYY`, `MM/DD/YYYY` (when both day ≤ 12 the value is treated as **day/month**, and cleaning ops that rewrite dates say so in a warning), `DD.MM.YYYY`.
- **boolean:** true/false/yes/no/0/1 (case-insensitive).
- **text:** everything else.

## Related cleaning semantics (locked by tests)

- `findReplace`: case-sensitive substring by default (`caseSensitive`, `wholeCell` flags).
- `fillMissingNumeric`: mean | median | zero | fixed value (computed over the target column only).
- `validateEmail` / `validateNumbers`: `reportOnly` (default) | `clearInvalid` | `dropInvalidRows` — missing values are never "invalid".
- `standardizeDates`: rewrites to `YYYY-MM-DD`, warns `preview.dateAmbiguityRule` when the day/month rule matters.
- `renameColumn`: auto-uniquifies clashing names (`preview.renameMadeUnique`).
- `mergeColumns`: skips empty parts, inserts at the first source column index.
- `removeDuplicates`: keeps first occurrence; optional key-column subset.
