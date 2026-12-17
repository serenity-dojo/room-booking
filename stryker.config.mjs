/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
const config = {
  // Business rules only; every Vitest layer may kill a mutant.
  mutate: ["domain/**/*.ts"],
  testRunner: "vitest",
  vitest: { configFile: "vitest.config.ts" },
  coverageAnalysis: "perTest",
  // Surviving mutants are for triage, not a build gate.
  thresholds: { high: 80, low: 60, break: null },
  reporters: ["clear-text", "progress", "html", "json"],
};

export default config;
