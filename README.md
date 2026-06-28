# {{ProductName}} — Java Spring Boot Harness

A production-ready Claude Code governance harness for Java / Spring Boot projects.
Scaffold your product on top of this — the guardrails, AI tooling, and standards are already in place.

**Stack:** Java 21 · Spring Boot 3.x · Hibernate 6 · Spring Data JPA · Flyway 10 · Thymeleaf · Oracle (PL/SQL) / PostgreSQL · Maven · Spring Security

---

## What this is

A reusable project harness — not a starter kit that generates boilerplate, but a set of
**enforced standards, AI agent definitions, and skill templates** that keep a team aligned
as the codebase grows. The `apps/api` Spring Boot application is intentionally not scaffolded
yet; this repo is the governance layer you put in place *before* writing product code.

Inspired by and structurally mirrored after a .NET/C# equivalent harness.

---

## What's inside

```
.claude/
├── agents/       Specialist AI agents (architect, implementer, validator, security auditor, ...)
├── rules/        Auto-loaded rules per file type (java-conventions, persistence, tenancy, ...)
├── skills/       Canonical how-to guides with code templates (add-entity, flyway-migrations, plsql-integration, ...)
├── hooks/        Session-start context injection + command protection
└── workflows/    Multi-agent impl-build and architect-review loops

docs/projectStandards/
├── backend-architecture.md   Layering, DDD entities, service pattern, transactions, PL/SQL boundary
├── coding-standards.md       Java 21 rules, no-Lombok, constructor injection, naming, async
├── database-standards.md     Flyway conventions, Oracle DDL, PL/SQL package standards, type mapping
├── frontend-standards.md     Thymeleaf layout, form binding, CSRF, security expressions
└── build-configuration.md    Maven parent/child POM pattern, quality gates
```

---

## Quick start

1. Clone or fork this repo.
2. Find/replace the three placeholders throughout:
   - `{{ProductName}}` — your product's display name (e.g. `InvoiceFlow`)
   - `{{ProjectName}}` / `{{project}}` — Maven artifact name, lowercase (e.g. `invoiceflow`)
   - `{{company}}` — your Java package company segment (e.g. `acme`)
   - `com.acme` / `com.acme.app` — hardcoded example packages in skill code samples
3. Fill in `docs/product-overview.md` with your vision, domain model, and stack decisions.
4. Fill in `.claude/hooks/context/product-context.md` with the one-liner product description.
5. Scaffold `apps/api` (Spring Boot) using your preferred method, then wire in the parent POM.
6. Open in Claude Code — the rules, agents, and skills are live immediately.

---

## TODO

These are known gaps identified by a full CTO / Senior Architect / Senior Developer review.
Grouped by priority. Contributions welcome.

### Must fix before anyone builds on this (code correctness bugs)

- [ ] **`@GeneratedValue` + `UUID.randomUUID()` conflict in entity template**
  `add-entity/SKILL.md` shows both `@GeneratedValue(strategy = GenerationType.UUID)` and
  `entity.id = UUID.randomUUID()` in the same class. These are mutually exclusive — JPA
  either manages the ID or the application does. For the documented approach (application-side
  UUID, domain stays DB-ignorant), remove `@GeneratedValue` and let the factory set the ID.
  Fix in: `.claude/skills/add-entity/SKILL.md` and `docs/projectStandards/backend-architecture.md`.

- [ ] **`BeanPropertyRowMapper` + `record` mismatch in PL/SQL skill**
  `plsql-integration/SKILL.md` uses `BeanPropertyRowMapper<ProjectSummaryRow>` alongside a
  `record ProjectSummaryRow(...)`. Records have no no-arg constructor and no setters —
  `BeanPropertyRowMapper` will fail at runtime. Fix: use a custom `RowMapper<T>` lambda
  or a plain class with setters, and remove the misleading "or" comment.
  Fix in: `.claude/skills/plsql-integration/SKILL.md`.

- [ ] **Tenant filter has no activation implementation**
  Entities are annotated with `@FilterDef` / `@Filter` but the `TenantFilterAspect` that
  actually enables the filter per-session is never defined anywhere in the harness. Without
  it, the filter is declared but silently inactive — all tenant data is visible to all users.
  Fix: add a `TenantFilterAspect` implementation (Spring AOP, fires on `@Transactional`)
  to `.claude/skills/add-entity/SKILL.md` and `.claude/rules/backend/tenancy.md`.

- [ ] **No `equals()` / `hashCode()` template for entities**
  Lombok is banned but no replacement pattern is shown. JPA entities must override
  `equals`/`hashCode` correctly (compare on `id` only; handle `null id` for transient
  instances). Without this, Hibernate collections, second-level cache, and dirty checking
  behave incorrectly. Fix: add a canonical implementation to the entity template in
  `add-entity/SKILL.md`.

### Must add before first real project scaffolds

- [ ] **Create `apps/api/pom.xml` child POM stub**
  The parent POM references `<module>apps/api</module>` but that module doesn't exist.
  `mvn clean verify` fails immediately. A minimal child POM with Spring Boot starter
  dependencies and the quality tool plugins (Checkstyle, SpotBugs, PMD, Spotless) wired up
  is needed to make the build runnable.

