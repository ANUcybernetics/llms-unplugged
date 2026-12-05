---
id: TASK-126
title: Add top-k and alternative sampling strategies to the sample command
status: To Do
assignee: []
created_date: '2026-06-09T23:34:00Z'
updated_date: '2026-12-05T12:16:58Z'
labels: []
dependencies: []
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Migrated from the old root TODO.md. The sample subcommand currently does plain weighted sampling from the full distribution; add a top-k parameter and consider other sampling strategies (see https://rentry.co/samplers for a survey).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 sample supports a top-k flag that restricts sampling to the k most likely next tokens
- [ ] #2 documented in cli/AGENTS.md and README
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Archived by audit 2026-12-05: migrated from the old TODO.md in June and never started; the sample command is untouched since 60c2c82c (May). Top-k now lives where the activities need it, as ledger --max-followers (cli/src/main.rs).
<!-- SECTION:NOTES:END -->
