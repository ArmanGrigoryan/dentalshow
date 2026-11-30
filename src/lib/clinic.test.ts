import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "./db";
import { addClosure, clinicStatus, createDentist, createTreatment, removeClosure, requestAppointment, setRequestStatus, stats, updateDentist, updateTreatment } from "./clinic";
import { codeOf } from "./svc";

const stamp = Date.now().toString(36);
let n = 0;
const mail = () => `it${++n}-${stamp}@it.example`;
const now = new Date("2040-03-15T10:00:00Z"); // a Thursday
let tid = "";
let dentistId = "";
let closedDentistId = "";
const form = (over: Record<string, unknown> = {}) => ({ treatmentId: tid, date: "2040-03-22", part: "MORNING", name: "IT Patient", email: mail(), phone: "+32 470 12 34 56", ...over });
const dentist = (name: string, weekdays: number[], accepting = true) =>
  createDentist({ name: `IT ${name}`, roleEn: "Dentist", roleNl: "Tandarts", roleFr: "Dentiste", bioEn: "Bio one", bioNl: "Bio een", bioFr: "Bio un", weekdays, languages: ["en", "nl"], accepting }, "it").then((d) => d.id);

beforeAll(async () => {
  tid = (await createTreatment({ nameEn: "IT Check", nameNl: "IT Controle", nameFr: "IT Contrôle", descEn: "Check", descNl: "Controle", descFr: "Contrôle", category: "PREVENTIVE", minEuros: 40, maxEuros: 70, minutes: 30 }, "it")).id;
  dentistId = await dentist("Mon-Tue", [1, 2]);
  closedDentistId = await dentist("Not accepting", [1, 2, 3, 4, 5], false);
});
afterAll(async () => {
  await db.request.deleteMany({ where: { email: { endsWith: "@it.example" } } });
  await db.closure.deleteMany({ where: { reason: { startsWith: "IT " } } });
  await db.dentist.deleteMany({ where: { name: { startsWith: "IT " } } });
  await db.treatment.deleteMany({ where: { nameEn: { startsWith: "IT " } } });
  await db.activityLog.deleteMany({ where: { actor: { in: ["it", "visitor"] }, createdAt: { gte: new Date(Date.now() - 3_600_000) } } });
  await db.$disconnect();
});

