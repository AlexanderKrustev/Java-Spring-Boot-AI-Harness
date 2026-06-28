# Tenancy Rules (multi-tenant, fail-closed)

## Invariants

1. **Every JPA entity has a `tenant_id` column** — `NOT NULL`, non-updatable, indexed.
2. All service methods that return data accept and enforce `tenantId` — never return data without a tenant scope.
3. **Hibernate filters fail closed** — if no tenant context is set, the filter must throw (`IllegalStateException`), never return all rows.
4. `IgnoreQueryFilters()` / disabling the Hibernate tenant filter is a **privileged, audited** operation — never done in normal application flow.
5. **Tenant isolation on writes** — the domain entity's `create(...)` factory requires `tenantId` and sets `@Column(updatable = false)`. A service method never overwrites `tenantId` after creation.
6. Cross-tenant data access is **prohibited** — no query may return rows belonging to multiple tenants unless the caller is explicitly a system/admin context (declared, not assumed).

## Hibernate filter setup

```java
// On every multi-tenant entity:
@FilterDef(name = "tenantFilter", parameters = @ParamDef(name = "tenantId", type = UUID.class))
@Filter(name = "tenantFilter", condition = "tenant_id = :tenantId")
public class Project { ... }
```

Activated in a Spring AOP aspect that wraps every `@Transactional` service method — never
activated ad-hoc in a repository or controller.

## PL/SQL tenancy

Every stored procedure that queries tenant-scoped data must accept and apply `p_tenant_id`
as an IN parameter. No procedure queries without a tenant filter. This is verified in
integration tests.
