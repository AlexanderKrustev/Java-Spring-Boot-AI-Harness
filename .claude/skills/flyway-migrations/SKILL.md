# Skill: flyway-migrations

Author, review, and manage Flyway migrations for the {{ProductName}} database.

**Use when:** adding a table, altering a column, creating an index, or adding a PL/SQL
package body/view via a repeatable migration.

## Rules (non-negotiable)

1. `V__*.sql` files are **immutable once committed** — never edit them.
2. `R__*.sql` files are repeatable — re-run when the file changes. Use for PL/SQL, views, functions.
3. Always name constraints and indexes.
4. All identifiers in `snake_case`.
5. Every new `NOT NULL` column on an existing table needs a `DEFAULT` value.
6. Run `mvn flyway:validate` to confirm checksums before pushing.

## Versioned migration (new table)

```sql
-- V{n}__create_{table_name}.sql
-- {Describe the intent in one line}

CREATE TABLE {table_name} (
    id         RAW(16)                  NOT NULL,
    tenant_id  RAW(16)                  NOT NULL,
    name       VARCHAR2(255)            NOT NULL,
    status     VARCHAR2(50)             NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT pk_{table_name}          PRIMARY KEY (id),
    CONSTRAINT ck_{table_name}_status   CHECK (status IN ('ACTIVE', 'ARCHIVED'))
);

CREATE INDEX idx_{table_name}_tenant_id  ON {table_name} (tenant_id);
CREATE INDEX idx_{table_name}_created_at ON {table_name} (created_at);
```

## Versioned migration (add column to existing table)

```sql
-- V{n}__add_{column}_to_{table}.sql
ALTER TABLE {table_name} ADD {column_name} VARCHAR2(255) DEFAULT 'default_value' NOT NULL;

-- Add constraint if needed
ALTER TABLE {table_name} ADD CONSTRAINT ck_{table}_{col} CHECK ({column_name} IN (...));
```

## Repeatable migration (PL/SQL package spec)

```sql
-- R__pkg_{domain}_{purpose}_spec.sql
CREATE OR REPLACE PACKAGE PKG_{DOMAIN}_{PURPOSE} AS
    -- Public API declarations
    PROCEDURE {PROC_NAME}(
        p_tenant_id IN VARCHAR2,
        p_result    OUT SYS_REFCURSOR
    );
END PKG_{DOMAIN}_{PURPOSE};
/
```

## Repeatable migration (PL/SQL package body)

```sql
-- R__pkg_{domain}_{purpose}_body.sql
CREATE OR REPLACE PACKAGE BODY PKG_{DOMAIN}_{PURPOSE} AS

    PROCEDURE {PROC_NAME}(
        p_tenant_id IN  VARCHAR2,
        p_result    OUT SYS_REFCURSOR
    ) IS
    BEGIN
        OPEN p_result FOR
            SELECT col1, col2
            FROM   {table_name}
            WHERE  tenant_id = HEXTORAW(REPLACE(p_tenant_id, '-', ''));
    EXCEPTION
        WHEN OTHERS THEN RAISE;
    END {PROC_NAME};

END PKG_{DOMAIN}_{PURPOSE};
/
```

## Testing migrations

Migrations are tested by running them against a Testcontainers Oracle instance in
integration tests. Flyway runs automatically via Spring Boot auto-configuration when
`spring.flyway.enabled=true`.

To run manually:
```bash
mvn flyway:migrate -Dflyway.url=jdbc:oracle:thin:@localhost:1521/FREEPDB1 \
                   -Dflyway.user=app -Dflyway.password=secret
```
