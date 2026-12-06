# Sources and Method

## Project source material

The records were prepared from the following files uploaded in this conversation:

- `BE-Hiv-awareness-app-main(1).zip` — backend source tree, NestJS modules, TypeORM entities, SQL scripts/migrations, tests, README, `.env.example`, backend tracker.
- `FE-Hiv-awareness-app-main.zip` — frontend source tree, Next.js App Router pages/Route Handlers, auth/session helpers, BFF logic, tests, CI workflow, README, testing guide, frontend tracker.

The records cite repository-relative paths so reviewers can locate the implementation in their own checkout. These references describe the supplied archive snapshots, not necessarily a newer branch or current live deployment.

## MADR reference material

- [MADR — About MADR](https://adr.github.io/madr/) — definition of an architectural decision and ADR; initialization, naming, folder organization, metadata and full MADR template.
- [MADR — Examples](https://adr.github.io/madr/examples.html) — short versus expanded ADR records, including consequences, confirmation and option trade-offs.
- [MADR — ADR Template](https://adr.github.io/madr/decisions/adr-template.html) — template reference.
- [How to create Architectural Decision Records (ADRs) — and how not to](https://medium.com/olzzio/how-to-create-architectural-decision-records-adrs-and-how-not-to-93b5b4b33080) — good practices and anti-patterns: prioritize architecturally significant requirements, justify decisions using real context, make trade-offs explicit, avoid sales pitches and mega-ADRs, disclose confidence and revisit choices.
- [How to review Architectural Decision Records (ADRs) — and how not to](https://medium.com/olzzio/how-to-review-architectural-decision-records-adrs-and-how-not-to-2707652db196) — review perspectives, factual/actionable findings, explicit scope, and a seven-question ADR review checklist.

## Method used

1. Inspect the two archive trees and identify architecture, boundaries, security controls, persistence, background processing, caching, integrations and tests.
2. Cross-check README and tracker claims against source files where relevant.
3. Select only decisions with meaningful impact on quality attributes, security, privacy, maintainability or operations.
4. Write one focused ADR per question, comparing realistic options and documenting both positive and negative consequences.
5. Mark the records `proposed` because implementation evidence does not establish formal stakeholder approval.
6. Put implementation gaps and follow-up recommendations in `REVIEW-NOTES.md` rather than forcing unrelated findings into the decision records.

## Important interpretation

An ADR is a record of a decision and its rationale, not a statement that a code path is safe merely because it exists. These documents are review drafts. Stakeholders should validate the business constraints, regulatory/privacy requirements, production topology, operational limits and decision ownership before ratifying them.
