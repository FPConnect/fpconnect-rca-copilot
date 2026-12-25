import { getLanguagePreference } from "@/components/LanguageRuntime";

/** Formats a calendar day (YYYY-MM-DD) without shifting it to another time zone. */
export function formatDay(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString(getLanguagePreference(), { timeZone: "UTC" });
}

export function formatMoment(value: string): string {
  // SQLite, used in development, returns UTC instants without the offset.
  const utc = /Z|[+-]\d{2}:\d{2}$/.test(value) ? value : `${value}Z`;
  return new Date(utc).toLocaleString(getLanguagePreference(), { dateStyle: "short", timeStyle: "short" });
}

export function formatNumber(value: number): string {
  return value.toLocaleString(getLanguagePreference());
}
