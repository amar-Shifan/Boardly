// Asks the runtime whether it knows the zone. We don't use Intl.supportedValuesOf('timeZone'):
// it lists only canonical names, so it misses valid ones like "Asia/Kolkata" and "UTC".
export function isValidTimezone(timezone: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: timezone });
    return true;
  } catch {
    return false;
  }
}
