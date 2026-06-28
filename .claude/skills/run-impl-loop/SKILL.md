# Skill: run-impl-loop

Drive the full implementation loop for an approved plan: analyze → implement → validate →
test → architect-review → triage → fix → summary.

**Use when:** Alex says to build / run an approved implementation plan from `docs/plans/`.

## Invocation

```
/run-impl-loop docs/plans/<topic>.md
```

## Loop steps

1. **Read the plan** — confirm it has `Status: APPROVED`. If not, stop and tell Alex.
2. **Analyze** — read every file the plan will touch; understand the current state.
3. **Implement** — spawn the `implementer` agent with the plan path and current task list.
   - The implementer works task by task, builds after each, and reports.
4. **Validate** — spawn the `validator` agent to check build + plan conformance + rules.
   - If FAIL: spawn the `implementer` again with the validator's required fixes.
   - Repeat up to 3 fix cycles. After 3 failures, stop and report to Alex.
5. **Test** — spawn the `testing-expert` agent to implement and run the plan's named test list.
   - Report exact pass/fail/skip counts.
6. **Architect review** — spawn the `architect-backend` agent to review all changed files.
   - Spawn `findings-verifier` to filter noise from HIGH/CRITICAL findings.
7. **Triage** — present verified findings to Alex. Categorize: fix now vs log for later.
8. **Fix** — apply Alex-approved fixes. Re-run validate and tests.
9. **Summary** — update the plan's Status banner; write a summary of what was built.

## Plan status banner update

After each phase, update `docs/plans/<topic>.md`:
```
## Status: IN PROGRESS
Build: 3/8 tasks complete | Tests: 5 passing, 0 failing, 0 skipped
```

## Stopping conditions

- Plan not approved → stop.
- Build fails after 3 fix cycles → stop and report.
- Alex says stop → stop.
- A CRITICAL security finding is verified → stop and escalate to Alex before proceeding.

## Never do

- Proceed past a CRITICAL verified security finding without Alex's explicit sign-off.
- Weaken a test to make it pass.
- Mark the plan COMPLETE if any named test is failing or skipped without justification.
