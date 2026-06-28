# {{ProductName}} — Backend Architecture Standards

> **Status: PRE-SCAFFOLD (governance written).** No `apps/api` project code is scaffolded yet,
> but the decisions below have been ratified into enforceable rules + skills under `.claude/`.
> This document is the rationale behind them. OPEN DECISIONs are flagged in §10.

This document records our backend standards for the Java/Spring Boot stack: domain modelling,
layering, Spring Data JPA / Hibernate persistence, Flyway migrations, PL/SQL integration,
REST API design, and the service/handler pattern.

> ## ⛔ Governance: no library without Alex's approval
> **Never introduce, assume, or default to a third-party Maven dependency without Alex's
> explicit, per-library approval.** Prefer Spring Boot starters or the JDK. Already
> rejected: **Lombok** (hides code structure), **MapStruct** (codegen magic — hand-roll mapping).
> Approval-pending if ever proposed: Resilience4j, OpenFeign, ModelMapper. Built into
> the Spring ecosystem and therefore fine: Spring Retry, Spring Cache, Spring Async.

---

## 0. TL;DR — proposed shape

| Concern | Proposal |
|---|---|
| **API style** | Spring MVC `@RestController` + `@Controller` (Thymeleaf), **feature folders** at the API layer. Thin: validate → call service → map result. |
| **Layers (packages)** | `domain` ← `application` ← `infrastructure` ← `api` / `config`. Group by **feature**, not by technical convention. |
| **Domain** | Rich mutable JPA entities; `protected` no-arg ctor (JPA); `public static create(...)` factory; private setters; invariants throw. `tenant_id` first-class. |
| **Application** | Use cases as `@Service` classes — one service per aggregate/feature; interface in `application/`, implementation in `infrastructure/` for cross-layer contracts. |
| **Errors & validation** | Three distinct scopes (API contract via Bean Validation / Application business / Domain invariants that throw). **Every API failure → RFC 7807 ProblemDetail, always.** |
| **Persistence** | Spring Data JPA repositories (write side) + custom `@Repository` for complex queries and PL/SQL calls. Hibernate for ORM; Flyway for all schema changes. |
| **Transactions** | `@Transactional` on the **service method** (application layer boundary), never on repositories or domain methods. Read-only queries use `@Transactional(readOnly = true)`. |
| **PL/SQL** | Called exclusively from `infrastructure/` via `SimpleJdbcCall` or named stored procedure. Never from service or domain layers. |
| **Frontend** | Thymeleaf server-side rendering; `@Controller` returns view names; `@RestController` for JSON APIs. Shared layout via Thymeleaf Layout Dialect. |

---

## 1. Module & package layout

**Proposed for {{ProductName}}** (`apps/api/src/main/java/com/{{company}}/{{project}}/`):

```
com.{{company}}.{{project}}/
├─ domain/
│  ├─ projects/
│  │  ├─ Project.java                    JPA entity (aggregate root)
│  │  ├─ ProjectStatus.java              enum / value object
│  │  └─ ProjectRepository.java          interface (write-side contract declared in domain)
│  └─ shared/
│     └─ TenantEntity.java               (optional shared base — see §3)
├─ application/
│  ├─ projects/
│  │  ├─ ProjectService.java             interface
│  │  ├─ CreateProjectCommand.java       record (input DTO)
│  │  ├─ ProjectDto.java                 record (output DTO)
│  │  └─ ProjectNotFoundException.java
│  └─ shared/
│     └─ Result.java                     minimal Result<T> (in Shared)
├─ infrastructure/
│  ├─ projects/
│  │  ├─ ProjectServiceImpl.java         @Service implements ProjectService
│  │  ├─ ProjectJpaRepository.java       Spring Data JPA interface
│  │  ├─ ProjectRepositoryAdapter.java   implements ProjectRepository (domain contract)
│  │  └─ ProjectStoredProcedures.java    PL/SQL callers via SimpleJdbcCall
│  └─ persistence/
│     └─ JpaConfig.java
├─ api/
│  ├─ projects/
│  │  ├─ ProjectController.java          @RestController or @Controller
│  │  ├─ CreateProjectRequest.java       record (Bean Validation annotations)
│  │  └─ ProjectResponse.java            record
│  └─ shared/
│     ├─ GlobalExceptionHandler.java     @RestControllerAdvice → ProblemDetail
│     └─ ApiConstants.java
└─ config/
   ├─ SecurityConfig.java
   ├─ WebMvcConfig.java
   └─ FlywayConfig.java
```

