# {{ProductName}} — Database Standards (Flyway + PL/SQL + Oracle/PostgreSQL)

> The single source of truth for how we manage schema, migrations, and PL/SQL in this repo.
> All DDL goes through Flyway. All PL/SQL is called from the `infrastructure/` layer only.

**Baseline:** Flyway 10.x · Oracle Database 19c+ (primary) or PostgreSQL 16+ (alternative) ·
Hibernate 6.x (validation mode only in non-test environments).

---

## 1. Flyway — the only schema authority

**Invariant: Hibernate never creates or modifies tables.** `spring.jpa.hibernate.ddl-auto`
is set to `validate` in all non-test environments. In tests it may be `create-drop` with an
in-memory DB **only** if no stored procedures are under test; otherwise use Testcontainers
and real Flyway migrations.

### 1.1 Migration file naming

```
src/main/resources/db/migration/
├── V1__initial_schema.sql              Versioned — run once, never edited
├── V2__add_tenant_isolation.sql
├── V3__create_documents.sql
├── V4__add_documents_fk.sql
├── R__pkg_project_reports_spec.sql     Repeatable — package spec
├── R__pkg_project_reports_body.sql     Repeatable — package body
└── R__vw_project_summary.sql           Repeatable — view
```

| Prefix | Type | When re-run | Editable after commit? |
|---|---|---|---|
| `V{n}__{desc}.sql` | Versioned | Never | **NO** — adding a new `V` is the only fix |
| `R__{desc}.sql` | Repeatable | On checksum change | Yes (a code change triggers re-run) |
| `U{n}__{desc}.sql` | Undo | Manually triggered | Requires Flyway Teams — Alex's approval |

**Version numbering:** sequential integers (`V1`, `V2`, …) not timestamps — avoids merge
conflicts on the version number. Use a timestamp-based suffix if parallel branches are common
(`V20240601_1`, `V20240601_2`).

### 1.2 Migration authoring rules

- Use a comment header stating intent:
  ```sql
  -- V3__create_documents.sql
  -- Creates the documents table and links it to projects.
  -- All document content is stored externally; only metadata lives here.
  ```
- All identifiers in `snake_case` — Oracle folds unquoted names to UPPERCASE internally;
  use double-quotes in queries or adopt a consistent convention.
- Always specify `NOT NULL` explicitly. Never rely on the database default.
- Every `NOT NULL` column without an application default needs a `DEFAULT` value for
  the migration that adds it to an existing table (avoid locking large tables).
- Add indexes in the same migration as the table creation:
  ```sql
  CREATE INDEX idx_documents_tenant_id ON documents (tenant_id);
  CREATE INDEX idx_documents_project_id ON documents (project_id);
  ```
- Foreign keys: always name them (`CONSTRAINT fk_documents_projects FOREIGN KEY ...`).
- Constraints: always name them (`CONSTRAINT ck_projects_status CHECK ...`).

### 1.3 Oracle-specific DDL notes

| Concern | Oracle behavior | Rule |
|---|---|---|
| DDL auto-commits | DDL implicitly commits; no rollback on error | Keep migrations atomic; use `EXECUTE IMMEDIATE` for DDL inside PL/SQL |
| UUID storage | `RAW(16)` for Hibernate UUID; or `VARCHAR2(36)` for readability | Use `RAW(16)` with Java UUID → `byte[]` conversion OR `VARCHAR2(36)` — decide once, enforce everywhere |
| BOOLEAN | `NUMBER(1)` (Oracle 19c); native `BOOLEAN` in Oracle 23c+ | Map via `@Convert(converter = BooleanToNumberConverter.class)` on Java side for 19c |
| Sequences | `CREATE SEQUENCE` for numeric PKs; `SYS_GUID()` for UUIDs | Prefer Java-side UUID (`UUID.randomUUID()`) — DB-independent |
| `CLOB` / `BLOB` | Large object types, different fetch behavior | Mark with `@Lob` + `@Basic(fetch = FetchType.LAZY)` |
| `TIMESTAMP WITH TIME ZONE` | Oracle's equivalent of `timestamptz` | Use `TIMESTAMP WITH TIME ZONE` for all datetime columns; all Java `Instant`/`OffsetDateTime` |

