# Skill: write-tests

Write and run tests for the Spring Boot API following the plan's exact test list — unit
(domain/service) and integration (controller → DB), exact pass/fail/skip counts, never
weakening a test to make it pass.

**Use when:** adding or changing tests under `apps/api/src/test/`.

## Unit test template

```java
// src/test/java/com/acme/app/domain/projects/ProjectTest.java
class ProjectTest {

    @Test
    void should_create_with_valid_inputs() {
        var tenantId = UUID.randomUUID();

        var project = Project.create(tenantId, "Test Project");

        assertThat(project.getId()).isNotNull();
        assertThat(project.getTenantId()).isEqualTo(tenantId);
        assertThat(project.getName()).isEqualTo("Test Project");
        assertThat(project.getStatus()).isEqualTo(ProjectStatus.ACTIVE);
    }

    @Test
    void should_throw_when_name_is_blank() {
        assertThatThrownBy(() -> Project.create(UUID.randomUUID(), "  "))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("name must not be blank");
    }

    @Test
    void should_throw_when_tenant_id_is_null() {
        assertThatThrownBy(() -> Project.create(null, "Test"))
            .isInstanceOf(NullPointerException.class);
    }
}
```

## Service unit test template (with Mockito)

```java
// src/test/java/com/acme/app/infrastructure/projects/ProjectServiceImplTest.java
@ExtendWith(MockitoExtension.class)
class ProjectServiceImplTest {

    @Mock
    private ProjectRepository projectRepository;

    @InjectMocks
    private ProjectServiceImpl projectService;

    @Test
    void should_return_dto_when_project_created() {
        var command = new CreateProjectCommand(UUID.randomUUID(), "My Project");

        var dto = projectService.create(command);

        assertThat(dto.name()).isEqualTo("My Project");
        verify(projectRepository).save(any(Project.class));
    }

    @Test
    void should_throw_not_found_when_project_missing() {
        var id = UUID.randomUUID();
        var tenantId = UUID.randomUUID();
        when(projectRepository.findByIdAndTenantId(id, tenantId)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> projectService.findById(id, tenantId))
            .isInstanceOf(ProjectNotFoundException.class);
    }
}
```

## Integration test template (Testcontainers)

```java
// src/test/java/com/acme/app/api/projects/ProjectControllerIT.java
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Testcontainers
@ActiveProfiles("test")
class ProjectControllerIT {

    @Container
    @ServiceConnection
    static OracleContainer oracle = new OracleContainer("gvenzl/oracle-free:23-slim")
        .withDatabaseName("testdb");

    @Autowired
    private TestRestTemplate restTemplate;

    @Autowired
    private ProjectJpaRepository projectRepository;

    @BeforeEach
    void setUp() {
        projectRepository.deleteAll();
    }

    @Test
    void should_return_201_and_location_on_create() {
        var request = new CreateProjectRequest("Test Project", UUID.randomUUID());

        var response = restTemplate.postForEntity("/api/v1/projects", request, ProjectResponse.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CREATED);
        assertThat(response.getHeaders().getLocation()).isNotNull();
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().name()).isEqualTo("Test Project");
    }

    @Test
    void should_return_422_when_name_is_blank() {
        var request = new CreateProjectRequest("", UUID.randomUUID());

        var response = restTemplate.postForEntity("/api/v1/projects", request, ProblemDetail.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.UNPROCESSABLE_ENTITY);
    }

    @Test
    void should_return_404_when_project_not_found() {
        var response = restTemplate.getForEntity(
            "/api/v1/projects/" + UUID.randomUUID(), ProblemDetail.class);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND);
    }
}
```

## Running tests

```bash
# Unit tests only (fast, no Spring context, no DB)
mvn test -pl apps/api

# Integration tests only (Testcontainers — requires Docker)
mvn verify -pl apps/api -Dit.test="*IT"

# All tests
mvn clean verify -pl apps/api
```

## Rules

- Never change an assertion to make a test pass — fix the implementation.
- Never `@Disabled` without a plan-approved justification.
- Never mock `SimpleJdbcCall` in integration tests — use a real Testcontainers DB.
- Test method names: `should_{expected}_{when_condition}`.
