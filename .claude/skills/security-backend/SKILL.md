# Skill: security-backend

Audit the Spring Boot backend for security issues — OWASP Top 10 mapped to Spring Boot /
Hibernate / Spring Data JPA / Thymeleaf, plus tenant isolation and PL/SQL injection.

**Use when:** reviewing backend changes for security, or running a security audit.

## Quick checklist

Run through these for every PR or security audit:

### Injection (A03)
- [ ] All Spring Data JPA queries use derived methods or `@Query` with `@Param` (named params)
- [ ] No JPQL or SQL built via string concatenation (`"SELECT ... WHERE name = '" + name + "'"`)
- [ ] `SimpleJdbcCall` uses `MapSqlParameterSource` — no string-concatenated SQL
- [ ] PL/SQL IN params bound via `:param` — no Oracle `||` string building with user input
- [ ] Thymeleaf uses `th:text` (escapes) — `th:utext` justified and safe

### Broken Access Control (A01)
- [ ] Hibernate tenant filter active on all queries — fail-closed (throw if no tenant context)
- [ ] Service methods accept and enforce `tenantId` parameter
- [ ] `@PreAuthorize` or equivalent on admin/privileged endpoints
- [ ] `tenant_id` column is `updatable = false` on all entities

### Security Misconfiguration (A05)
- [ ] `server.error.include-message=never` and `include-stacktrace=never` in `application.yml`
- [ ] `spring.jpa.hibernate.ddl-auto=validate` (not `create` or `update`) in all non-test profiles
- [ ] Actuator endpoints secured or on a separate port (`management.server.port`)
- [ ] CSRF enabled for HTML form endpoints (Spring Security default)

### Cryptographic Failures (A02)
- [ ] Passwords hashed with `BCryptPasswordEncoder` — never plaintext, MD5, or SHA1
- [ ] No secrets in `application.yml` committed to git — env var injection only
- [ ] Sensitive fields (`password`, `token`, `secret`) not logged

### SSRF (A10)
- [ ] External HTTP calls validate URL against an allowlist — no open redirect / proxy

## Findings format

```
## CRITICAL
- [file:line] Tenant filter disabled in ProjectRepository — all tenant data visible to any authenticated user

## HIGH
- [file:line] JPQL built via string concatenation in ProjectQueryRepository.search() — SQL injection risk

## MEDIUM
- [file:line] Actuator /actuator/env endpoint accessible without authentication

## LOW
- [file:line] BCrypt strength is 4 (test default) but not overridden in production config
```
