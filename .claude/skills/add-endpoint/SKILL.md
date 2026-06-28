# Skill: add-endpoint

Add a Spring MVC REST endpoint or Thymeleaf controller endpoint — feature package, request/response
records, Bean Validation, service call, `ProblemDetail` error handling.

**Use when:** adding or changing an HTTP endpoint under `apps/api/.../api/`.

## REST endpoint pattern

```java
// api/{feature}/CreateProjectRequest.java
public record CreateProjectRequest(
    @NotBlank(message = "name must not be blank")
    @Size(max = 255)
    String name,

    @NotNull
    UUID tenantId
) {}

// api/{feature}/ProjectResponse.java
public record ProjectResponse(UUID id, String name, String status) {
    public static ProjectResponse from(ProjectDto dto) {
        return new ProjectResponse(dto.id(), dto.name(), dto.status().name());
    }
}

// api/{feature}/ProjectController.java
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
            @AuthenticationPrincipal TenantUser user) {
        var dto = projectService.create(new CreateProjectCommand(user.tenantId(), request.name()));
        return ResponseEntity.status(HttpStatus.CREATED).body(ProjectResponse.from(dto));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ProjectResponse> getById(
            @PathVariable UUID id,
            @AuthenticationPrincipal TenantUser user) {
        var dto = projectService.findById(id, user.tenantId());
        return ResponseEntity.ok(ProjectResponse.from(dto));
    }
}
```

## Thymeleaf controller pattern

```java
@Controller
@RequestMapping("/projects")
public class ProjectViewController {

    private final ProjectService projectService;

    public ProjectViewController(ProjectService projectService) {
        this.projectService = projectService;
    }

    @GetMapping
    public String list(@AuthenticationPrincipal TenantUser user, Model model) {
        model.addAttribute("projects", projectService.findAllByTenant(user.tenantId()));
        return "projects/list";
    }

    @PostMapping
    public String create(@Valid @ModelAttribute("form") CreateProjectForm form,
                         BindingResult errors,
                         @AuthenticationPrincipal TenantUser user,
                         RedirectAttributes flash) {
        if (errors.hasErrors()) {
            return "projects/create";
        }
        projectService.create(new CreateProjectCommand(user.tenantId(), form.name()));
        flash.addFlashAttribute("success", "Project created.");
        return "redirect:/projects";
    }
}
```

## Global exception handler (add once, not per endpoint)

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
        detail.setTitle("Validation failed");
        var errors = new HashMap<String, String>();
        ex.getBindingResult().getFieldErrors().forEach(e ->
            errors.put(e.getField(), e.getDefaultMessage()));
        detail.setProperty("errors", errors);
        return detail;
    }
}
```

## Verification gate

1. `mvn clean verify` — 0 errors, 0 warnings
2. Integration test covers: happy path (201/200), validation failure (422), not-found (404)
3. All responses are `ProblemDetail` for failures — no bare status codes
