// Dates come from the API in UTC. We show them in the viewer's own IANA time zone
// (user.timezone), not the browser's, so an admin travelling still sees their usual times.

export function formatDate(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone,
  }).format(new Date(iso)); // "21 Nov 2026"
}

export function formatDateTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  }).format(new Date(iso)); // "21 Nov 2026, 14:05"
}
