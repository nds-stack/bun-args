# Changelog

## [0.1.0-beta.0] - 2026-05-18

### Fixed
- Boolean coercion is now case-insensitive (`TRUE`/`FALSE`/`True`/`False`)
- `--verbose false` now properly sets boolean to `false`
- Short boolean flags (`-v false`) now consume next token
- Grouped flags with non-boolean value (`-abp 8080`) now correctly assign to `p`
- `coerce("", "number")` now throws instead of returning 0
- Default injection no longer overwrites `result._`
- Replaced O(N) `findKey` scan with O(1) Map lookup
- Removed dead variable `valueIndex`

### Added
- 14 new test cases (30 total): grouped booleans, boolean value consumption, NaN/Infinity edge cases, grouped non-boolean, unknown short flag, default type

## [0.1.0-alpha.0] - 2026-05-15
### Added
- `parseArgs()` — CLI argument parser
- Long flags (--flag), short flags (-f), inline value (-fval)
- Auto-type coercion: string, number, boolean
- Required + default values
- Error aggregation
