# Implementation Plan Format

> Every non-trivial change gets a plan in `docs/plans/<topic>.md` **before** any code is written.
> This document is the template and the spec for what a plan must contain.

Plans exist so that:
1. Alex can review and approve the approach before implementation starts.
2. The `implementer` agent has an unambiguous spec to build against.
3. The `validator` agent has a checklist to verify against.
4. Post-build, the plan is a permanent record of *why* decisions were made.

---

## Required sections

### Status banner (top of file, always current)

```
## Status: APPROVED / IN PROGRESS / COMPLETE / BLOCKED
Build: X/Y tasks complete | Tests: A passing, B failing, C skipped
```

Update this after every implementation session.

### Locked decisions

Decisions that are **not open for debate during implementation.** List each one explicitly.
If a decision is still open, it belongs in OPEN QUESTIONS, not here.

### Ordered checklist

Every task is numbered. The last task is always a **Validate gate**:
- `mvn clean verify` passes with zero warnings.
- `spotless:check` passes.
- All named tests (from the test list) pass.
- No suppressed findings without justification.

### Full code samples

For every non-trivial class or method: write the full implementation in the plan. The
`implementer` should be able to copy the plan samples and adapt them — no guessing.

### Exact named test list

Every test must be named: `ProjectServiceTest.should_throw_when_name_is_blank`. The
`testing-expert` implements exactly this list. No tests are added or removed without
updating the plan and getting approval.

### OPEN QUESTIONS

Anything unresolved that blocks or could change the design. Each question names an owner
and a resolution path. Do not start implementation until all blocking open questions are
resolved.

---

## Plan template

```markdown
# Plan: {Topic}

## Status: DRAFT
Build: 0/0 | Tests: 0 passing

## Locked decisions
- ...

## Tasks
- [ ] 1. Create `Project` entity in `domain/projects/Project.java`
- [ ] 2. Create `ProjectRepository` interface in `domain/projects/`
- [ ] 3. Create Flyway migration `V{n}__create_projects.sql`
- [ ] 4. Implement `ProjectJpaRepository` in `infrastructure/projects/`
- [ ] 5. Implement `ProjectRepositoryAdapter` in `infrastructure/projects/`
- [ ] 6. Create `CreateProjectCommand` record in `application/projects/`
- [ ] 7. Create `ProjectService` interface + `ProjectServiceImpl` in `application/` + `infrastructure/`
- [ ] 8. Create `ProjectController` in `api/projects/`
- [ ] 9. Create Thymeleaf templates `templates/projects/list.html` + `create.html`
- [ ] 10. **Validate:** `mvn clean verify` 0/0; all named tests pass

## Code samples

### Project.java
\`\`\`java
// full implementation here
\`\`\`

## Tests
- `ProjectTest.should_create_with_valid_inputs`
- `ProjectTest.should_throw_when_name_is_blank`
- `ProjectServiceTest.should_save_project_and_return_dto`
- `ProjectControllerIT.should_return_201_on_create`
- `ProjectControllerIT.should_return_422_when_name_missing`

## OPEN QUESTIONS
| # | Question | Owner | Resolution |
|---|---|---|---|
| 1 | UUID storage: RAW(16) or VARCHAR2(36)? | Alex | Needed before V1 migration |
```
