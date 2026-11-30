// The dental clinic's service layer: appointment requests checked against the dentist's days and the clinic's closed days,
// request follow-up, treatments, dentists and closure days.
import { z } from "zod";
import { db } from "@/lib/db";
import { isSpam, parseDay, todayIn, validEmail, validName, validPhone } from "@/lib/common";
import { AppError, isUnique, log, text } from "@/lib/svc";
import { checkMove, openStatus, partAllowed, requestableDay, CATEGORIES, type RequestStatus } from "@/lib/rules";

export const activeTreatments = () => db.treatment.findMany({ where: { active: true }, orderBy: [{ position: "asc" }, { minCents: "asc" }] });
export const activeDentists = () => db.dentist.findMany({ where: { active: true }, orderBy: { name: "asc" } });
export const closureDates = async (from = new Date()) => (await db.closure.findMany({ where: { date: { gte: new Date(from.getTime() - 86_400_000) } }, orderBy: { date: "asc" } })).map((c) => c.date);
/** Open now or not, with the next opening, using the closure days of the database. */
export const clinicStatus = async (now = new Date()) => openStatus(now, await closureDates(now));

const requestInput = z.object({
  treatmentId: z.string().min(1), dentistId: z.string().optional(), date: z.string(), part: z.string(), note: z.string().trim().max(300).optional(),
  name: z.string().trim(), email: z.string().trim(), phone: z.string().trim(), locale: z.enum(["en", "nl", "fr"]).default("en"), website: z.string().optional(),
});

/** One open request per person and treatment; the day must suit the dentist and the clinic. */
export async function requestAppointment(raw: unknown, now = new Date()) {
  const p = requestInput.safeParse(raw);
  if (!p.success) throw new AppError("INVALID");
  const i = p.data;
  if (isSpam(i.website)) throw new AppError("SPAM");
  if (!validName(i.name) || !validEmail(i.email) || !i.phone || !validPhone(i.phone)) throw new AppError("INVALID");
  const day = parseDay(i.date);
  if (!day) throw new AppError("INVALID");
  if (!(await db.treatment.findFirst({ where: { id: i.treatmentId, active: true } }))) throw new AppError("INVALID");
  let weekdays: number[] | null = null;
  if (i.dentistId) {
    const dn = await db.dentist.findFirst({ where: { id: i.dentistId, active: true } });
    if (!dn) throw new AppError("INVALID");
    if (!dn.accepting) throw new AppError("NOT_ACCEPTING");
    weekdays = dn.weekdays;
  }
  if (!requestableDay(day, todayIn(now), weekdays, await closureDates(now))) throw new AppError(weekdays ? "BAD_DAY_FOR_DENTIST" : "BAD_DATE");
  if (!partAllowed(day, i.part)) throw new AppError("BAD_PART");
  const email = i.email.toLowerCase();
  if ((await db.request.count({ where: { email, createdAt: { gte: new Date(now.getTime() - 86_400_000) } } })) >= 3) throw new AppError("TOO_MANY");
  try {
    const r = await db.request.create({ data: { name: i.name, email, phone: i.phone, treatmentId: i.treatmentId, dentistId: i.dentistId || null, day, part: i.part, note: i.note || null, locale: i.locale, createdAt: now } });
    await log(db, "visitor", "request.created", "Request", r.id, `#${r.reqNo}`);
    return r;
  } catch (e) {
    if (isUnique(e)) throw new AppError("DUPLICATE"); // the partial unique index: this person already has an open request for this treatment
    throw e;
  }
}

export async function setRequestStatus(id: string, to: RequestStatus, actor: string) {
  const r = await db.request.findUnique({ where: { id } });
  if (!r) throw new AppError("NOT_FOUND");
  if (!checkMove(r.status, to)) throw new AppError("BAD_STATE");
  try {
    const u = await db.request.updateMany({ where: { id, status: r.status }, data: { status: to } });
    if (u.count === 0) throw new AppError("BAD_STATE");
  } catch (e) {
    if (isUnique(e)) throw new AppError("DUPLICATE");
    throw e;
  }
  await log(db, actor, `request.${to.toLowerCase()}`, "Request", id, `#${r.reqNo}`);
}

// ---- Treatments ----

