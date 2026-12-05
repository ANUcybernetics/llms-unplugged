---
id: TASK-128
title: Move file-driven lib.rs tests into tests/ and dedupe coverage
status: To Do
assignee: []
created_date: '2026-06-10T00:00:00Z'
updated_date: '2026-12-05T12:16:59Z'
labels:
  - cli
dependencies: []
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
From the June 2026 audit: cli/src/lib.rs is ~60% embedded test code, mostly integration-style (temp files + process_file) duplicating ground covered by tests/tokenization_test.rs (e.g. capitalisation is tested in three places). Moving the file-driven tests into tests/ would roughly halve lib.rs and match the integration-test preference.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 lib.rs unit tests cover only pure in-memory logic
- [ ] #2 no duplicated test scenarios between lib.rs and tests/
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Archived by audit 2026-12-05: the Aug 2026 CLI refactor (a3999868, 1ac8adc9) split lib.rs into corpus, model, text, cutouts, ledger and output modules; lib.rs is now a 41-line re-export file with no tests, so the premise is gone.
<!-- SECTION:NOTES:END -->
