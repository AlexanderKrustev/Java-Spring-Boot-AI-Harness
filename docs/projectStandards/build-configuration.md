# {{ProductName}} — Build Configuration

> How the Maven build is structured, what each config file does, and why things are placed
> where they are.

**Build tool:** Maven 3.9+ with multi-module layout. Java 21 LTS.

---

## 1. Module layout

```
{{ProjectName}}/
├─ pom.xml                  Parent POM — dependency management, plugin management, profiles
└─ apps/
   └─ api/
      ├─ pom.xml             Application POM — declares parent, module-specific dependencies
      ├─ checkstyle.xml       Checkstyle rules (Google baseline)
      ├─ spotbugs-exclude.xml SpotBugs justified false-positive suppressions
      └─ src/
```

The parent POM uses `<packaging>pom</packaging>` and declares `<modules>`. It pins all
dependency versions in `<dependencyManagement>` and all plugin versions in
`<pluginManagement>`. The `apps/api/pom.xml` imports the parent and never re-pins versions.

---

## 2. Parent POM responsibilities

```xml
<!-- pom.xml (parent) -->
<groupId>com.{{company}}</groupId>
<artifactId>{{project-name}}-parent</artifactId>
<version>0.1.0-SNAPSHOT</version>
<packaging>pom</packaging>

<properties>
    <java.version>21</java.version>
    <spring-boot.version>3.3.x</spring-boot.version>
    <!-- All versions pinned here, referenced by child POMs -->
</properties>

<dependencyManagement>
    <dependencies>
        <!-- Spring Boot BOM imports all Spring versions -->
        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-dependencies</artifactId>
            <version>${spring-boot.version}</version>
            <type>pom</type>
            <scope>import</scope>
        </dependency>
    </dependencies>
</dependencyManagement>
```

**Child POMs never re-declare versions** — they reference the parent's `dependencyManagement`
only. A version in a child POM means something was added without being governed.

---

## 3. Enforced quality gates (all fail the build)

| Tool | Purpose | Config file |
|---|---|---|
| `maven-compiler-plugin` | Java 21, `--enable-preview` if needed, `-Xlint:all -Werror` | Parent POM `<pluginManagement>` |
| `maven-checkstyle-plugin` | Style + naming rules | `apps/api/checkstyle.xml` |
| `spotbugs-maven-plugin` | Bug patterns | `apps/api/spotbugs-exclude.xml` for justified suppressions |
| `spotless-maven-plugin` | Google Java Format | Parent POM — `spotless:check` fails CI |
| `pmd-maven-plugin` | Code smells (field injection, empty catch, etc.) | Parent POM ruleset |

All four run on `mvn verify`. `spotless:apply` fixes formatting; `checkstyle`, `spotbugs`,
and `pmd` violations require code fixes (not suppression).

---

## 4. Key Spring Boot properties

`application.yml` structure (never `application.properties`):

```yaml
spring:
  datasource:
    url: ${DATASOURCE_URL}           # injected from env / secrets manager
    username: ${DATASOURCE_USERNAME}
    password: ${DATASOURCE_PASSWORD}
    driver-class-name: oracle.jdbc.OracleDriver  # or org.postgresql.Driver

  jpa:
    hibernate:
      ddl-auto: validate             # NEVER create/update in non-test
    open-in-view: false              # always false
    properties:
      hibernate:
        dialect: org.hibernate.dialect.OracleDialect
        default_batch_fetch_size: 25

  flyway:
    enabled: true
    locations: classpath:db/migration
    baseline-on-migrate: false       # true only for an existing DB baseline

server:
  port: 8080
  error:
    include-message: never           # never leak stack traces to the client
    include-stacktrace: never
```

`application-local.yml` is in `.gitignore` — never commit secrets or local overrides.

---

## 5. Test build configuration

`src/test/resources/application-test.yml` (loaded when `@ActiveProfiles("test")`):

```yaml
spring:
  datasource:
    # Testcontainers manages this — TC sets spring.datasource.url automatically
    # when using @ServiceConnection
  jpa:
    hibernate:
      ddl-auto: validate   # still validate — Flyway runs first in Testcontainers
  flyway:
    enabled: true
```

Testcontainers `@ServiceConnection` (Spring Boot 3.1+) auto-wires the container's JDBC URL.
No manual property overrides needed for the datasource in tests.

---

## 6. CI build order

```bash
mvn --batch-mode clean verify       # compile + test + quality gates
mvn spotless:check                  # formatting (also runs in verify but explicit for CI log)
```

`--batch-mode` disables interactive prompts and colors ANSI for clean CI logs. `verify`
runs the full lifecycle including integration tests (`*IT.java` via `maven-failsafe-plugin`).