**Hard rules:**
- Domain has **zero** Spring or infrastructure annotations (no `@Entity` in domain package is
  a stretch goal — pragmatic exception: JPA annotations are accepted in `domain/` since
  Hibernate is the only persistence mechanism and a separate entity model is ceremony).
- Application interfaces live in `application/`; implementations live in `infrastructure/`.
- **Group by feature slice inside every package tier** — `projects/`, `documents/`, `tenancy/` —
  never `services/`, `controllers/`, `repositories/` as top-level groupings.
- `config/` holds only Spring configuration classes (`@Configuration`, `@Bean`).

---

## 2. REST API layer

**Controllers are thin.** A controller:
1. Accepts the request (validated via `@Valid`).
2. Maps request → command/query.
3. Calls the service.
4. Maps result → response + HTTP status.

No business logic, no persistence, no transactions in controllers.

```java
@RestController
@RequestMapping("/api/v1/projects")
public class ProjectController {

    private final ProjectService projectService;

    public ProjectController(ProjectService projectService) {
        this.projectService = projectService;
    }

    @PostMapping
    public ResponseEntity<ProjectResponse> create(
            @Valid @RequestBody CreateProjectRequest request,
            @AuthenticationPrincipal UserDetails user) {
        var command = new CreateProjectCommand(request.name(), request.tenantId());
        var project = projectService.create(command);
        return ResponseEntity.status(HttpStatus.CREATED).body(ProjectResponse.from(project));
    }
}
```

**Error handling via `@RestControllerAdvice`:**
Every exception maps to a `ProblemDetail` (RFC 7807, Spring 6+). The global handler is the
single place that converts exceptions to HTTP responses — no exception swallowing in controllers.

```java
@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(ProjectNotFoundException.class)
    public ProblemDetail handleNotFound(ProjectNotFoundException ex) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ProblemDetail handleValidation(MethodArgumentNotValidException ex) {
        var detail = ProblemDetail.forStatus(HttpStatus.UNPROCESSABLE_ENTITY);
        // populate field errors
        return detail;
    }
}
```

---

## 3. Domain layer — rich JPA entities

```java
@Entity
@Table(name = "projects")
public class Project {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @Column(name = "tenant_id", nullable = false, updatable = false)
    private UUID tenantId;

    @Column(name = "name", nullable = false)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    private ProjectStatus status;

    protected Project() { }  // JPA only

    public static Project create(UUID tenantId, String name) {
        Objects.requireNonNull(tenantId, "tenantId must not be null");
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("name must not be blank");
        }
        var project = new Project();
        project.tenantId = tenantId;
        project.name = name.trim();
        project.status = ProjectStatus.ACTIVE;
        return project;
    }

    public void rename(String newName) {
        if (newName == null || newName.isBlank()) {
            throw new IllegalArgumentException("name must not be blank");
        }
        this.name = newName.trim();
    }

    // Getters only — no public setters
    public UUID getId() { return id; }
    public UUID getTenantId() { return tenantId; }
    public String getName() { return name; }
    public ProjectStatus getStatus() { return status; }
}
```

**Rules:**
- `protected` no-arg constructor (JPA proxy requirement) — never `public`.
- `public static create(...)` factory enforces invariants at construction.
- **No public setters.** State changes through named behaviour methods.
- `@Column(updatable = false)` on `id` and `tenant_id`.
- Invariant violations **throw** (`IllegalArgumentException` or a domain-specific exception).
- `@Enumerated(EnumType.STRING)` always — never `ORDINAL` (fragile to reordering).

**On a shared `TenantEntity` base class:** OPEN DECISION (§10-A). A base class with `id`
and `tenantId` removes repetition across entities but introduces inheritance coupling. Default:
keep entities flat and repeat the fields — revisit when ≥3 entities exist.

---

## 4. Application layer — services

```java
public interface ProjectService {
    ProjectDto create(CreateProjectCommand command);
    ProjectDto findById(UUID id, UUID tenantId);
}
```

