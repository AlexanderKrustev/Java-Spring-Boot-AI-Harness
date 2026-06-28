# {{ProductName}} — Java Coding Standards

> The single source of truth for how we write Java in this repo (`apps/api`). Most of this is
> machine-enforced; the parts that can't be are called out explicitly as **convention (not
> enforced)** and are upheld by review.

**Baseline:** Java 21 LTS / Spring Boot 3.x. Strict from day one — greenfield, so there is no
legacy debt and this is the cheapest time to adopt it.

## Where the rules live

| File | Enforces |
|---|---|
| `apps/api/pom.xml` | Compiler settings (`-release 21`, `--enable-preview` if needed), Checkstyle + SpotBugs + PMD + Spotless plugin config. |
| `apps/api/checkstyle.xml` | Checkstyle rules (Google baseline, tightened). |
| `apps/api/spotbugs-exclude.xml` | SpotBugs false-positive suppressions with justification comments. |
| `.editorconfig` | Shared charset, indent, final newline. |
| This document | The *why*, plus conventions no analyzer can enforce. |

## Severity model

`maven-compiler-plugin` uses `-Werror` equivalent via `<compilerArg>-Xlint:all</compilerArg>`.
Checkstyle, SpotBugs, and PMD all run at `error` severity in CI — a violation fails the build.
`spotless:apply` autofixes formatting (Google Java Format). If a rule produces a genuine false
positive, suppress it **narrowly** at the site with a justification comment:

```java
@SuppressWarnings("PMD.TooManyMethods") // ProjectService intentionally owns all project use cases
```

Never add a global suppression. Never suppress without a reason comment.

---

## Architecture & type conventions

### Entities are rich and mutable — not records

Entities (`Project`, `Document`, `Tenant`) are **plain mutable classes** with:
- Identity-based equality (`id` field, never `equals` on business fields).
- Encapsulated state behind named behaviour methods.
- Invariants enforced in those methods during state transitions.
- `protected` no-arg constructor (JPA proxy) — never `public`.

Records are wrong for entities. **Convention (not enforced):** do not model JPA entities as records.

### Where records *are* allowed

- **Value objects** — immutable, value-equality types (`Money`, `TenantId`, `EmailAddress`).
- **Command / query inputs** — `CreateProjectCommand`, `GetProjectsQuery`.
- **DTO / response objects** — `ProjectDto`, `ProjectResponse`.
- **Request records** at the API boundary — annotated with Bean Validation constraints.

Records appear at the edges (values and the parse layer), never as the entities in between.

### No field injection

**Convention (enforced by PMD `InjectionAutowiredField` rule):** `@Autowired` on fields is
banned. Constructor injection only; fields are `private final`.

```java
// WRONG
@Autowired
private ProjectRepository projectRepository;

// RIGHT
private final ProjectRepository projectRepository;

public ProjectServiceImpl(ProjectRepository projectRepository) {
    this.projectRepository = Objects.requireNonNull(projectRepository);
}
```

### No Lombok

**Convention (not enforced by analysis — enforced by code review).** Lombok annotations
(`@Data`, `@Builder`, `@Getter`, etc.) are banned. Write explicit constructors, getters,
and `static` factory methods. The verbosity is intentional — it keeps entities readable
and debuggable and avoids Lombok's interaction with Hibernate proxies.

---

## Language & style (enforced via Checkstyle + Spotless)

### Formatting
Google Java Format (via Spotless). `spotless:apply` autofixes. Key rules:
- 2-space indent for continuation lines; 4-space indent for blocks.
- 100-character line limit.
- K&R braces (`{` on same line for class/method bodies).
- Blank line between methods; no blank line at top/bottom of a method body.

### Imports
- No wildcard imports (`import java.util.*;` is banned).
- Group order: `java.*`, `javax.*` / `jakarta.*`, third-party, `com.{{company}}.*` — separated
  by blank lines. Enforced by Checkstyle `ImportOrder`.

### Naming

| Symbol | Convention | Example |
|---|---|---|
| Class / Interface / Enum / Annotation | PascalCase | `ProjectService`, `IProjectRepository` |
| Method / field / local variable | camelCase | `findByTenantId`, `tenantId` |
| Constant (`static final`) | `UPPER_SNAKE_CASE` | `MAX_RETRY_COUNT` |
| Package | lowercase, no underscores | `com.acme.myapp.domain.projects` |
| Test class | `{ClassName}Test` or `{ClassName}IT` | `ProjectServiceTest`, `ProjectControllerIT` |
| Test method | `should_{expected}_{when_condition}` | `should_throw_when_name_is_blank` |

### Modifiers
Access modifiers required on all non-interface members. Prefer the most restrictive access.
`public` only when another package needs it. `package-private` for collaborators within the
same package.

### Null handling
- `Objects.requireNonNull(x, "x must not be null")` in constructors / factory methods for
  mandatory parameters.
- `Optional<T>` as a **return type only** — never as a field type, constructor parameter, or
  method parameter.
- Prefer null-object patterns or `Optional` over returning `null` from public methods.
- **No `@NonNull` / `@Nullable` annotations from Lombok or non-JDK sources** (they require
  Lombok which is banned). Use `Objects.requireNonNull` defensively instead.

---

## Async discipline (convention — review-enforced)

- `CompletableFuture` is acceptable for parallelism inside a service call.
- **No blocking calls** (`Thread.sleep`, `Future.get()` without timeout, JDBC) on
  `@Async` managed threads — schedule them on a dedicated `ThreadPoolTaskExecutor`.
- Thread a `TenantContext` / security context through async boundaries explicitly
  (Spring's `SecurityContextHolder` does not propagate automatically across thread pools
  without a `DelegatingSecurityContextExecutor`).
- `@Async` methods must return `CompletableFuture<T>` or `void` — never a raw domain type.

---

## Testing conventions (convention — review-enforced)

- **Unit tests** (`*Test.java`): JUnit 5 + Mockito. No Spring context. Test domain and
  service logic in isolation. Mock only at layer boundaries.
- **Integration tests** (`*IT.java`): `@SpringBootTest` + Testcontainers (Oracle or
  PostgreSQL image). Hit a real DB. Test the full slice from controller to DB and back.
- **No mocking of `SimpleJdbcCall`** in integration tests — use Testcontainers with the
  real stored procedures deployed via Flyway migrations.
- One assertion per conceptual scenario (AAA: Arrange / Act / Assert).
- No `Thread.sleep` in tests — use `Awaitility` for async assertions (needs approval as
  a test-scope dependency).

---

## Changing a standard

These files *are* the standard — edit them, don't work around them. A reactive Checkstyle
suppression needs the justification comment described above. A change to a genuine convention
(anything marked **convention** here) must be updated in this document in the same change
so the two never drift.