describe("requesting an appointment", () => {
  it("accepts a good request and refuses bad input, spam and too many", async () => {
    const r = await requestAppointment(form(), now);
    expect([r.status, r.part, r.dentistId]).toEqual(["NEW", "MORNING", null]);
    expect(await codeOf(requestAppointment(form({ treatmentId: "nope" }), now))).toBe("INVALID");
    expect(await codeOf(requestAppointment(form({ name: "I" }), now))).toBe("INVALID");
    expect(await codeOf(requestAppointment(form({ phone: "" }), now))).toBe("INVALID");
    expect(await codeOf(requestAppointment(form({ date: "2040-02-30" }), now))).toBe("INVALID");
    expect(await codeOf(requestAppointment(form({ website: "http://spam" }), now))).toBe("SPAM");
    // three requests a day per email (here for four different treatments), and one open request per treatment
    const e = mail();
    const extra = await Promise.all([1, 2, 3].map((k) => createTreatment({ nameEn: `IT Extra ${k}`, nameNl: "IT Extra", nameFr: "IT Extra", descEn: "Extra", descNl: "Extra", descFr: "Extra", category: "COSMETIC", minEuros: 10, maxEuros: 20, minutes: 15 }, "it").then((t) => t.id)));
    const codes: string[] = [];
    for (const id of [tid, ...extra]) codes.push(await codeOf(requestAppointment(form({ email: e, treatmentId: id, date: "2040-04-03" }), now)));
    expect(codes).toEqual(["OK", "OK", "OK", "TOO_MANY"]);
    expect(await codeOf(requestAppointment(form({ email: e, treatmentId: tid, date: "2040-04-04" }), now))).toBe("TOO_MANY");
  });
  it("checks the day: 2 to 60 days ahead, open days, not Sunday, holidays or closures; Saturdays are mornings only", async () => {
    expect(await codeOf(requestAppointment(form({ date: "2040-03-16" }), now))).toBe("BAD_DATE"); // tomorrow
    expect(await codeOf(requestAppointment(form({ date: "2040-03-25" }), now))).toBe("BAD_DATE"); // Sunday
    expect(await codeOf(requestAppointment(form({ date: "2040-04-02" }), now))).toBe("BAD_DATE"); // Easter Monday
    expect(await codeOf(requestAppointment(form({ date: "2040-06-01" }), now))).toBe("BAD_DATE"); // too far
    expect(await codeOf(requestAppointment(form({ date: "2040-03-24", part: "AFTERNOON" }), now))).toBe("BAD_PART"); // Saturday
    expect(await codeOf(requestAppointment(form({ date: "2040-03-24", part: "MORNING" }), now))).toBe("OK");
    expect(await codeOf(requestAppointment(form({ part: "NIGHT" }), now))).toBe("BAD_PART");
  });
  it("follows the dentist: right days only, and only dentists taking new patients", async () => {
    expect(await codeOf(requestAppointment(form({ dentistId, date: "2040-03-21" }), now))).toBe("BAD_DAY_FOR_DENTIST"); // Wednesday
    expect(await codeOf(requestAppointment(form({ dentistId, date: "2040-03-20" }), now))).toBe("OK"); // Tuesday
    expect(await codeOf(requestAppointment(form({ dentistId: closedDentistId, date: "2040-03-20" }), now))).toBe("NOT_ACCEPTING");
    expect(await codeOf(requestAppointment(form({ dentistId: "nope" }), now))).toBe("INVALID");
  });
  it("refuses a closure day and tells how many open requests a new closure affects", async () => {
    const day = "2040-05-08"; // a Tuesday
    expect(await codeOf(requestAppointment(form({ date: day }), now))).toBe("OK");
    expect(await codeOf(requestAppointment(form({ date: day }), now))).toBe("OK");
    expect(await addClosure(day, "IT Training day", "it", now)).toBe(2);
    expect(await codeOf(requestAppointment(form({ date: day }), now))).toBe("BAD_DATE");
    expect(await codeOf(addClosure(day, "IT Again", "it", now))).toBe("DUPLICATE");
    expect(await codeOf(addClosure("2040-01-01", "IT Past", "it", now))).toBe("PAST");
    expect(await codeOf(addClosure("garbage", "IT Bad", "it", now))).toBe("INVALID");
    expect(await codeOf(addClosure("2040-05-09", "I", "it", now))).toBe("INVALID");
    const status = await clinicStatus(new Date("2040-05-08T09:00:00Z")); // 11:00 on the closure day
    expect(status.open).toBe(false);
    const c = await db.closure.findFirstOrThrow({ where: { reason: "IT Training day" } });
    expect(await codeOf(removeClosure(c.id, "it"))).toBe("OK");
    expect(await codeOf(removeClosure(c.id, "it"))).toBe("NOT_FOUND");
    expect((await clinicStatus(new Date("2040-05-08T09:00:00Z"))).open).toBe(true);
  });
  it("one open request per person and treatment; simultaneous duplicates give one row", async () => {
    const e = mail();
    const r = await Promise.all([1, 2, 3].map(() => codeOf(requestAppointment(form({ email: e.toUpperCase(), date: "2040-03-23" }), now))));
    expect(r.filter((x) => x === "OK")).toHaveLength(1);
    expect(r.filter((x) => x === "DUPLICATE")).toHaveLength(2);
    const open = await db.request.findFirstOrThrow({ where: { email: e } });
    expect(await codeOf(setRequestStatus(open.id, "DECLINED", "it"))).toBe("OK");
    expect(await codeOf(requestAppointment(form({ email: e, date: "2040-03-23" }), now))).toBe("OK"); // allowed again once the first is closed
  });
});

