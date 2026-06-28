# Skill: plsql-integration

Wire a PL/SQL stored procedure or function into the Spring Boot application — application
interface, `SimpleJdbcCall` infrastructure implementation, Oracle error translation,
Flyway repeatable migration for the package.

**Use when:** adding or changing a call to an Oracle stored procedure or function.

## Layers involved

1. `application/{feature}/{Feature}ProcService.java` — interface declaring the operation
2. `infrastructure/{feature}/{Feature}ProcServiceImpl.java` — `SimpleJdbcCall` implementation  
3. `db/migration/R__pkg_{domain}_{purpose}_spec.sql` — package spec (repeatable)
4. `db/migration/R__pkg_{domain}_{purpose}_body.sql` — package body (repeatable)

## Application interface

```java
// application/reports/ProjectReportService.java
public interface ProjectReportService {
    List<ProjectSummaryRow> getProjectSummary(UUID tenantId, LocalDate asOf);
}
```

## Infrastructure implementation

```java
// infrastructure/reports/ProjectReportServiceImpl.java
@Service
public class ProjectReportServiceImpl implements ProjectReportService {

    private final SimpleJdbcCall getSummaryCall;

    public ProjectReportServiceImpl(DataSource dataSource) {
        this.getSummaryCall = new SimpleJdbcCall(dataSource)
            .withCatalogName("PKG_PROJECT_REPORTS")
            .withProcedureName("GET_SUMMARY")
            .declareParameters(
                new SqlParameter("p_tenant_id",  Types.VARCHAR),
                new SqlParameter("p_as_of_date", Types.DATE),
                new SqlOutParameter("p_result", OracleTypes.CURSOR,
                    new BeanPropertyRowMapper<>(ProjectSummaryRow.class))
            );
    }

    @Override
    @Transactional(readOnly = true)
    public List<ProjectSummaryRow> getProjectSummary(UUID tenantId, LocalDate asOf) {
        var params = new MapSqlParameterSource()
            .addValue("p_tenant_id",  tenantId.toString())
            .addValue("p_as_of_date", Date.valueOf(asOf));

        try {
            var result = getSummaryCall.execute(params);
            @SuppressWarnings("unchecked")
            var rows = (List<ProjectSummaryRow>) result.get("p_result");
            return rows != null ? rows : List.of();
        } catch (DataIntegrityViolationException e) {
            throw new DuplicateProjectException("Duplicate project detected", e);
        } catch (DataAccessException e) {
            throw new ProjectPersistenceException("Failed to execute GET_SUMMARY", e);
        }
    }
}
```

## RowMapper for REF CURSOR output

```java
// infrastructure/reports/ProjectSummaryRow.java
public record ProjectSummaryRow(UUID projectId, String projectName, String status) {}

// Or use BeanPropertyRowMapper<> if field names match column aliases in the SELECT
```

## ORA error code reference

| ORA code | Meaning | Map to |
|---|---|---|
| ORA-00001 | Unique constraint violated | `DuplicateXxxException` |
| ORA-01400 | NULL inserted into NOT NULL column | `IllegalArgumentException` |
| ORA-02291 | Integrity constraint (FK) violated | `XxxNotFoundException` |
| ORA-04061..04068 | Package state invalidated | Log + retry or `ProjectPersistenceException` |
| ORA-20001..20999 | User-defined application errors | Map each code to a typed exception |

Extract the ORA error code from `DataAccessException.getCause()`:
```java
if (e.getCause() instanceof SQLException sqle) {
    int oraCode = sqle.getErrorCode(); // e.g. 1 for ORA-00001
}
```

## Rules

- `SimpleJdbcCall` constructed once in the constructor — it is thread-safe and expensive to build.
- All parameters bound via `MapSqlParameterSource` — never string concatenation.
- Catch `DataAccessException` at the infrastructure boundary; never let Oracle exceptions cross into the service layer.
- Tenant ID always passed as an explicit IN parameter to every procedure that queries tenant-scoped data.
- Package spec and body are separate `R__` migrations so the body can be updated independently.