```java
@Service
@Transactional
public class ProjectServiceImpl implements ProjectService {

    private final ProjectRepository projectRepository;

    public ProjectServiceImpl(ProjectRepository projectRepository) {
        this.projectRepository = projectRepository;
    }

    @Override
    public ProjectDto create(CreateProjectCommand command) {
        var project = Project.create(command.tenantId(), command.name());
        projectRepository.save(project);
        return ProjectDto.from(project);
    }

    @Override
    @Transactional(readOnly = true)
    public ProjectDto findById(UUID id, UUID tenantId) {
        return projectRepository.findByIdAndTenantId(id, tenantId)
            .map(ProjectDto::from)
            .orElseThrow(() -> new ProjectNotFoundException(id));
    }
}
```

**Rules:**
- `@Transactional` on the **class or method** — never on repositories, controllers, or domain.
- Read-only queries use `@Transactional(readOnly = true)` — Hibernate skips dirty checking,
  Hibernate session flushes are skipped, and the JDBC driver may optimize read-only connections.
- Services depend on domain repository **interfaces** (declared in `domain/`), not Spring Data
  JPA interfaces (declared in `infrastructure/`).
- Input: command/query records. Output: DTO records. Never expose entities across the layer boundary.

### 4.1 Validation — three distinct scopes (DECIDED)