describe("follow-up, treatments and dentists", () => {
  it("follows the status moves", async () => {
    const r = await requestAppointment(form(), now);
    expect(await codeOf(setRequestStatus(r.id, "BOOKED", "it"))).toBe("BAD_STATE");
    expect(await codeOf(setRequestStatus(r.id, "CONTACTED", "it"))).toBe("OK");
    expect(await codeOf(setRequestStatus(r.id, "CONTACTED", "it"))).toBe("BAD_STATE");
    expect(await codeOf(setRequestStatus(r.id, "BOOKED", "it"))).toBe("OK");
    expect(await codeOf(setRequestStatus(r.id, "DECLINED", "it"))).toBe("BAD_STATE");
    expect(await codeOf(setRequestStatus("missing", "CONTACTED", "it"))).toBe("NOT_FOUND");
  });
  it("validates treatments and dentists", async () => {
    const base = { nameEn: "IT Fill", nameNl: "IT Vul", nameFr: "IT Plomb", descEn: "Fill", descNl: "Vul", descFr: "Plomb", category: "RESTORATIVE", minEuros: 90, maxEuros: 160, minutes: 45 };
    expect(await codeOf(createTreatment({ ...base, minEuros: 200 }, "it"))).toBe("INVALID"); // min above max
    expect(await codeOf(createTreatment({ ...base, category: "MAGIC" }, "it"))).toBe("INVALID");
    const t = await createTreatment(base, "it");
    expect([t.minCents, t.maxCents]).toEqual([9000, 16000]);
    expect(await codeOf(updateTreatment(t.id, { ...base, maxEuros: 175.5, active: false }, "it"))).toBe("OK");
    expect((await db.treatment.findUniqueOrThrow({ where: { id: t.id } })).maxCents).toBe(17550);
    expect(await codeOf(requestAppointment(form({ treatmentId: t.id }), now))).toBe("INVALID"); // inactive treatments cannot be requested
    expect(await codeOf(updateTreatment("missing", base, "it"))).toBe("NOT_FOUND");
    const d = await dentist("Days", [5, 1, 1, 3]);
    expect((await db.dentist.findUniqueOrThrow({ where: { id: d } })).weekdays).toEqual([1, 3, 5]); // sorted, no duplicates
    expect(await codeOf(createDentist({ name: "IT Sunday", roleEn: "x", roleNl: "x", roleFr: "x", bioEn: "ok", bioNl: "ok", bioFr: "ok", weekdays: [7], languages: ["en"] }, "it"))).toBe("INVALID");
    expect(await codeOf(createDentist({ name: "IT None", roleEn: "x", roleNl: "x", roleFr: "x", bioEn: "ok", bioNl: "ok", bioFr: "ok", weekdays: [], languages: ["en"] }, "it"))).toBe("INVALID");
    expect(await codeOf(updateDentist(d, { name: "IT Days", roleEn: "Dentist", roleNl: "Tandarts", roleFr: "Dentiste", bioEn: "ok", bioNl: "ok", bioFr: "ok", weekdays: [2], languages: ["fr"], accepting: false }, "it"))).toBe("OK");
    expect(await codeOf(requestAppointment(form({ dentistId: d, date: "2040-03-20" }), now))).toBe("NOT_ACCEPTING");
    expect(await codeOf(updateDentist("missing", { name: "IT X", roleEn: "Dentist", roleNl: "Tandarts", roleFr: "Dentiste", bioEn: "ok", bioNl: "ok", bioFr: "ok", weekdays: [1], languages: ["en"] }, "it"))).toBe("NOT_FOUND");
    expect((await stats()).requests.NEW).toBeGreaterThan(0);
  });
});

