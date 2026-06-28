# Persistence Rules (Hibernate + Spring Data JPA + Flyway)

## Flyway (schema)

1. **Flyway owns all DDL** — `ddl-auto=validate` in every non-test environment. Never `create`, `update`, or `create-drop` in production or staging.
2. **Never edit a committed versioned migration** (`V__*.sql`) — add a new migration instead.
3. Repeatable migrations (`R__*.sql`) are for PL/SQL package bodies, views, and functions — they re-run when the checksum changes.
4. All column/table names: `snake_case`.
5. Every index, constraint, and foreign key must be explicitly named.

## Hibernate / Spring Data JPA

6. **`spring.jpa.open-in-view=false`** always. Lazy loading must happen inside a `@Transactional` boundary.
7. **`FetchType.LAZY` on all `@OneToMany` and `@ManyToOne`** by default. Eager load only when profiling proves it.
8. **Never call `@OneToMany` without `mappedBy`** on the collection side of a bidirectional relationship.
9. **`@BatchSize(size = 25)`** on lazy collections that are iterated — mitigates N+1 without full eager loading.
10. **Read-only queries use `@Transactional(readOnly = true)`** at the service layer — Hibernate skips dirty checking.
11. **Project to DTOs for read queries** — never return entity graphs from the query layer.
12. **`@NaturalId`** for business keys (email, slug, external ID) — Hibernate caches lookups by natural ID.

## Repositories

13. **One repository interface per aggregate root** — never a generic `BaseRepository<T>`.
14. Domain repository interface lives in `domain/{feature}/` — it's a domain contract.
15. Spring Data JPA interface lives in `infrastructure/{feature}/` — it's an implementation detail.
16. The `infrastructure/` adapter class implements the domain interface by delegating to the JPA interface.
17. **Repositories never call `SaveChanges` directly** — `save()` on the domain repository triggers JPA's unit of work via the service's `@Transactional` boundary.

## PL/SQL

18. **`SimpleJdbcCall` only from `infrastructure/`** — never from a `@Service` or `@Controller` directly.
19. Application layer defines an interface; infrastructure layer implements it using `SimpleJdbcCall`.
20. **Oracle errors (`DataAccessException`) are caught in `infrastructure/` and translated** to typed application exceptions before crossing the layer boundary.
21. **Never mock `SimpleJdbcCall` in integration tests** — use Testcontainers with real stored procedures deployed via Flyway.