const treatmentInput = z.object({
  nameEn: text(2, 80), nameNl: text(2, 80), nameFr: text(2, 80), descEn: text(2, 300), descNl: text(2, 300), descFr: text(2, 300),
  category: z.enum(CATEGORIES), minEuros: z.coerce.number().min(0).max(20000), maxEuros: z.coerce.number().min(0).max(20000), minutes: z.coerce.number().int().min(5).max(480), active: z.boolean().default(true),
});
const toCents = (v: z.infer<typeof treatmentInput>) => { const { minEuros, maxEuros, ...rest } = v; return { ...rest, minCents: Math.round(minEuros * 100), maxCents: Math.round(maxEuros * 100) }; };
export async function createTreatment(raw: unknown, actor: string) {
  const p = treatmentInput.safeParse(raw);
  if (!p.success || p.data.minEuros > p.data.maxEuros) throw new AppError("INVALID");
  const t = await db.treatment.create({ data: { ...toCents(p.data), position: (await db.treatment.count()) * 10 } });
  await log(db, actor, "treatment.created", "Treatment", t.id);
  return t;
}
export async function updateTreatment(id: string, raw: unknown, actor: string) {
  const p = treatmentInput.safeParse(raw);
  if (!p.success || p.data.minEuros > p.data.maxEuros) throw new AppError("INVALID");
  if (!(await db.treatment.findUnique({ where: { id } }))) throw new AppError("NOT_FOUND");
  await db.treatment.update({ where: { id }, data: toCents(p.data) });
  await log(db, actor, "treatment.updated", "Treatment", id);
}

// ---- Dentists ----

const dentistInput = z.object({
  name: text(2, 60), roleEn: text(2, 80), roleNl: text(2, 80), roleFr: text(2, 80), bioEn: text(2, 300), bioNl: text(2, 300), bioFr: text(2, 300),
  weekdays: z.array(z.number().int().min(1).max(6)).min(1).max(6), languages: z.array(z.enum(["en", "nl", "fr"])).min(1), accepting: z.boolean().default(true), active: z.boolean().default(true),
});
export async function createDentist(raw: unknown, actor: string) {
  const p = dentistInput.safeParse(raw);
  if (!p.success) throw new AppError("INVALID");
  const d = await db.dentist.create({ data: { ...p.data, weekdays: [...new Set(p.data.weekdays)].sort(), languages: [...new Set(p.data.languages)] } });
  await log(db, actor, "dentist.created", "Dentist", d.id);
  return d;
}
export async function updateDentist(id: string, raw: unknown, actor: string) {
  const p = dentistInput.safeParse(raw);
  if (!p.success) throw new AppError("INVALID");
  if (!(await db.dentist.findUnique({ where: { id } }))) throw new AppError("NOT_FOUND");
  await db.dentist.update({ where: { id }, data: { ...p.data, weekdays: [...new Set(p.data.weekdays)].sort(), languages: [...new Set(p.data.languages)] } });
  await log(db, actor, "dentist.updated", "Dentist", id);
}

// ---- Closure days ----

/** Adds a closed day; returns how many open requests were for that day (they need another day). */
export async function addClosure(dateStr: string, reason: string, actor: string, now = new Date()) {
  const day = parseDay(dateStr);
  const why = reason.trim();
  if (!day || why.length < 2 || why.length > 80) throw new AppError("INVALID");
  if (day.getTime() < todayIn(now).getTime()) throw new AppError("PAST");
  try {
    await db.closure.create({ data: { date: day, reason: why } });
  } catch (e) {
    if (isUnique(e)) throw new AppError("DUPLICATE");
    throw e;
  }
  await log(db, actor, "closure.added", "Closure", dateStr);
  return db.request.count({ where: { day, status: { in: ["NEW", "CONTACTED"] } } });
}
export async function removeClosure(id: string, actor: string) {
  const c = await db.closure.findUnique({ where: { id } });
  if (!c) throw new AppError("NOT_FOUND");
  await db.closure.delete({ where: { id } });
  await log(db, actor, "closure.removed", "Closure", c.date.toISOString().slice(0, 10));
}

export async function stats() {
  const [byStatus, dentists, closures] = await Promise.all([db.request.groupBy({ by: ["status"], _count: true }), db.dentist.count({ where: { active: true, accepting: true } }), db.closure.count({ where: { date: { gte: new Date() } } })]);
  return { requests: Object.fromEntries(byStatus.map((s) => [s.status, s._count])) as Record<string, number>, dentists, closures };
}
