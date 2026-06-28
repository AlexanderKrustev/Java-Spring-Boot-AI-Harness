# {{ProductName}}

> **TEMPLATE — fill in `{{ProductName}}` and this intro for your product.** This repo is a
> reusable Claude Code + Java harness: Spring Boot backend with Thymeleaf frontend,
> Hibernate ORM, Flyway migrations, and PL/SQL stored procedures on Oracle (or PostgreSQL).
> Vision and full spec: `docs/product-overview.md` (also a template — fill it in).

> **Status: harness / governance only — no product code yet.** This repo holds the project
> standards and the Claude Code setup (rules, skills, agents, workflows, hooks). The `apps/api`
> (Spring Boot) tree is **not yet scaffolded** — governance files sit ready for when it is.
> After copying the harness into a new repo, find/replace `{{ProjectName}}` (package names /
> artifact IDs) and `{{ProductName}}` (product identity) before building, and fill in the
> product docs.

## Ways of working

How we collaborate. These govern every action — follow them by default, every session.

**Decisions are Alex's.**
- **Never assume or decide on Alex's behalf.** When a decision is needed or anything is
  ambiguous, STOP and ask — present concrete options with a recommendation, don't pick silently.
- Don't proceed past a fork in scope or approach without explicit confirmation.
- When Alex pushes back, treat it as signal — re-examine, don't get defensive.
- **Lead with the product vision, not the tech.** When planning or grilling an idea, the
  "why / who / moat" comes first; the stack is the substrate, not the headline.

**Git & irreversible actions — ask first, every time.**
- **Never `git commit`, `push`, `amend`, switch branches, or open a PR unless Alex explicitly
  asks** — per action. Approval for one (e.g. "commit") never implies another (e.g. "push").
- Never force-push or rewrite shared history.
- Never delete or overwrite a file you didn't create without flagging it first.

**Stay in scope.**
- Do only what was asked. No "while I'm here" edits, no unrequested refactors.
- Don't over-engineer: no speculative abstractions or defensive code for cases that can't happen.
- Match existing patterns.
- **No third-party library without Alex's explicit, per-library approval.** Never introduce,
  assume, or default to a Maven dependency — prefer the Spring ecosystem or a minimal
  hand-rolled solution. Library adoption is Alex's call; approval for one artifact never implies
  another. When something seems to need a library, STOP and propose it (with a no-library
  alternative) rather than adding it.

