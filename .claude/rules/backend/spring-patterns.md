# Spring Patterns Rules

## Dependency injection

1. **Constructor injection only** — no `@Autowired` on fields or setters.
2. All injected dependencies are `private final`.
3. `@Configuration` classes use `@Bean` factory methods — no `@Autowired` in config classes.
4. No `ApplicationContext.getBean(...)` — that's a service locator anti-pattern.

## Transaction management

5. `@Transactional` at the **service method** boundary — this is the unit of work.
6. `@Transactional(readOnly = true)` on every read-only service method without exception.
7. `@Transactional` is never placed on: repositories, controllers, domain entities, or `@Configuration` classes.
8. `@Transactional` propagation is `REQUIRED` (default) unless there's a specific, documented reason to change it.

## Component boundaries

9. `@Service` — business logic / use cases.
10. `@Repository` — data access (Spring Data interfaces or custom query classes).
11. `@Controller` / `@RestController` — HTTP request handling only.
12. `@Component` — generic Spring-managed beans (utilities, adapters that don't fit the above).
13. **No `@Service` annotation on classes in `domain/`** — domain classes are plain Java objects.

## Profiles and configuration

14. `@Profile` used to swap infrastructure implementations (e.g. `@Profile("oracle")` vs `@Profile("postgres")`), never to toggle business logic.
15. `@ConfigurationProperties` for typed config binding — never `@Value` on individual properties in a service.
16. Secrets via environment variable injection into `@ConfigurationProperties` — never hardcoded.

## Async

17. `@Async` methods return `CompletableFuture<T>` or `void` — never a domain type.
18. A dedicated `ThreadPoolTaskExecutor` `@Bean` for async work — never rely on the default Spring async executor in production.
19. Security context does **not** propagate across async boundaries automatically — use `DelegatingSecurityContextExecutor` explicitly.