- [ ] **Add `docker-compose.yml` for local development**
  The test story requires Docker (Testcontainers). The development story requires a running
  Oracle or PostgreSQL. New developers have no way to get a DB running locally without
  inventing their own setup. Add a minimal `docker-compose.yml` with `gvenzl/oracle-free:23-slim`
  (or `postgres:16`) pre-configured with the app user, password, and Flyway init.

- [ ] **Add `checkstyle.xml` and `spotbugs-exclude.xml` stubs**
  Both files are referenced in `coding-standards.md` and the parent POM but don't exist in
  the repo. The build will fail looking for them. Add sensible baseline configs.

- [ ] **Document `-Xlint:all` + Oracle JDBC gotcha**
  Oracle's JDBC driver (`ojdbc11`) exposes unchecked / raw-type warnings in its public API.
  With `-Xlint:all -Werror`, any `SimpleJdbcCall` that uses `OracleTypes.CURSOR` will produce
  a compiler error. Document the required `@SuppressWarnings("unchecked")` pattern (already
  used once in the skill, but not explained) and consider using `-Xlint:-rawtypes` for the
  Oracle JDBC integration package.

- [ ] **Change default migration versioning recommendation from sequential to timestamp-based**
  `V1`, `V2`, `V3` causes guaranteed merge conflicts on teams with parallel branches.
  Change the default in `database-standards.md` to `V{yyyyMMdd}_{n}__` (e.g. `V20240601_1__`)
  and note sequential integers as a valid choice only for solo/linear-workflow projects.

### Should add for a production-quality harness

- [ ] **Add OpenTelemetry / structured logging standard**
  No observability standard exists. Add an `otel-instrumentation` skill covering:
  structured logging (SLF4J + Logback JSON appender), Spring Boot Actuator + Micrometer
  metrics, and OpenTelemetry tracing with the OTLP exporter. This is especially important
  for tracing slow PL/SQL calls and ORA errors in production.

- [ ] **Add a CI/CD pipeline definition**
  Add a `.github/workflows/ci.yml` (or `Jenkinsfile`) that runs `mvn --batch-mode clean verify`
  on every push and PR. The quality gates are defined but not wired into any automation.

- [ ] **Add a pagination standard**
  All repository methods currently return `List<T>`. Multi-tenant list endpoints without
  pagination are a latency and memory bomb. Add a rule and example using Spring Data's
  `Page<T>` / `Pageable` to `rules/backend/persistence.md` and `skills/add-endpoint/SKILL.md`.

- [ ] **Commit to Oracle vs PostgreSQL**
  `database-standards.md` and `backend-architecture.md` hedge between both throughout.
  PL/SQL is Oracle-specific. Decide and remove the dual-path hedging — it creates
  ambiguity in the DDL templates (e.g. `RAW(16)` vs `uuid`, `SYS_GUID()` vs `gen_random_uuid()`).
  Document the decision in `docs/product-overview.md` Open Questions §E.

- [ ] **Add a secrets management standard**
  The docs say "inject from environment variables" but don't name a mechanism. Add a
  brief standard covering the recommended approach (e.g. Vault, AWS Secrets Manager,
  or Kubernetes secrets) and how it maps to Spring Boot's `application.yml` env var pattern.

- [ ] **Add a `@MappedSuperclass` base entity example (optional pattern)**
  The architecture flags a base class for `id` / `tenant_id` / `created_at` / `updated_at`
  as something to decide. Add a concrete `@MappedSuperclass TenantEntity` example to
  `add-entity/SKILL.md` as an opt-in pattern, alongside the flat entity template, so
  developers have both options documented when they hit the repetition threshold.

- [ ] **Add a `Result<T>` implementation**
  `backend-architecture.md` references `application/shared/Result.java` as a hand-rolled
  railway-oriented type for non-exception failure paths (async jobs, batch). The type is
  mentioned but never defined. Add a minimal implementation to a `result-pattern` skill.

### Nice to have / future

- [ ] **Add a `security-review` skill** mirroring the .NET equivalent — a checklist-driven
  pre-PR security walkthrough that covers the OWASP Top 10 for this stack.

- [ ] **Add a `performance-review` skill** covering N+1 detection, `@BatchSize` tuning,
  `AsNoTracking` equivalent (`readOnly = true`), and PL/SQL bulk operation patterns.

- [ ] **Add a frontend agent** (`architect-frontend`) that reviews Thymeleaf templates for
  XSS risk (`th:utext` usage), CSRF bypass, and PRG pattern compliance.
  *(The agent stub exists in `.claude/agents/` but has no corresponding frontend skill.)*

- [ ] **Add `apps/web` support** if the product ever needs a decoupled SPA front end
  alongside the Thymeleaf views (e.g. React + a Spring Boot JSON API). The harness is
  currently Thymeleaf-only on the frontend side.

---

## Contributing

This harness is published as a starting point, not a finished product. If you use it,
find a gap, or fix one of the TODOs above — PRs are welcome. Please keep the same
document structure (rules → skills → agents → standards docs) so the harness stays
navigable.

---

## License

TODO — add license before publishing.
