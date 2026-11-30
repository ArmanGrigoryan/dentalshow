// Pure dental-clinic rules (no database): opening hours with Belgian public holidays and closure days, "open now?" with the next opening,
// a (fictional) reimbursement estimate by treatment category and age, which days an appointment can be requested, and status moves.
import { addDays, parseDay, weekdayOf } from "./common";

// ---- Brussels clock and holidays ----

/** The Brussels date, weekday (1 = Monday ... 7 = Sunday) and minute of the day for an instant. */
export function brusselsClock(at: Date): { day: Date; weekday: number; minute: number } {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(at).map((x) => [x.type, x.value]));
  const day = parseDay(`${p.year}-${p.month}-${p.day}`)!;
  return { day, weekday: weekdayOf(day), minute: Number(p.hour) * 60 + Number(p.minute) };
}
export function easter(year: number): Date {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  return new Date(Date.UTC(year, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1));
}
/** Belgian public holidays: fixed dates plus Easter Monday, Ascension and Whit Monday. */
export function isHoliday(day: Date): boolean {
  const fixed = [[1, 1], [5, 1], [7, 21], [8, 15], [11, 1], [11, 11], [12, 25]];
  if (fixed.some(([m, d]) => day.getUTCMonth() + 1 === m && day.getUTCDate() === d)) return true;
  const e = easter(day.getUTCFullYear());
  return [1, 39, 50].some((n) => addDays(e, n).getTime() === day.getTime());
}

// ---- Opening hours ----

/** Weekday -> open blocks as [start, end) minutes. The clinic is closed on Sundays, public holidays and closure days. */
export const OPENING: Record<number, [number, number][]> = {
  1: [[480, 750], [810, 1080]], 2: [[480, 750], [810, 1080]], 3: [[480, 750], [810, 1080]], 4: [[480, 750], [810, 1080]], 5: [[480, 750], [810, 1080]], 6: [[540, 780]], 7: [],
};
export const dayKey = (d: Date) => d.toISOString().slice(0, 10);
export function closedAllDay(day: Date, closures: Date[]): boolean {
  return weekdayOf(day) === 7 || isHoliday(day) || closures.some((c) => c.getTime() === day.getTime());
}
export type OpenStatus = { open: boolean; closesAtMinute: number | null; next: { day: Date; minute: number } | null };

/** Open now, until when; or closed, and when it opens next (looking up to two weeks ahead). */
export function openStatus(now: Date, closures: Date[] = []): OpenStatus {
  const { day, weekday, minute } = brusselsClock(now);
  if (!closedAllDay(day, closures)) {
    for (const [s, e] of OPENING[weekday]) {
      if (minute >= s && minute < e) return { open: true, closesAtMinute: e, next: null };
      if (minute < s) return { open: false, closesAtMinute: null, next: { day, minute: s } };
    }
  }
  for (let i = 1; i <= 14; i++) {
    const d = addDays(day, i);
    if (!closedAllDay(d, closures)) return { open: false, closesAtMinute: null, next: { day: d, minute: OPENING[weekdayOf(d)][0][0] } };
  }
  return { open: false, closesAtMinute: null, next: null };
}

// ---- Reimbursement (fictional rules for the demo) ----

export const CATEGORIES = ["PREVENTIVE", "RESTORATIVE", "ORTHO", "COSMETIC"] as const;
export type Category = (typeof CATEGORIES)[number];
/**
 * What the health fund pays, in cents. Preventive care: everything for under-18s, otherwise half up to €30. Restorative care: 40% up to €150
 * at any age. Orthodontics: 60% up to €400 under 15, nothing after. Cosmetic treatments are never reimbursed.
 */
export function reimbursement(category: Category, age: number, priceCents: number): number {
  switch (category) {
    case "PREVENTIVE": return age < 18 ? priceCents : Math.min(3000, Math.round(priceCents / 2));
    case "RESTORATIVE": return Math.min(15000, Math.round((priceCents * 40) / 100));
    case "ORTHO": return age < 15 ? Math.min(40000, Math.round((priceCents * 60) / 100)) : 0;
    default: return 0;
  }
}
export const validAge = (n: number) => Number.isInteger(n) && n >= 0 && n <= 110;
/** What the patient pays: price minus the reimbursement. */
export const patientShare = (category: Category, age: number, priceCents: number) => priceCents - reimbursement(category, age, priceCents);

// ---- Appointment requests ----

export const PARTS = ["MORNING", "AFTERNOON"] as const;
export type Part = (typeof PARTS)[number];
/** A day can be requested from 2 days ahead up to 60 days, on a day the dentist works (any weekday Monday-Saturday if no dentist is chosen), when the clinic is open. */
export function requestableDay(day: Date, today: Date, dentistWeekdays: number[] | null, closures: Date[]): boolean {
  if (day.getTime() < addDays(today, 2).getTime() || day.getTime() > addDays(today, 60).getTime()) return false;
  if (closedAllDay(day, closures)) return false;
  return dentistWeekdays ? dentistWeekdays.includes(weekdayOf(day)) : true;
}
/** Saturdays are mornings only. */
export const partAllowed = (day: Date, part: string) => (PARTS as readonly string[]).includes(part) && !(weekdayOf(day) === 6 && part === "AFTERNOON");

export type RequestStatus = "NEW" | "CONTACTED" | "BOOKED" | "DECLINED";
const NEXT: Record<RequestStatus, RequestStatus[]> = { NEW: ["CONTACTED", "DECLINED"], CONTACTED: ["BOOKED", "DECLINED"], BOOKED: [], DECLINED: [] };
export const checkMove = (from: RequestStatus, to: RequestStatus) => NEXT[from].includes(to);
export const nextStatuses = (from: RequestStatus) => NEXT[from];
