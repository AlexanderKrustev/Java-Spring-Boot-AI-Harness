/**
 * impl-build workflow — drives a single implementation + validate cycle.
 *
 * Steps:
 * 1. Spawn implementer with the plan and task range.
 * 2. Run validator; if FAIL, spawn implementer again with the fix list.
 * 3. Repeat up to MAX_CYCLES.
 * 4. Return final verdict to the caller (run-impl-loop skill).
 */

const MAX_CYCLES = 3;

export async function run({ planPath, taskRange, agents }) {
  let cycle = 0;
  let verdict = null;

  while (cycle < MAX_CYCLES) {
    cycle++;

    // Implement
    const implResult = await agents.spawn('implementer', {
      prompt: `Implement tasks ${taskRange} from plan: ${planPath}`,
    });

    if (!implResult.buildSuccess) {
      return { success: false, reason: `Build failed after implementer cycle ${cycle}`, implResult };
    }

    // Validate
    const validResult = await agents.spawn('validator', {
      prompt: `Validate the implementation of tasks ${taskRange} against plan: ${planPath}`,
    });

    verdict = validResult;

    if (validResult.pass) {
      return { success: true, cycles: cycle, verdict };
    }

    if (cycle >= MAX_CYCLES) {
      return { success: false, reason: `Validator still failing after ${MAX_CYCLES} cycles`, verdict };
    }

    // Feed fixes back to implementer
    taskRange = `fixes from validator cycle ${cycle}`;
  }

  return { success: false, reason: 'Exceeded max cycles', verdict };
}
