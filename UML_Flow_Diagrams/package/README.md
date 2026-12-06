# AwareCampus — Implemented UML & User-Flow Diagrams

**Purpose:** document the user journeys and software structure that are visible in the supplied frontend and backend repositories. The three Markdown product documents were used as context and as a cross-reference, but they were not treated as proof of implementation.

## What's included

- `diagrams/svg/` — vector diagrams suitable for review, zooming and printing.
- `diagrams/png/` — image previews of each diagram.
- `diagrams/source/` — editable Graphviz `.dot` sources and Mermaid `.mmd` sources.
- `docs/IMPLEMENTATION-AND-ROLE-MAPPING.md` — actual roles and the boundary between implemented and planned requirements.
- `docs/ROUTE-AND-CODE-REFERENCE.md` — route and code anchors used to create the diagrams.
- `docs/DIAGRAM-READING-GUIDE.md` — how to read each diagram and important caveats.

The SVG/PNG assets are the review-ready rendered diagrams. Graphviz DOT sources are included for the graph-based diagrams; Mermaid (`.mmd`) sources are included for every diagram and can be previewed or edited in GitHub and Mermaid-compatible tools. The UML sequence diagrams are rendered as vector SVGs and are also supplied with Mermaid sequence source.

## Diagram index

| # | Diagram | Type | Main question answered |
|---|---|---|---|
| 01 | Role and entry-point boundaries | Role/access flowchart | Which user types can actually enter the current application? |
| 02 | Student journey: account to certificate | Activity / flowchart | How does a student join, learn, complete the assessment and receive a certificate? |
| 03 | College staff journey and invitation workflow | Activity / flowchart | How is a college activated and how does its staff onboard students and use the console? |
| 04 | Implemented use cases | UML use-case view | What can each implemented actor do? |
| 05A | Tenancy, identity and invitations | UML class diagram | How do colleges, staff, students, invitation records and programme visibility relate? |
| 05B | Course progression | UML class diagram | How are enrolments, course modules, lessons and student progress represented? |
| 05C | Assessment and certification | UML class diagram | How do questions, assessment attempts and certificates relate? |
| 06 | Application component architecture | UML-style component view | How do the frontend, BFF, API modules and database interact? |
| 07 | Final assessment and certificate issuance | UML sequence diagram | How is eligibility checked, grading performed and a certificate issued? |
| 08 | College invitation upload and student claim | UML sequence diagram | How does a college upload invitations and how does a student accept one? |
| 09 | Course progression | UML state diagram | How do lessons/modules unlock and how does the final assessment change course status? |

## Important interpretation

The supplied repositories implement two authenticated identities end-to-end:

1. **Student** — student email/password authentication and learning/certificate journeys.
2. **College Staff** — one `college_staff` authentication type, scoped to a `collegeId`, with a single shared permission set.

They do **not** currently implement distinct Organizer / Program Manager, Teacher, Counsellor, Parent, Clinical Professional, College Super Admin, College Sub-admin or platform Super Admin accounts and permissions. The product documents describe a broader future role model; those future roles and their workflows are intentionally not diagrammed as live functionality.

The `/admin/*` frontend pages are denied by middleware: anyone with a student session is redirected to `/dashboard`, and users without a student session are redirected to `/login`. They are therefore not represented as an operational administrator workflow.

## Source snapshot

Generated from the supplied files:

- `FE-Hiv-awareness-app-main.zip`
- `BE-Hiv-awareness-app-main(1).zip`
- `initial-plan.md`
- `mvp-scope.md`
- `product-overview.md`

These diagrams describe that repository snapshot only; they are not a proposed target-state architecture or a substitute for stakeholder approval. In total, the package contains 11 diagrams: role boundaries, two user journeys, use cases, three class diagrams, component architecture, two sequence diagrams and a course-progression state diagram.
