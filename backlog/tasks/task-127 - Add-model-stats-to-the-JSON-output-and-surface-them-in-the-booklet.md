---
id: TASK-127
title: Add model stats to the JSON output and surface them in the booklet
status: Done
assignee: []
created_date: '2026-06-09T23:34:00Z'
updated_date: '2026-12-05T12:16:44Z'
labels: []
dependencies: []
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Migrated from the old root TODO.md. The stats currently printed to the terminal (entropy, perplexity, branching factor) could include % of non-d120 words and a 3/4/5-dice breakdown, be included in the model JSON output, and potentially be displayed in the booklet itself.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 model JSON includes a stats object
- [ ] #2 stats include dice-count breakdown
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Closed by audit 2026-12-05: the model JSON carries metadata.stats (ProcessingStats/ModelSummary in cli/src/model.rs, unified in 1ac8adc9) and cli/book.typ prints it on the booklet title page. Not done: the dice-count breakdown (AC2); its 'non-d120' framing predates the d10 dice scheme.
<!-- SECTION:NOTES:END -->
