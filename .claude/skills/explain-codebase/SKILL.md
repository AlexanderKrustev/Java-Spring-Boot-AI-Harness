# Skill: explain-codebase

Explain how a specific area, file, feature, or topic actually works — grounded line-by-line
in the real code, with file:line citations.

**Use when:** asked to explain, trace, or understand a part of the codebase.

## Process

1. **Identify the entry point** — where does the feature/flow start? (Controller? Scheduled job? Event listener?)
2. **Trace the call chain** — follow the code from entry to exit, reading each method at its source. Cite every `file:line`.
3. **Explain the data flow** — what goes in, what transforms, what comes out?
4. **Highlight the interesting parts** — transaction boundaries, tenant filters, PL/SQL calls, Flyway migrations.
5. **Call out any divergence from the standards** — if the code doesn't match the rules, note it.

## Output format

```
## {Feature/Topic}

### Entry point
`api/projects/ProjectController.java:34` — `POST /api/v1/projects` calls `projectService.create(command)`.

### Service layer
`infrastructure/projects/ProjectServiceImpl.java:28` — `@Transactional` wraps the method.
The service calls `Project.create(tenantId, name)` on the domain entity...

### Domain
`domain/projects/Project.java:45` — `create(...)` factory validates invariants and sets `status = ACTIVE`...

### Persistence
`infrastructure/projects/ProjectRepositoryAdapter.java:22` — delegates to Spring Data JPA's `save()`,
which triggers Hibernate to INSERT via the `projects` table (created by `V1__create_projects.sql`).

### Response
The service returns `ProjectDto.from(project)`. The controller wraps it in `ResponseEntity.created(...)`.

### Notes
- No PL/SQL involved in this flow — plain JPA.
- Tenant filter is active (Hibernate `@Filter`) — the INSERT includes `tenant_id` from the factory arg.
```
