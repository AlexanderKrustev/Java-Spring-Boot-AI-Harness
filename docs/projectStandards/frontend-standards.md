# {{ProductName}} — Frontend (Thymeleaf / HTML / CSS) Standards

> The single source of truth for how we write the server-side frontend. Thymeleaf renders
> all HTML on the server; JavaScript is a progressive enhancement layer, not a framework.
> Spring Security owns CSRF. Spring MVC owns routing.

**Baseline:** Thymeleaf 3.x · Spring Boot 3.x MVC · Bootstrap 5 (or TailwindCSS — OPEN DECISION) ·
Vanilla JS / Alpine.js for interactivity · Webjars for client-side dependencies.

> **Status: not yet applied.** `apps/api/src/main/resources/templates/` is not scaffolded.
> This document specifies the target conventions so that when scaffolding happens these are
> merged in, not rediscovered.

---

## 1. Where templates live

```
src/main/resources/
├─ templates/
│  ├─ layout/
│  │  ├─ main.html           Thymeleaf Layout Dialect base layout (navbar, footer, head)
│  │  └─ fragments/
│  │     ├─ navbar.html      th:fragment="navbar"
│  │     └─ alerts.html      th:fragment="alerts" (flash messages)
│  ├─ projects/
│  │  ├─ list.html           GET /projects
│  │  ├─ detail.html         GET /projects/{id}
│  │  └─ create.html         GET /projects/new + POST /projects
│  ├─ documents/
│  │  └─ ...
│  └─ error/
│     ├─ 404.html
│     └─ 500.html
└─ static/
   ├─ css/
   │  └─ app.css
   └─ js/
      └─ app.js
```

Templates are **co-located with their feature** — `templates/projects/` mirrors
`api/projects/`. The layout shell is shared; feature templates inherit it.

---

## 2. Controller conventions

```java
@Controller
@RequestMapping("/projects")
public class ProjectController {

    private final ProjectService projectService;

    public ProjectController(ProjectService projectService) {
        this.projectService = projectService;
    }

    @GetMapping
    public String list(@AuthenticationPrincipal TenantUser user, Model model) {
        model.addAttribute("projects", projectService.findAllByTenant(user.tenantId()));
        return "projects/list";   // resolves to templates/projects/list.html
    }

    @GetMapping("/new")
    public String createForm(Model model) {
        model.addAttribute("form", new CreateProjectForm());
        return "projects/create";
    }

    @PostMapping
    public String create(@Valid @ModelAttribute("form") CreateProjectForm form,
                         BindingResult errors,
                         @AuthenticationPrincipal TenantUser user,
                         RedirectAttributes flash) {
        if (errors.hasErrors()) {
            return "projects/create";   // re-render with validation errors
        }
        projectService.create(new CreateProjectCommand(user.tenantId(), form.name()));
        flash.addFlashAttribute("success", "Project created successfully.");
        return "redirect:/projects";
    }
}
```

**Rules:**
- `@Controller` for HTML views (returns template name or redirect).
- `@RestController` for JSON APIs (returns `ResponseEntity` or `@ResponseBody`).
- **Never mix `@Controller` and `@ResponseBody` on the same class** — split into two controllers.
- `RedirectAttributes` + `addFlashAttribute` for POST/redirect/GET flash messages.
- Always return to the form view (not a redirect) when `BindingResult.hasErrors()` — preserves
  validation error state in the model.

---

## 3. Thymeleaf template conventions

### 3.1 Layout (Thymeleaf Layout Dialect)

