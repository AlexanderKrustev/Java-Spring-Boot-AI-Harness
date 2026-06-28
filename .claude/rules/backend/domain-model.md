# Domain Model Rules

## Entity rules

1. **`protected` no-arg constructor** — JPA proxy requirement. Never `public`.
2. **`public static create(...)` factory** — the only public construction path. Enforce invariants here.
3. **All JPA fields have private access** — no `public` or `protected` field access.
4. **No public setters** — state changes via named behaviour methods (`rename(...)`, `archive()`, etc.).
5. **Invariant violations throw** — `IllegalArgumentException` for simple preconditions; a domain-specific
   unchecked exception for business rule violations. The caller (service) catches and converts.
6. **`@Enumerated(EnumType.STRING)` always** on enum columns.
7. **`@Column(updatable = false)` on `id` and `tenant_id`** — they never change after creation.
8. **`FetchType.LAZY` on all associations by default** — never `EAGER`.
9. **`tenant_id` is a `NOT NULL`, non-updatable column on every entity** (harness default for multi-tenant products).

## Value objects

- Implement as Java `record` types.
- No JPA annotations on value objects — embed them via `@Embeddable` / `@Embedded` if needed.
- Validation in the canonical constructor (`compact constructor` for records).

## Forbidden in domain

- No Spring annotations (`@Service`, `@Autowired`, `@Transactional`).
- No `SimpleJdbcCall`, `EntityManager`, or any persistence API.
- No `HttpServletRequest`, `Model`, or any web API.
- No `Optional` as a field type.
