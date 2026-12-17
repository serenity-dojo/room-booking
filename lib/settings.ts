import { z } from "zod";

// A setting that is present but blank counts as missing.
const blankAsMissing = (value: unknown) => (value === "" ? undefined : value);

const REQUIRED_IN_PRODUCTION = [
  "DATABASE_URL",
  "BETTER_AUTH_URL",
  "BETTER_AUTH_SECRET",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
] as const;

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
    // The public address of the app: Google sends members back to it.
    BETTER_AUTH_URL: z.preprocess(
      blankAsMissing,
      z
        .url({ protocol: /^https?$/, error: "must be an http:// or https:// URL" })
        .optional()
    ),
    // Encrypts and signs the sign-in cookies: whoever knows it can sign in as anyone.
    BETTER_AUTH_SECRET: z.preprocess(
      blankAsMissing,
      z.string().min(32, "must be at least 32 characters long").optional()
    ),
    GOOGLE_CLIENT_ID: z.preprocess(blankAsMissing, z.string().optional()),
    GOOGLE_CLIENT_SECRET: z.preprocess(blankAsMissing, z.string().optional()),
  })
  .superRefine((settings, context) => {
    if (settings.NODE_ENV !== "production") return;
    for (const name of REQUIRED_IN_PRODUCTION) {
      if (!settings[name]) {
        context.addIssue({
          code: "custom",
          path: [name],
          message: "is required in production",
        });
      }
    }
  });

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
