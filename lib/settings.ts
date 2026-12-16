import { z } from "zod";

// A setting that is present but blank counts as missing.
const blankAsMissing = (value: unknown) => (value === "" ? undefined : value);

const SettingsSchema = z
  .object({
    NODE_ENV: z.preprocess(
      blankAsMissing,
      z.enum(["development", "test", "production"]).default("development")
    ),
    DATABASE_URL: z.preprocess(
      blankAsMissing,
      z
        .url({
          protocol: /^postgres(ql)?$/,
          error: "must be a postgres:// or postgresql:// URL",
        })
        .optional()
    ),
  })
  .refine(
    (settings) => settings.NODE_ENV !== "production" || settings.DATABASE_URL,
    { path: ["DATABASE_URL"], error: "is required in production" }
  );

export type Settings = z.infer<typeof SettingsSchema>;

// Names each setting that is wrong, never its value: DATABASE_URL holds a
// password, and this message ends up in logs.
export class SettingsError extends Error {
  constructor(issues: readonly z.core.$ZodIssue[]) {
    const problems = issues.map(
      (issue) => `  ${issue.path.join(".")}: ${issue.message}`
    );
    super(["Invalid settings:", ...problems].join("\n"));
    this.name = "SettingsError";
  }
}

// The app's settings, from its environment variables. This is the only place
// that reads them. Throws a SettingsError if one is missing or invalid.
export function readSettings(
  env: Record<string, string | undefined> = process.env
): Settings {
  const result = SettingsSchema.safeParse(env);
  if (!result.success) throw new SettingsError(result.error.issues);
  return result.data;
}