### 1.4 Flyway baseline (existing DB)

For a DB that already has schema: run `flyway baseline` to mark the current state as `V1`,
then add new migrations from `V2` onward. Never retrofit versioned migrations to describe
pre-existing state — the baseline is the starting point.

---

## 2. PL/SQL standards

### 2.1 Package structure

All PL/SQL lives in packages (never standalone procedures/functions). Each package has a
separate `spec` and `body` repeatable migration:

```
R__pkg_{domain}_{purpose}_spec.sql      Package specification (public API)
R__pkg_{domain}_{purpose}_body.sql      Package body (implementation)
```

Package naming: `PKG_{DOMAIN}_{PURPOSE}` — e.g. `PKG_PROJECT_REPORTS`, `PKG_TENANT_ADMIN`.

**Spec (public API):**
```sql
-- R__pkg_project_reports_spec.sql
CREATE OR REPLACE PACKAGE PKG_PROJECT_REPORTS AS

    TYPE t_project_summary_row IS RECORD (
        project_id   RAW(16),
        project_name VARCHAR2(255),
        status       VARCHAR2(50)
    );

    TYPE t_project_summary_tab IS TABLE OF t_project_summary_row;

    PROCEDURE GET_SUMMARY(
        p_tenant_id  IN  VARCHAR2,
        p_as_of_date IN  DATE,
        p_result     OUT SYS_REFCURSOR
    );

    FUNCTION COUNT_ACTIVE(
        p_tenant_id IN VARCHAR2
    ) RETURN NUMBER;

END PKG_PROJECT_REPORTS;
/
```

**Body (implementation):**
```sql
-- R__pkg_project_reports_body.sql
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
            WHERE  p.tenant_id   = HEXTORAW(REPLACE(p_tenant_id, '-', ''))
            AND    p.created_at <= CAST(p_as_of_date AS TIMESTAMP WITH TIME ZONE)
            ORDER  BY p.name;
    EXCEPTION
        WHEN OTHERS THEN
            -- Log and re-raise; never swallow
            RAISE;
    END GET_SUMMARY;

    FUNCTION COUNT_ACTIVE(p_tenant_id IN VARCHAR2) RETURN NUMBER IS
        v_count NUMBER;
    BEGIN
        SELECT COUNT(*)
        INTO   v_count
        FROM   projects
        WHERE  tenant_id = HEXTORAW(REPLACE(p_tenant_id, '-', ''))
        AND    status    = 'ACTIVE';
        RETURN v_count;
    END COUNT_ACTIVE;

END PKG_PROJECT_REPORTS;
/
```

### 2.2 PL/SQL coding rules

- **Exception handling:** never `WHEN OTHERS THEN NULL` (silent swallowing). Either log and
  re-raise (`RAISE`) or raise a named application exception.
- **Named exceptions:** define application exceptions in a shared `PKG_EXCEPTIONS` package.
  ```sql
  PKG_EXCEPTIONS.TENANT_NOT_FOUND EXCEPTION;
  PRAGMA EXCEPTION_INIT(PKG_EXCEPTIONS.TENANT_NOT_FOUND, -20001);
  ```