```html
<!-- templates/layout/main.html -->
<!DOCTYPE html>
<html xmlns:th="http://www.thymeleaf.org"
      xmlns:layout="http://www.ultraq.net.nz/thymeleaf/layout">
<head>
    <meta charset="UTF-8">
    <title layout:title-pattern="$CONTENT_TITLE - {{ProductName}}">{{ProductName}}</title>
    <link rel="stylesheet" th:href="@{/css/app.css}">
</head>
<body>
    <nav th:replace="~{layout/fragments/navbar :: navbar}"></nav>
    <main>
        <div th:replace="~{layout/fragments/alerts :: alerts}"></div>
        <section layout:fragment="content">
            <!-- Feature content injected here -->
        </section>
    </main>
</body>
</html>
```

```html
<!-- templates/projects/list.html -->
<!DOCTYPE html>
<html xmlns:th="http://www.thymeleaf.org"
      xmlns:layout="http://www.ultraq.net.nz/thymeleaf/layout"
      layout:decorate="~{layout/main}">
<head>
    <title>Projects</title>
</head>
<body>
<section layout:fragment="content">
    <h1>Projects</h1>
    <table>
        <tr th:each="project : ${projects}">
            <td th:text="${project.name}"></td>
            <td>
                <a th:href="@{/projects/{id}(id=${project.id})}">View</a>
            </td>
        </tr>
    </table>
</section>
</body>
</html>
```

### 3.2 Forms and validation

```html
<form th:action="@{/projects}" th:object="${form}" method="post">
    <!-- CSRF token injected automatically by Spring Security + Thymeleaf integration -->

    <div>
        <label for="name">Project Name</label>
        <input type="text" id="name" th:field="*{name}"
               th:classappend="${#fields.hasErrors('name')} ? 'is-invalid'">
        <span th:if="${#fields.hasErrors('name')}"
              th:errors="*{name}"
              class="invalid-feedback"></span>
    </div>

    <button type="submit">Create</button>
</form>
```

- **Always use `th:field`** for form fields — binds the model attribute, handles
  `id`, `name`, and `value` attributes correctly, and respects re-population on error.
- **Never disable CSRF** for HTML form endpoints. Spring Security + Thymeleaf inject the
  token via `th:action` automatically.
- **Never put raw Java objects in `th:text` that could contain user input** — Thymeleaf
  escapes by default; `th:utext` is banned unless the content is known-safe HTML.

### 3.3 URL building

Always use `@{...}` for URLs — never hardcode paths:
```html
<a th:href="@{/projects/{id}(id=${project.id})}">View</a>
<img th:src="@{/images/logo.png}">
```

### 3.4 Security expressions in templates

```html
<div sec:authorize="hasRole('ADMIN')">
    <a th:href="@{/admin}">Admin Panel</a>
</div>

<span sec:authentication="name">Username</span>
```

Requires `thymeleaf-extras-springsecurity6` dependency.

---

## 4. JavaScript conventions

JavaScript is a **progressive enhancement layer** — the app must work without JS (for
accessibility and resilience). JS enhances the UX; it does not own navigation or state.

- Vanilla JS preferred; Alpine.js for interactive components (needs approval as a dependency).
- **No full SPA frameworks** (React, Vue, Angular) — the frontend is Thymeleaf-first.
- JS goes in `static/js/`; co-located page scripts are acceptable but named by feature
  (`projects.js`).
- No inline scripts (`<script>` blocks in templates) — they violate CSP and are hard to cache.
- `defer` all `<script>` tags (never `async` unless the order is truly irrelevant).

---

## 5. Security & data handling (review-enforced)

- **No secrets in templates.** Thymeleaf templates are server-rendered but can expose data
  in `data-*` attributes or JSON blobs — never serialize sensitive fields this way.
- **Escape all user-supplied content** — Thymeleaf's `th:text` escapes HTML by default.
  `th:utext` must be justified with a comment explaining why the content is safe.
- **EU data residency applies to template rendering too** — don't log rendered HTML that
  contains personal data; don't route Thymeleaf requests through non-EU edge nodes.

---

## 6. Changing a standard

This file *is* the standard — edit it, don't work around it. An inline `th:` suppression
or a JS-specific deviation needs a comment explaining why.
