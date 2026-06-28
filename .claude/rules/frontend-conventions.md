# Thymeleaf / Frontend Conventions (auto-loads on .html template files)

These rules apply whenever editing Thymeleaf templates or frontend code.
Full detail: `docs/projectStandards/frontend-standards.md`.

## Non-negotiable rules

1. **`th:text` escapes HTML by default** — never use `th:utext` unless the content is explicitly known-safe server-generated HTML, and add a comment explaining why.
2. **Never disable CSRF** for HTML form endpoints. `th:action` with Spring Security injects the token automatically.
3. **Always use `th:field`** for form inputs — binds model, sets `id`/`name`/`value` correctly.
4. **Always use `@{...}`** for all URLs — never hardcode paths.
5. **Re-render the form view** (not a redirect) when `BindingResult.hasErrors()` — validation errors must survive the response.
6. **No inline `<script>` blocks in templates** — put JS in `static/js/`.
7. **All templates inherit the shared layout** via `layout:decorate="~{layout/main}"`.
8. **Feature templates co-locate with their controller**: `templates/projects/` mirrors `api/projects/`.
9. **No secrets, credentials, or full entity objects** serialized into `data-*` attributes or JS variables — expose only what the view needs.

## Controller rules

- `@Controller` returns a view name string.
- `@RestController` returns `ResponseEntity` or `@ResponseBody`.
- Never mix the two on the same class.
- Flash messages via `RedirectAttributes.addFlashAttribute`, consumed in the redirected view.
