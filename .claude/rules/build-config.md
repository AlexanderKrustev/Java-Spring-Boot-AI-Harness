# Build Configuration Rules

## Invariants — never break these

1. **Parent POM pins all versions** via `<dependencyManagement>`. Child POMs never re-pin versions.
2. **`spring.jpa.hibernate.ddl-auto=validate`** in all non-test Spring profiles.
3. **`spring.jpa.open-in-view=false`** always — no Open Session in View.
4. **Flyway enabled and pointed at `classpath:db/migration`** in all profiles including test.
5. **No secrets in `application.yml`** — all credentials via environment variables or a secrets manager.
6. **`application-local.yml` is in `.gitignore`** and never committed.
7. **`mvn clean verify` must pass with zero warnings** before any PR is opened.

## Adding a dependency

1. Add the version to the parent POM `<dependencyManagement>` block.
2. Reference it (version-free) in the child POM `<dependencies>`.
3. Document the reason in the PR — why was the existing ecosystem insufficient?
4. **Never add a dependency without Alex's explicit approval.**

## Quality gate commands

```bash
mvn clean verify          # full build + tests + all quality checks
mvn spotless:apply        # autofix formatting
mvn spotless:check        # CI formatting check
mvn checkstyle:check      # style violations
mvn spotbugs:check        # bug pattern analysis
mvn pmd:check             # code smell analysis
```
