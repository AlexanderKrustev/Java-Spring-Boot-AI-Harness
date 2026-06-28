# API Design Rules (Spring MVC / REST)

## Controllers

- **Thin controllers only.** Validate → call service → map result. No business logic.
- Constructor injection; `private final` service field; no `@Autowired`.
- Request body: `@Valid @RequestBody CreateXRequest request` — always validate at entry.
- Return `ResponseEntity<T>` for REST endpoints with explicit HTTP status codes.
- Never return `null` from a controller method — use `ResponseEntity.notFound().build()`.

## Error handling

- **Every failure returns RFC 7807 `ProblemDetail`** — use Spring 6's `ProblemDetail.forStatusAndDetail(...)`.
- `@RestControllerAdvice` on `GlobalExceptionHandler` handles all exception types.
- Each typed application exception maps to exactly one `ProblemDetail` response.
- **Never expose stack traces, internal class names, or SQL** in the response body.
  `server.error.include-message=never` and `server.error.include-stacktrace=never` in `application.yml`.
- Validation errors (`MethodArgumentNotValidException`) → 422 with field-level error map.

## Request / Response records

- Request records carry Bean Validation annotations: `@NotBlank`, `@NotNull`, `@Size`, `@Pattern`.
- Response records are projection-safe: never expose the entity directly; always map to a DTO.
- Records are in `api/{feature}/` alongside their controller.

## REST conventions

- `GET` is always `@Transactional(readOnly = true)` at the service level.
- `POST` creates → 201 Created + Location header.
- `PUT` / `PATCH` updates → 200 OK.
- `DELETE` → 204 No Content.
- Version via URL prefix: `/api/v1/...`. Never break an existing versioned contract.
- Tenant scoping: all list/get endpoints filter by the authenticated tenant — never return cross-tenant data.
