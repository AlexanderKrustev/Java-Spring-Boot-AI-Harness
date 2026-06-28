# Skill: thymeleaf-templates

Create or update a Thymeleaf server-side template — layout inheritance, form binding,
validation display, fragment reuse, security expressions.

**Use when:** adding or changing a Thymeleaf HTML template under
`apps/api/src/main/resources/templates/`.

## Template with layout inheritance

```html
<!DOCTYPE html>
<html xmlns:th="http://www.thymeleaf.org"
      xmlns:layout="http://www.ultraq.net.nz/thymeleaf/layout"
      xmlns:sec="http://www.thymeleaf.org/extras/spring-security"
      layout:decorate="~{layout/main}">
<head>
    <title>Projects</title>
</head>
<body>
<section layout:fragment="content">

    <div class="container">
        <h1>Projects</h1>

        <!-- Flash messages from RedirectAttributes -->
        <div th:if="${success}" class="alert alert-success" th:text="${success}"></div>

        <!-- List -->
        <table class="table">
            <thead><tr><th>Name</th><th>Status</th><th></th></tr></thead>
            <tbody>
                <tr th:if="${#lists.isEmpty(projects)}">
                    <td colspan="3">No projects found.</td>
                </tr>
                <tr th:each="project : ${projects}">
                    <td th:text="${project.name}"></td>
                    <td th:text="${project.status}"></td>
                    <td>
                        <a th:href="@{/projects/{id}(id=${project.id})}" class="btn btn-sm">View</a>
                    </td>
                </tr>
            </tbody>
        </table>

        <!-- Only show to admins -->
        <a sec:authorize="hasRole('ADMIN')"
           th:href="@{/projects/new}"
           class="btn btn-primary">New Project</a>
    </div>

</section>
</body>
</html>
```

## Form with validation display

```html
<form th:action="@{/projects}" th:object="${form}" method="post">

    <div class="mb-3">
        <label for="name" class="form-label">Project Name</label>
        <input type="text"
               id="name"
               th:field="*{name}"
               class="form-control"
               th:classappend="${#fields.hasErrors('name')} ? ' is-invalid' : ''">
        <div class="invalid-feedback"
             th:if="${#fields.hasErrors('name')}"
             th:errors="*{name}"></div>
    </div>

    <button type="submit" class="btn btn-primary">Create</button>
</form>
```

## Reusable fragment

```html
<!-- layout/fragments/pagination.html -->
<div th:fragment="pagination(page, baseUrl)" class="pagination">
    <a th:if="${page.hasPrevious()}"
       th:href="@{${baseUrl}(page=${page.number - 1})}">&laquo; Previous</a>
    <span th:text="${page.number + 1} + ' of ' + ${page.totalPages}"></span>
    <a th:if="${page.hasNext()}"
       th:href="@{${baseUrl}(page=${page.number + 1})}">Next &raquo;</a>
</div>

<!-- In a feature template -->
<div th:replace="~{layout/fragments/pagination :: pagination(${projectPage}, '/projects')}"></div>
```

## Rules checklist

- [ ] `layout:decorate="~{layout/main}"` present
- [ ] All URLs via `th:href="@{...}"` / `th:src="@{...}"`
- [ ] All form fields via `th:field="*{...}"`
- [ ] `th:text` used (not `th:utext`) unless content is known-safe
- [ ] Validation errors displayed with `th:errors`
- [ ] No inline `<script>` blocks
- [ ] No secrets or full entity objects in `data-*` attributes