- **`%TYPE` and `%ROWTYPE`** for variable declarations — avoids type drift when the table changes.
- **Cursor `FOR` loops** preferred over explicit `OPEN`/`FETCH`/`CLOSE` for simple result sets.
- **Bulk operations** (`FORALL`, `BULK COLLECT`) for set-based processing; never row-by-row in a loop.
- **No DDL inside DML transactions** (implicit commit issue on Oracle).
- **Autonomous transactions** (`PRAGMA AUTONOMOUS_TRANSACTION`) only for audit logging — never
  for business logic (they escape the caller's transaction boundary).
- All IN parameters named `p_{name}`, OUT parameters `p_{name}`, local variables `v_{name}`,
  constants `c_{name}` — scope prefix convention.

### 2.3 Calling PL/SQL from Java

Use `SimpleJdbcCall` (Spring JDBC). Never use raw `CallableStatement` directly in
service or domain code.

```java
// infrastructure/projects/ProjectReportServiceImpl.java
@Service
public class ProjectReportServiceImpl implements ProjectReportService {

    private final SimpleJdbcCall getSummaryCall;

    public ProjectReportServiceImpl(DataSource dataSource) {
        this.getSummaryCall = new SimpleJdbcCall(dataSource)
            .withCatalogName("PKG_PROJECT_REPORTS")   // Oracle package name
            .withProcedureName("GET_SUMMARY")
            .declareParameters(
                new SqlParameter("p_tenant_id",  Types.VARCHAR),
                new SqlParameter("p_as_of_date", Types.DATE),
                new SqlOutParameter("p_result",  OracleTypes.CURSOR,
                    new BeanPropertyRowMapper<>(ProjectSummaryRow.class))
            );
    }

    @Override
    @Transactional(readOnly = true)
    public List<ProjectSummaryRow> getSummary(UUID tenantId, LocalDate asOf) {
        var params = new MapSqlParameterSource()
            .addValue("p_tenant_id",  tenantId.toString())
            .addValue("p_as_of_date", Date.valueOf(asOf));

        try {
            Map<String, Object> result = getSummaryCall.execute(params);
            return (List<ProjectSummaryRow>) result.get("p_result");
        } catch (DataAccessException e) {
            throw new ProjectReportException("Failed to generate project summary", e);
        }
    }
}
```

**`ORA-XXXXX` error mapping** — catch `DataAccessException` subclasses in `infrastructure/` and
translate to typed application exceptions before the call returns to the service layer:

```java
} catch (DataIntegrityViolationException e) {
    // ORA-00001: unique constraint violated
    throw new DuplicateProjectNameException(command.name());
} catch (DataAccessException e) {
    throw new ProjectPersistenceException("Unexpected DB error", e);
}
```

---

## 3. Column type mapping reference (Java ↔ Oracle)

| Java type | Oracle column type | JPA / Hibernate mapping |
|---|---|---|
| `UUID` | `RAW(16)` | `@Column` + custom converter, or `VARCHAR2(36)` |
| `String` | `VARCHAR2(n)` | `@Column(length = n)` |
| `String` (large) | `CLOB` | `@Lob` |
| `Instant` / `OffsetDateTime` | `TIMESTAMP WITH TIME ZONE` | Hibernate 6 maps natively |
| `LocalDate` | `DATE` | `@Column` |
| `boolean` / `Boolean` | `NUMBER(1,0)` (Oracle 19c) | `@Convert(converter = ...)` |
| `int` / `Integer` | `NUMBER(10)` | Default |
| `long` / `Long` | `NUMBER(19)` | Default |
| `BigDecimal` | `NUMBER(p,s)` | `@Column(precision = p, scale = s)` |
| `byte[]` | `BLOB` | `@Lob` |

---

## 4. Testing the DB layer

- **Always use Testcontainers** for integration tests that touch the DB — `gvenzl/oracle-free`
  image for Oracle, `postgres` for PostgreSQL.
- Run Flyway migrations (including PL/SQL repeatable scripts) inside the Testcontainers
  lifecycle before any test runs.
- **Never mock `SimpleJdbcCall`** in integration tests — the PL/SQL is part of what you're testing.
- Unit tests that need a repository: use an in-memory stub (hand-written `List`-backed implementation
  of the domain repository interface) — not H2 (H2's Oracle dialect does not support PL/SQL).
