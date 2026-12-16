import { SettingsError, readSettings } from "@/lib/settings";

export function checkSettings() {
  try {
    readSettings();
  } catch (error) {
    if (!(error instanceof SettingsError)) throw error;
    // Throwing is not enough: Next.js would stay up and answer every request
    // with a 500.
    console.error(error.message);
    process.exit(1);
  }
}
