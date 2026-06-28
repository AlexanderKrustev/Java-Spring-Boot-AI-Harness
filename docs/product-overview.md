# {{ProductName}} — Product Overview

> **TEMPLATE — fill in every TODO.** This is the single source of truth for the product
> vision, domain model, roadmap, and stack decisions. It is read at the start of every
> planning session.

## What it is

TODO — one paragraph describing what the product does, for whom, and why it matters.

## What it is not

TODO — one sentence setting the altitude. What are we deliberately NOT building?

## The moat

TODO — the durable advantage that compounds with usage. What makes this hard to copy
after 12 months?

## Who it's for

| Role | Pain today | How {{ProductName}} fixes it |
|---|---|---|
| TODO | TODO | TODO |

## Core domain model

TODO — list the key entities and their relationships. Example:
- **Tenant** — the top-level isolation boundary; every other entity belongs to a Tenant.
- **Project** — a Tenant's primary work unit.
- **Document** — belongs to a Project; holds content and metadata.

## Stack (decided)

| Concern | Decision | Rationale |
|---|---|---|
| Language | Java 21 | LTS; records, virtual threads, modern APIs |
| Framework | Spring Boot 3.x | Industry standard; rich ecosystem |
| ORM | Hibernate 6 / Spring Data JPA | EF Core equivalent; well-understood |
| Migrations | Flyway 10 | Versioned, immutable migrations |
| Database | Oracle 19c (PL/SQL) or PostgreSQL 16 | TODO — decide before scaffold |
| Frontend | Thymeleaf 3 | Server-side rendering; no JS framework complexity |
| Auth | Spring Security (session + JWT) | Dual: Thymeleaf forms + REST API |
| Build | Maven 3.9 | Explicit, reproducible builds |
| Testing | JUnit 5 + Mockito + Testcontainers | Real-DB integration tests |
| Quality | Checkstyle + SpotBugs + PMD + Spotless | Automated, enforced at CI |

## Roadmap

| Phase | Goal | Target |
|---|---|---|
| 0 | Harness scaffold | TODO |
| 1 | Core domain (TODO entity) | TODO |
| 2 | TODO | TODO |

## Open questions

| # | Question | Owner |
|---|---|---|
| 1 | Oracle vs PostgreSQL as primary DB? | Alex |
| 2 | Single-tenant or multi-tenant? | Alex |
