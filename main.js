const assert = require('assert');

const RATED_CAPACITY = 120;
const SOH_MULTIPLIER = 100 / RATED_CAPACITY;

const HEALTH_THRESHOLDS = [
  { min: 83, key: 'healthy' },
  { min: 63, key: 'exchange' },
  { min: 0,  key: 'failed'  },
];

function classifyBattery(capacity) {
  const soh = capacity * SOH_MULTIPLIER;
  return HEALTH_THRESHOLDS.find(threshold => soh >= threshold.min).key;
}

function countBatteriesByHealth(presentCapacities) {
  const counts = { healthy: 0, exchange: 0, failed: 0 };
  for (const capacity of presentCapacities) {
    counts[classifyBattery(capacity)]++;
  }
  return counts;
}

// ─── Test Helper ──────────────────────────────────────────────────────────────
// Reusable function that runs one test case and prints PASS or FAIL clearly.
// 'label'      : description of what this test is checking
// 'capacities' : array of battery capacities to test
// 'expected'   : object with expected { healthy, exchange, failed } counts

function assertCounts(label, capacities, expected) {
  const result = countBatteriesByHealth(capacities);
  assert.strictEqual(result.healthy,  expected.healthy,
    `[${label}] healthy: expected ${expected.healthy}, got ${result.healthy}`);
  assert.strictEqual(result.exchange, expected.exchange,
    `[${label}] exchange: expected ${expected.exchange}, got ${result.exchange}`);
  assert.strictEqual(result.failed,   expected.failed,
    `[${label}] failed: expected ${expected.failed}, got ${result.failed}`);
  console.log(`  PASS: ${label}`);
}

// ─── 1. Original Baseline Test ────────────────────────────────────────────────
// Keeps your existing test intact — confirms the general logic still works.

function testBaselineCase() {
  console.log('\n[1] Baseline Test');
  assertCounts(
    'Typical mix of batteries',
    [113, 116, 80, 95, 92, 70],
    { healthy: 2, exchange: 3, failed: 1 }
  );
}

// ─── 2. Exact Threshold Boundaries ───────────────────────────────────────────
// Tests batteries whose SoH lands EXACTLY on the threshold values (83 and 63).
//
// Your rule:  soh >= 83  → healthy
//             soh >= 63  → exchange
//             soh >= 0   → failed
//
// Capacity for SoH 83%  → (83 / 100) * 120 = 99.6
// Capacity for SoH 63%  → (63 / 100) * 120 = 75.6
// Capacity for SoH 0%   → 0

function testExactThresholds() {
  console.log('\n[2] Exact Threshold Boundaries');

  // Exactly 83% SoH → healthy (because rule is soh >= 83)
  assertCounts(
    'SoH exactly 83% → healthy',
    [99.6],
    { healthy: 1, exchange: 0, failed: 0 }
  );

  // Exactly 63% SoH → exchange (because rule is soh >= 63)
  assertCounts(
    'SoH exactly 63% → exchange',
    [75.6],
    { healthy: 0, exchange: 1, failed: 0 }
  );

  // Exactly 0% SoH → failed (matches the last threshold min: 0)
  assertCounts(
    'SoH exactly 0% → failed',
    [0],
    { healthy: 0, exchange: 0, failed: 1 }
  );
}

// ─── 3. Just Above and Below Each Threshold ───────────────────────────────────
// Tests values one small step either side of each cutoff.
// This catches off-by-one errors in the threshold logic.
//
// Just above 83% → capacity 99.72  (SoH ≈ 83.1%) → healthy
// Just below 83% → capacity 99.48  (SoH ≈ 82.9%) → exchange
// Just above 63% → capacity 75.72  (SoH ≈ 63.1%) → exchange
// Just below 63% → capacity 75.48  (SoH ≈ 62.9%) → failed

function testJustAroundThresholds() {
  console.log('\n[3] Just Above and Below Each Threshold');

  assertCounts(
    'SoH just above 83% (≈83.1%) → healthy',
    [99.72],
    { healthy: 1, exchange: 0, failed: 0 }
  );

  assertCounts(
    'SoH just below 83% (≈82.9%) → exchange',
    [99.48],
    { healthy: 0, exchange: 1, failed: 0 }
  );

  assertCounts(
    'SoH just above 63% (≈63.1%) → exchange',
    [75.72],
    { healthy: 0, exchange: 1, failed: 0 }
  );

  assertCounts(
    'SoH just below 63% (≈62.9%) → failed',
    [75.48],
    { healthy: 0, exchange: 0, failed: 1 }
  );
}

// ─── 4. Extreme Capacity Values ───────────────────────────────────────────────
// Tests the absolute edges of realistic input data.

function testExtremeValues() {
  console.log('\n[4] Extreme Capacity Values');

  // Full capacity = 120 → SoH 100% → healthy
  assertCounts(
    'Full capacity (120) → healthy',
    [120],
    { healthy: 1, exchange: 0, failed: 0 }
  );

  // Over-rated capacity (sensor anomaly) → still healthy
  assertCounts(
    'Over-rated capacity (130) → healthy',
    [130],
    { healthy: 1, exchange: 0, failed: 0 }
  );

  // Zero capacity → SoH 0% → failed
  assertCounts(
    'Zero capacity (0) → failed',
    [0],
    { healthy: 0, exchange: 0, failed: 1 }
  );
}

// ─── 5. Edge Case Inputs ──────────────────────────────────────────────────────
// Tests unusual but valid array inputs — empty, single, or all-same category.

function testEdgeCaseInputs() {
  console.log('\n[5] Edge Case Inputs');

  // Empty array → all counts should be zero, not crash
  assertCounts(
    'Empty array → all zeros',
    [],
    { healthy: 0, exchange: 0, failed: 0 }
  );

  // Single battery of each type
  assertCounts(
    'Single healthy battery [110]',
    [110],
    { healthy: 1, exchange: 0, failed: 0 }
  );

  assertCounts(
    'Single exchange battery [85]',
    [85],
    { healthy: 0, exchange: 1, failed: 0 }
  );

  assertCounts(
    'Single failed battery [50]',
    [50],
    { healthy: 0, exchange: 0, failed: 1 }
  );
}

// ─── 6. All Batteries in One Category ────────────────────────────────────────
// Confirms counting accumulates correctly when all batteries are in one bucket.

function testHomogeneousGroups() {
  console.log('\n[6] All Batteries in One Category');

  assertCounts(
    'All healthy [100, 105, 110, 115, 120]',
    [100, 105, 110, 115, 120],
    { healthy: 5, exchange: 0, failed: 0 }
  );

  assertCounts(
    'All exchange [77, 80, 85, 90, 95]',
    [77, 80, 85, 90, 95],
    { healthy: 0, exchange: 5, failed: 0 }
  );

  assertCounts(
    'All failed [10, 20, 30, 40, 50]',
    [10, 20, 30, 40, 50],
    { healthy: 0, exchange: 0, failed: 5 }
  );
}

// ─── Run All Tests ────────────────────────────────────────────────────────────

function runAllTests() {
  console.log('========================================');
  console.log('   Battery Health Test Suite');
  console.log('========================================');
  try {
    testBaselineCase();
    testExactThresholds();
    testJustAroundThresholds();
    testExtremeValues();
    testEdgeCaseInputs();
    testHomogeneousGroups();
    console.log('\n========================================');
    console.log('   All tests passed!');
    console.log('========================================\n');
  } catch (err) {
    console.error('\n  TEST FAILED:', err.message);
    process.exit(1);
  }
}

runAllTests();