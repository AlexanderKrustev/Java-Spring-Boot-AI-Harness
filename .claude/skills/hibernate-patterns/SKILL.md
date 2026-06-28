# Skill: hibernate-patterns

Add or change Hibernate / Spring Data JPA persistence in the Spring Boot backend — entity
configurations, repository patterns, query optimization, N+1 avoidance, tenancy filters.

**Use when:** adding a table/entity, a query, a repository, or optimizing a slow query.

## Entity configuration

```java
@Entity
@Table(name = "projects",
       indexes = {
           @Index(name = "idx_projects_tenant_id", columnList = "tenant_id"),
           @Index(name = "idx_projects_name", columnList = "tenant_id, name")
       })
@FilterDef(name = "tenantFilter", parameters = @ParamDef(name = "tenantId", type = UUID.class))
@Filter(name = "tenantFilter", condition = "tenant_id = :tenantId")
public class Project {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @Column(name = "tenant_id", nullable = false, updatable = false)
    private UUID tenantId;

    @Column(name = "name", nullable = false, length = 255)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 50)
    private ProjectStatus status;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    @Version
    @Column(name = "version")
    private int version;  // Optimistic locking

    @OneToMany(mappedBy = "project", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @BatchSize(size = 25)
    private List<Document> documents = new ArrayList<>();
}
```

## Repository pattern

```java
// Domain contract (domain/projects/)
public interface ProjectRepository {
    Optional<Project> findByIdAndTenantId(UUID id, UUID tenantId);
    List<Project> findAllByTenantId(UUID tenantId);
    void save(Project project);
    void delete(Project project);
}

// Spring Data JPA (infrastructure/projects/)
public interface ProjectJpaRepository extends JpaRepository<Project, UUID> {
    Optional<Project> findByIdAndTenantId(UUID id, UUID tenantId);

    @Query("SELECT p FROM Project p WHERE p.tenantId = :tenantId ORDER BY p.name")
    List<Project> findAllByTenantId(@Param("tenantId") UUID tenantId);

    // DTO projection to avoid loading full entity graph for list views
    @Query("SELECT new com.acme.app.application.projects.ProjectSummaryDto(p.id, p.name, p.status) " +
           "FROM Project p WHERE p.tenantId = :tenantId")
    List<ProjectSummaryDto> findSummariesByTenantId(@Param("tenantId") UUID tenantId);
}
```

## N+1 prevention

```java
// BAD: loads projects, then N queries for documents
List<Project> projects = projectRepo.findAll();
projects.forEach(p -> p.getDocuments().size()); // N queries!

// GOOD: fetch join
@Query("SELECT DISTINCT p FROM Project p LEFT JOIN FETCH p.documents WHERE p.tenantId = :tenantId")
List<Project> findAllWithDocuments(@Param("tenantId") UUID tenantId);

// GOOD: @BatchSize(size = 25) on the collection (set on the entity, loaded in batches)
// GOOD: Project directly to a DTO (no collection loaded at all)
```

## Optimistic locking

```java
@Version
@Column(name = "version")
private int version;
```

Hibernate throws `OptimisticLockException` (wraps to `ObjectOptimisticLockingFailureException`
in Spring) on a concurrent update. Catch in `@RestControllerAdvice` → 409 Conflict.

## When `ddl-auto=validate` fails

Hibernate validates entity mappings against the actual DB schema on startup. If validation
fails, it means:
1. A new `@Column` was added to an entity but the Flyway migration hasn't been created yet, OR
2. The migration was created but not yet run (run `mvn flyway:migrate`).

Fix: create the migration first, run it, then add the entity field.
