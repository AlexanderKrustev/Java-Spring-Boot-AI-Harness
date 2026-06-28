# Skill: add-entity

Add a JPA domain entity to the Spring Boot API — rich mutable class with `protected`
no-arg ctor + `public static create(...)` factory, `tenant_id`, private setters, invariants
that throw, `@Enumerated(EnumType.STRING)` for enums.

**Use when:** modeling new domain state as a JPA entity and its corresponding Flyway migration.

## Inputs required

1. Entity name (e.g. `Document`)
2. Feature package (e.g. `documents`)
3. Fields: name, Java type, nullable?, Oracle column type
4. Any enums needed
5. Relationships to existing entities

## Output produced

1. `domain/{feature}/{Entity}.java` — the entity class
2. `domain/{feature}/{Entity}Status.java` — enum (if applicable)
3. `domain/{feature}/{Entity}Repository.java` — domain repository interface
4. `db/migration/V{n}__{description}.sql` — Flyway migration creating the table
5. `infrastructure/{feature}/{Entity}JpaRepository.java` — Spring Data JPA interface
6. `infrastructure/{feature}/{Entity}RepositoryAdapter.java` — domain contract adapter

## Canonical entity template

```java
@Entity
@Table(name = "{table_name}")
@FilterDef(name = "tenantFilter", parameters = @ParamDef(name = "tenantId", type = UUID.class))
@Filter(name = "tenantFilter", condition = "tenant_id = :tenantId")
public class {Entity} {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @Column(name = "tenant_id", nullable = false, updatable = false)
    private UUID tenantId;

    // ... other fields

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    protected {Entity}() { }  // JPA only

    public static {Entity} create(UUID tenantId, /* required fields */) {
        Objects.requireNonNull(tenantId, "tenantId must not be null");
        // validate required fields...
        var entity = new {Entity}();
        entity.id        = UUID.randomUUID();
        entity.tenantId  = tenantId;
        entity.createdAt = OffsetDateTime.now(ZoneOffset.UTC);
        entity.updatedAt = OffsetDateTime.now(ZoneOffset.UTC);
        // set fields...
        return entity;
    }

    // Behaviour methods — no public setters
    public void rename(String newName) {
        if (newName == null || newName.isBlank()) throw new IllegalArgumentException("name must not be blank");
        this.name = newName.trim();
        this.updatedAt = OffsetDateTime.now(ZoneOffset.UTC);
    }

    // Getters only
    public UUID getId()       { return id; }
    public UUID getTenantId() { return tenantId; }
}
```

## Canonical Flyway migration template

```sql
-- V{n}__{description}.sql
CREATE TABLE {table_name} (
    id         RAW(16)                  DEFAULT SYS_GUID() NOT NULL,
    tenant_id  RAW(16)                                     NOT NULL,
    -- columns...
    created_at TIMESTAMP WITH TIME ZONE                    NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE                    NOT NULL,
    CONSTRAINT pk_{table_name} PRIMARY KEY (id)
);

CREATE INDEX idx_{table_name}_tenant_id ON {table_name} (tenant_id);
```

## Verification gate

After implementing:
1. `mvn clean verify` — 0 errors, 0 warnings
2. Flyway migration runs clean against the test DB (Testcontainers)
3. `EntityManager.persist(Entity.create(...))` works in an `@SpringBootTest`
