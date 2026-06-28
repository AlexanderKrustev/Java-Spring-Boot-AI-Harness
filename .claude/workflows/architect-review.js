/**
 * architect-review workflow — runs architect-backend review, then verifies
 * HIGH/CRITICAL findings via findings-verifier, and returns filtered results.
 */

export async function run({ changedFiles, agents }) {
  // Run full review
  const reviewResult = await agents.spawn('architect-backend', {
    prompt: `Review the following changed files for rule adherence and bugs: ${changedFiles.join(', ')}`,
  });

  const findings = reviewResult.findings ?? [];
  const highOrCritical = findings.filter(f => f.severity === 'CRITICAL' || f.severity === 'HIGH');

  // Verify each HIGH/CRITICAL finding independently
  const verified = [];
  for (const finding of highOrCritical) {
    const verifyResult = await agents.spawn('findings-verifier', {
      prompt: `Verify this finding: ${JSON.stringify(finding)}`,
    });
    if (verifyResult.verdict === 'REAL' || verifyResult.verdict === 'PARTIALLY CORRECT') {
      verified.push({ ...finding, verifierNotes: verifyResult.evidence });
    }
  }

  const mediumAndLow = findings.filter(f => f.severity === 'MEDIUM' || f.severity === 'LOW');

  return {
    verified,         // HIGH/CRITICAL confirmed real — must be triaged with Alex
    unverified: mediumAndLow, // MEDIUM/LOW — shown but not gate-blocked
    allFindings: findings,
  };
}