| Scope | Where | Validates | Rule |
|---|---|---|---|
| **Contract** | Controller / request record (Bean Validation `@Valid`) | Request shape, required fields, format. | **No DB calls.** Pure contract. Fail → 422 `ProblemDetail`. |
| **Business** | Service method (manual checks / Spring's `Validator`) | Rules needing data context ("is name unique per tenant?"). | May read DB. Throw a typed application exception → `ProblemDetail` via advice. |
| **Invariant** | Domain entity factory / behaviour methods | Object can never be created or mutated into invalid state. | Last line of defence. Always **throws**. |

**No Bean Validation annotations on entities** (they belong on request records at the API boundary,
not on persistence entities — the contract and invariant scopes must not merge).

### 4.2 Failure model

Services throw typed exceptions (`ProjectNotFoundException`, `DuplicateProjectNameException`).
The `@RestControllerAdvice` maps each to a `ProblemDetail`. Every API failure returns RFC 7807
— no bare status codes, no raw exception messages in the response body.

For internal operations where callers need to handle failure without exceptions (e.g. async
tasks, batch jobs), use a minimal hand-rolled `Result<T>` (`application/shared/Result.java`) —
same railway-oriented principle as the .NET harness.

---

## 5. Persistence — Hibernate + Spring Data JPA

### 5.1 Repository split

**Write-side (per aggregate root):**
```java
// Domain contract — lives in domain/projects/
public interface ProjectRepository {
    Optional<Project> findByIdAndTenantId(UUID id, UUID tenantId);
    void save(Project project);
    void delete(Project project);
}

// Infrastructure adapter — lives in infrastructure/projects/
@Repository
public class ProjectRepositoryAdapter implements ProjectRepository {

    private final ProjectJpaRepository jpaRepository;

    public ProjectRepositoryAdapter(ProjectJpaRepository jpaRepository) {
        this.jpaRepository = jpaRepository;
    }

    @Override
    public Optional<Project> findByIdAndTenantId(UUID id, UUID tenantId) {
        return jpaRepository.findByIdAndTenantId(id, tenantId);
    }
    // ...
}

// Spring Data JPA — lives in infrastructure/projects/
public interface ProjectJpaRepository extends JpaRepository<Project, UUID> {
    Optional<Project> findByIdAndTenantId(UUID id, UUID tenantId);

    @Query("SELECT p FROM Project p WHERE p.tenantId = :tenantId")
    List<Project> findAllByTenantId(@Param("tenantId") UUID tenantId);
}
```

**Read-side (queries, reports):** bypass the domain repository; project directly to DTOs.

```java
@Repository
public class ProjectQueryRepository {

    private final EntityManager em;

    public ProjectQueryRepository(EntityManager em) {
        this.em = em;
    }

    public List<ProjectSummaryDto> findSummariesByTenant(UUID tenantId) {
        return em.createQuery(
            "SELECT new com.{{company}}.{{project}}.application.projects.ProjectSummaryDto(p.id, p.name, p.status) " +
            "FROM Project p WHERE p.tenantId = :tenantId ORDER BY p.name",
            ProjectSummaryDto.class)
            .setParameter("tenantId", tenantId)
            .getResultList();
    }
}
```

### 5.2 Hibernate configuration rules

- `spring.jpa.hibernate.ddl-auto=validate` in all non-test environments — Flyway owns DDL.
- `spring.jpa.open-in-view=false` — no OSIV; lazy loading must happen inside `@Transactional`.
- Use `FetchType.LAZY` on all associations by default. Eager-load only when profiling proves it.
- **Never `@OneToMany` without `mappedBy` + `cascade = CascadeType.ALL` + `orphanRemoval = true`**
  on the owning side — misconfigured bidirectional associations cause N+1s.
- `@BatchSize(size = 25)` on collections to mitigate N+1 when lazy collections are iterated.
- `@NaturalId` for business keys (email, slug, external ID) — Hibernate caches them efficiently.

### 5.3 Tenancy — query filters

Use Hibernate Filters for tenant isolation:
```java
@Entity
@FilterDef(name = "tenantFilter", parameters = @ParamDef(name = "tenantId", type = UUID.class))
@Filter(name = "tenantFilter", condition = "tenant_id = :tenantId")
public class Project { ... }
```

Activate in a `TenantFilterAspect` (Spring AOP) that fires on every `@Transactional` service method:
- **Fail closed** — if no tenant context is present, throw rather than return all rows.
- Treat `session.disableFilter("tenantFilter")` as a **privileged, audited** operation.

---

## 6. Flyway — all schema changes

**The single rule: Flyway owns all DDL.** Hibernate never creates or alters tables.

File naming:
```
src/main/resources/db/migration/
├── V1__create_projects.sql
├── V2__add_project_status.sql
├── V3__create_documents.sql
└── R__stored_procedure_get_project_summary.sql  ← repeatable for PL/SQL
```

**Rules:**
- `V{version}__{description}.sql` — versioned, run once, **never edited after commit**.
- `R__{description}.sql` — repeatable, re-run when checksum changes (PL/SQL bodies, views).
- Use `U{version}__{description}.sql` (undo scripts) only with explicit approval — Flyway Teams.
- Every migration runs in a transaction (Oracle: DDL is auto-committed — see §7).
- Column/table names: `snake_case` to match Oracle/PostgreSQL conventions.
- Include `-- flyway:comment` for intent; keep DDL readable.

```sql
-- V1__create_projects.sql
CREATE TABLE projects (
    id          RAW(16)       DEFAULT SYS_GUID() NOT NULL,
    tenant_id   RAW(16)                          NOT NULL,
    name        VARCHAR2(255)                    NOT NULL,
    status      VARCHAR2(50)                     NOT NULL,
    created_at  TIMESTAMP WITH TIME ZONE         NOT NULL,
    updated_at  TIMESTAMP WITH TIME ZONE         NOT NULL,
    CONSTRAINT pk_projects PRIMARY KEY (id),
    CONSTRAINT ck_projects_status CHECK (status IN ('ACTIVE', 'ARCHIVED'))
);

CREATE INDEX idx_projects_tenant_id ON projects (tenant_id);
```

---

## 7. PL/SQL integration

PL/SQL stored procedures and functions live in Oracle. They are called **exclusively from
`infrastructure/`** via `SimpleJdbcCall`. The application layer defines an interface; the
infrastructure layer implements it.

```java
// application/projects/ProjectReportService.java
public interface ProjectReportService {
    ProjectSummaryReport generateSummary(UUID tenantId, LocalDate asOf);
}

// infrastructure/projects/ProjectReportServiceImpl.java
@Service
public class ProjectReportServiceImpl implements ProjectReportService {

    private final SimpleJdbcCall getSummaryProc;

    public ProjectReportServiceImpl(DataSource dataSource) {
        this.getSummaryProc = new SimpleJdbcCall(dataSource)
            .withProcedureName("PKG_PROJECT_REPORTS.GET_SUMMARY")
            .declareParameters(
                new SqlParameter("p_tenant_id", Types.VARCHAR),
                new SqlParameter("p_as_of_date", Types.DATE),
                new SqlOutParameter("p_result", OracleTypes.CURSOR, new ProjectSummaryRowMapper())
            );
    }

    @Override
    public ProjectSummaryReport generateSummary(UUID tenantId, LocalDate asOf) {
        var params = new MapSqlParameterSource()
            .addValue("p_tenant_id", tenantId.toString())
            .addValue("p_as_of_date", Date.valueOf(asOf));
        var result = getSummaryProc.execute(params);
        // map result
    }
}
```

**Repeatable Flyway migration for the package body:**
```sql
-- R__pkg_project_reports.sql
CREATE OR REPLACE PACKAGE BODY PKG_PROJECT_REPORTS AS

    PROCEDURE GET_SUMMARY(
        p_tenant_id  IN  VARCHAR2,
        p_as_of_date IN  DATE,
        p_result     OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN p_result FOR
            SELECT p.id, p.name, p.status
            FROM   projects p
            WHERE  p.tenant_id = HEXTORAW(REPLACE(p_tenant_id, '-', ''))
            AND    p.created_at <= p_as_of_date;
    END GET_SUMMARY;

END PKG_PROJECT_REPORTS;
/
```

**Rules:**
- Package specs (`R__pkg_x_spec.sql`) and bodies (`R__pkg_x_body.sql`) are separate repeatable
  migrations — changing the spec is a breaking change; changing the body is not.
- Never call `StoredProcedure` directly from a `@Service` or `@Controller`.
- PL/SQL exceptions (`ORA-XXXXX`) must be caught in `infrastructure/` and translated to typed
  application exceptions before crossing into the service layer.
- Test PL/SQL calls with `@SpringBootTest` + a real Oracle DB (Testcontainers with
  `gvenzl/oracle-free`) — never mock `SimpleJdbcCall`.

---

## 8. Thymeleaf frontend

See `docs/projectStandards/frontend-standards.md` for full detail. Key rules:
- `@Controller` (not `@RestController`) returns a template name string.
- Bind form data via `th:object` + `@ModelAttribute`; validate with `@Valid` + `BindingResult`.
- Use Thymeleaf Layout Dialect (`layout:decorate`) for shared page shell — one `layout.html`.
- CSRF protection is on by default via Spring Security — never disable for HTML form endpoints.
- Feature templates live alongside their controller: `templates/projects/list.html`,
  `templates/projects/detail.html`.

---

## 9. What we deliberately do NOT adopt

1. **Lombok** — hides constructors and getters, complicates debugging, interacts poorly with
   explicit rich entities.
2. **MapStruct** — codegen magic; hand-roll the `ProjectDto.from(Project)` factory method instead.
3. **`spring.jpa.hibernate.ddl-auto=create` or `update`** in any non-test profile — Flyway owns DDL.
4. **`@Autowired` field injection** — replaced by constructor injection everywhere.
5. **Checked exceptions propagated across layers** — catch at the infrastructure boundary, rethrow
   as typed unchecked application exceptions.
6. **Fat service classes** grouping unrelated features — group by feature, not by technical role.
7. **`@Transactional` on repositories** — transaction boundary is the service layer.
8. **Oracle-specific JDBC in the application or domain layer** — Oracle code lives in `infrastructure/`.

---

## 10. OPEN DECISIONS (need Alex)

| # | Decision | Recommendation |
|---|---|---|
| **A** | **Shared `TenantEntity` base class?** Removes `id`/`tenantId` duplication across entities. | Defer — add when ≥3 entities exist. If added: `@MappedSuperclass`, not `@Entity`. |
| **B** | **UUID generation strategy — database or application?** Oracle `SYS_GUID()` vs Java `UUID.randomUUID()`. | Application-side (`UUID.randomUUID()`) with `@GeneratedValue(strategy = GenerationType.UUID)` (JPA 3.1). Domain stays DB-agnostic. |
| **C** | **Spring Security auth model** — session-based (Thymeleaf) vs JWT bearer (REST)? | Session-based for Thymeleaf views; JWT for REST API endpoints. Hybrid via two `SecurityFilterChain` beans. |
| **D** | **Background jobs** — Spring `@Scheduled` vs Quartz vs a queue? | `@Scheduled` until a use case needs persistence or clustering (then Quartz — a library, needs approval). |
| **E** | **PostgreSQL or Oracle as primary DB?** PL/SQL implies Oracle; PostgreSQL is simpler. | Oracle if PL/SQL procedures are essential business logic; PostgreSQL if PL/SQL is legacy. Commit to one before scaffold. |