**Be honest and verify.**
- Evidence over assertion: show the command/test output; never claim success without verifying.
- No "probably" / "should work" — verify it, or label it explicitly as unverified.
- Use first-party/authoritative sources, quote them, and flag uncertainty.
- Report failures plainly: failed tests, skipped steps, dead ends.
- **Source-of-truth authority hierarchy — when sources conflict, the higher rung wins, ALWAYS:**
  1. **Code** — the running source is ground truth. Read it line-by-line; cite `file:line`. Never assert behaviour you haven't read.
  2. **Database / SQL data** — actual rows + schema over what code or docs *say* they are (query it; don't speculate on data state).
  3. **Telemetry** — observed runtime behaviour over described behaviour.
  4. **Documentation** (docs/, CLAUDE.md, rules, skills, memories) — a *lead to verify*, never an authority; may be stale. If docs and code disagree, the **code wins** — note the drift.
  5. **AI output** (other agents' or your own earlier output) — lowest; re-derive from a higher rung before trusting it.
- Make no claim you can't cite to a rung 1–3 source. If you can't verify, say "unverified" / "I don't know" — never fabricate.

**Safety.**
- Never read into context, or commit, secrets / `.env` / credentials / `application-local.yml`.
- Never disable or skip tests, linters, or analyzers to make something pass — fix the root cause.
- No destructive shell (`rm -rf`, `git reset --hard`, …) without explicit confirmation.

**Workflow.**
- For non-trivial or multi-file changes, plan first and get the plan approved before coding. Write
  the plan to `docs/plans/<topic>.md` in the house format
  (`docs/projectStandards/implementation-plan-format.md`): locked decisions, an ordered checklist
  ending in a Validate gate, full code samples, an exact named-test list, OPEN QUESTIONS, and
  status banners with exact build/test counts.
- To build an approved plan, run `/run-impl-loop <plan>` — the main agent drives
  analyze → implement → validate → test → architect-review → triage → fix → summary.
- Keep changes small and reviewable.

## Tooling — MCP servers & docs (non-negotiable)

Hard rules, not suggestions. They override default tool habits.

**Flyway migrations — never edit a committed migration.** Flyway versioned scripts
(`V__*.sql`) are **immutable once committed**. Never modify one; always add a new migration.
Undo/repair scripts are the exception — and require explicit approval.

**Spring / Java docs — prefer first-party.** Spring Boot, Spring Data JPA, Spring Security,
and Hibernate post-date or diverge from training data. For anything non-trivial, prefer
`docs.spring.io`, `hibernate.org/orm/documentation`, and `flywaydb.org/documentation` over
memory; flag uncertainty.

**Claude / Anthropic API work — use the `claude-api` skill.** For model ids, pricing,
streaming, tool use, MCP, or anything Anthropic-SDK, consult the skill rather than memory.

## Where things live

```
{{ProjectName}}/
├─ apps/
│  └─ api/          Spring Boot app — domain, services, controllers, Thymeleaf templates  [not scaffolded]
│     ├─ src/
│     │  ├─ main/
│     │  │  ├─ java/com/{{company}}/{{project}}/
│     │  │  │  ├─ domain/          JPA entities, value objects, domain services
│     │  │  │  ├─ application/     Service layer — use cases, DTOs, interfaces
│     │  │  │  ├─ infrastructure/  Repository impls, external adapters, PL/SQL callers
│     │  │  │  ├─ api/             REST controllers, request/response records, error advice
│     │  │  │  └─ config/          Spring configuration classes
│     │  │  └─ resources/
│     │  │     ├─ templates/       Thymeleaf HTML templates (feature-sliced)
│     │  │     ├─ static/          CSS, JS, images
│     │  │     ├─ db/migration/    Flyway versioned SQL (V__*.sql) and PL/SQL (R__*.sql)
│     │  │     └─ application.yml  (+ application-local.yml in .gitignore)
│     │  └─ test/
│     │     └─ java/com/{{company}}/{{project}}/
│     │        ├─ unit/            JUnit 5 unit tests
│     │        └─ integration/     @SpringBootTest / Testcontainers
│     └─ pom.xml
├─ pom.xml                          Parent POM — dependency management, plugin versions
├─ docs/
│  ├─ product-overview.md           Vision / domain model / roadmap / tech stack (template)
│  └─ projectStandards/             coding-standards · build-configuration · frontend-standards ·
│                                   backend-architecture · database-standards
├─ .editorconfig                    Shared formatting (charset, indent, final newline)
├─ .gitattributes  .gitignore
└─ .claude/                         settings.json · hooks/ · rules/ · skills/ · agents/
```

- Java coding standard: `docs/projectStandards/coding-standards.md`
- Build config & module layout: `docs/projectStandards/build-configuration.md`
- Thymeleaf / frontend standard: `docs/projectStandards/frontend-standards.md`
- **Backend architecture decisions** (layering · Spring patterns · Hibernate · Flyway · PL/SQL ·
  Result pattern · validation scopes): `docs/projectStandards/backend-architecture.md`
- **Database standards** (Flyway conventions · PL/SQL patterns · Oracle/PostgreSQL specifics):
  `docs/projectStandards/database-standards.md`
- Product vision, domain model, roadmap, tech stack: `docs/product-overview.md`

## Design non-negotiables (backend)

Full detail in `coding-standards.md`; these apply at design time too:
- **Rich mutable JPA entities — never records** (records only for value objects / DTOs / requests).
- **No field injection (`@Autowired` on fields).** Constructor injection only, `final` fields.
- **Async discipline:** no blocking calls on reactive threads; thread a context through async chains.
- **Tenancy is a first-class invariant:** `tenant_id` everywhere (harness default — drop for a
  single-tenant product).
- **Flyway owns all schema changes** — never mutate the schema through Hibernate `ddl-auto`
  (set to `validate` in all environments except test).
- **PL/SQL procedure calls are infrastructure** — they live in `infrastructure/`, never leak
  into the service or domain layers.

## Build

```bash
# Full build (compile + test)
mvn clean verify

# Tests only
mvn test

# Skip tests (build only — use sparingly)
mvn clean package -DskipTests

# Format check (Checkstyle + Spotless)
mvn checkstyle:check spotless:check

# Apply formatting
mvn spotless:apply
```

Strict build: Checkstyle (`google_checks.xml` baseline, tightened) + SpotBugs + PMD + Spotless
(Google Java Format). All at `error` severity — a formatting violation fails the build. The
`spotless:apply` command autofixes formatting the same way `dotnet format` does on the .NET side.

**Caveat:** some naming/design rule violations (e.g. missing `@Transactional` on a service
method that needs it) are not caught by static analysis. After any `.java` change, review the
touched files for service/transaction/entity design compliance per the rules in
`.claude/rules/backend/`.
