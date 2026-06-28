# Java Conventions (auto-loads on .java files)

These rules apply whenever editing `.java` files. They are the enforced distillation of
`docs/projectStandards/coding-standards.md`.

## Non-negotiable rules

1. **Constructor injection only.** No `@Autowired` on fields. All injected fields are `private final`.
2. **No Lombok.** No `@Data`, `@Builder`, `@Getter`, `@Setter`, `@RequiredArgsConstructor`. Write them explicitly.
3. **No primary constructors.** Java records used for DTOs/commands/value objects only — never for JPA entities.
4. **JPA entities use `protected` no-arg constructor**, not `public`. The static factory method is the only public creation path.
5. **No public setters on entities.** State changes go through named behaviour methods.
6. **`@Enumerated(EnumType.STRING)` always** — never `ORDINAL`.
7. **`@Transactional` on service methods only** — never on controllers, repositories, or domain methods.
8. **`@Transactional(readOnly = true)` on all read-only service methods** — no exception.
9. **`Optional<T>` as return type only** — never as a field, constructor parameter, or method parameter.
10. **No wildcard imports** — `import java.util.*` is banned.
11. **`Objects.requireNonNull(x, "message")`** in factories/constructors for mandatory parameters.
12. **Methods returning `Task`/async result end with descriptive names** — no `Async` suffix convention (Java uses `CompletableFuture<T>` return type to signal async).

## Naming rules (enforced by Checkstyle)

- Classes / interfaces / enums: `PascalCase`
- Methods / fields / locals: `camelCase`
- Constants (`static final`): `UPPER_SNAKE_CASE`
- Packages: `lowercase.nodots.nounderscores`
- Test methods: `should_{expected}_{when_condition}` pattern

## Formatting (enforced by Spotless / Google Java Format)

Run `mvn spotless:apply` before committing. Never hand-format — let the tool own it.

## After any .java change

Verify:
1. `mvn clean verify` — 0 errors, 0 warnings.
2. `mvn spotless:check` — no formatting drift.
3. `mvn checkstyle:check` — 0 violations.
