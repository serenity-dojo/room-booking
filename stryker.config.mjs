/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
const config = {
  // Business rules only; every Vitest layer may kill a mutant.
  mutate: ["domain/**/*.ts"],
  testRunner: "vitest",
  vitest: { configFile: "vitest.config.ts" },
  coverageAnalysis: "perTest",
  // Timeouts count as caught. A short limit would turn slow database start-up
  // into false kills, so leave plenty of room.
  timeoutMS: 60_000,
  // Surviving mutants are for triage, not a build gate.
  thresholds: { high: 80, low: 60, break: null },
  reporters: ["clear-text", "progress", "html", "json"],
};

export default config;
