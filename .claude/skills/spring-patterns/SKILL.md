# Skill: spring-patterns

Reference for canonical Spring Boot patterns used in {{ProductName}} — service layer,
configuration, async, security, error handling.

**Use when:** adding any Spring-managed component or wiring a new concern into the application.

## Service layer

```java
// application/{feature}/{Feature}Service.java (interface)
public interface ProjectService {
    ProjectDto create(CreateProjectCommand command);

    @Transactional(readOnly = true)
    ProjectDto findById(UUID id, UUID tenantId);

    List<ProjectSummaryDto> findAllByTenant(UUID tenantId);
}

// infrastructure/{feature}/{Feature}ServiceImpl.java (implementation)
@Service
@Transactional  // default for all methods; override with readOnly = true on queries
public class ProjectServiceImpl implements ProjectService {

    private final ProjectRepository projectRepository;

    public ProjectServiceImpl(ProjectRepository projectRepository) {
        this.projectRepository = Objects.requireNonNull(projectRepository);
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

## Configuration class

```java
@Configuration
public class AsyncConfig {

    @Bean(name = "taskExecutor")
    public ThreadPoolTaskExecutor taskExecutor() {
        var executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(4);
        executor.setMaxPoolSize(10);
        executor.setQueueCapacity(50);
        executor.setThreadNamePrefix("async-");
        executor.setWaitForTasksToCompleteOnShutdown(true);
        executor.setAwaitTerminationSeconds(30);
        executor.initialize();
        return executor;
    }
}
```

## Spring Security (hybrid session + JWT)

```java
@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Bean
    @Order(1)
    public SecurityFilterChain apiSecurityChain(HttpSecurity http) throws Exception {
        http
            .securityMatcher("/api/**")
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/api/v1/public/**").permitAll()
                .anyRequest().authenticated())
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .oauth2ResourceServer(oauth2 -> oauth2.jwt(Customizer.withDefaults()))
            .csrf(csrf -> csrf.disable());  // stateless JWT — no CSRF needed
        return http.build();
    }

    @Bean
    @Order(2)
    public SecurityFilterChain webSecurityChain(HttpSecurity http) throws Exception {
        http
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/login", "/css/**", "/js/**").permitAll()
                .anyRequest().authenticated())
            .formLogin(form -> form.loginPage("/login").defaultSuccessUrl("/projects"))
            .logout(Customizer.withDefaults());
        // CSRF enabled by default for HTML form endpoints
        return http.build();
    }
}
```

## Typed configuration properties

```java
// config/DatabaseProperties.java
@ConfigurationProperties(prefix = "app.database")
public record DatabaseProperties(
    @NotBlank String url,
    int maxPoolSize,
    Duration connectionTimeout
) {}

// In Application.java or a @Configuration class:
// @EnableConfigurationProperties(DatabaseProperties.class)
```

## Application exception pattern

```java
// application/{feature}/{Feature}NotFoundException.java
public class ProjectNotFoundException extends RuntimeException {

    private final UUID projectId;

    public ProjectNotFoundException(UUID projectId) {
        super("Project not found: " + projectId);
        this.projectId = projectId;
    }

    public UUID getProjectId() {
        return projectId;
    }
}
```

Mapped in `GlobalExceptionHandler`:
```java
@ExceptionHandler(ProjectNotFoundException.class)
public ProblemDetail handleNotFound(ProjectNotFoundException ex) {
    var detail = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
    detail.setProperty("projectId", ex.getProjectId());
    return detail;
}
```
