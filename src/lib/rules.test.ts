import { describe, expect, it } from "vitest";
import { parseDay } from "./common";
import { checkMove, easter, isHoliday, openStatus, partAllowed, patientShare, reimbursement, requestableDay, validAge } from "./rules";

const d = (s: string) => parseDay(s)!;
const at = (s: string) => new Date(s);
const nextText = (s: ReturnType<typeof openStatus>) => (s.next ? `${s.next.day.toISOString().slice(0, 10)} ${String(Math.floor(s.next.minute / 60)).padStart(2, "0")}:${String(s.next.minute % 60).padStart(2, "0")}` : null);

describe("holidays", () => {
  it("knows Easter and the Belgian holidays", () => {
    expect(easter(2040).toISOString().slice(0, 10)).toBe("2040-04-01");
    for (const day of ["2040-01-01", "2040-04-02", "2040-05-01", "2040-05-10", "2040-05-21", "2040-07-21", "2040-12-25"]) expect(isHoliday(d(day))).toBe(true);
    for (const day of ["2040-04-03", "2040-06-15"]) expect(isHoliday(d(day))).toBe(false);
  });
});

describe("open now", () => {
  it("is open during a weekday block and says when it closes", () => {
    const s = openStatus(at("2040-03-21T09:00:00Z")); // Wednesday 10:00 CET
    expect(s).toMatchObject({ open: true, closesAtMinute: 750 });
  });
  it("is closed at lunch and opens again at 13:30", () => {
    const s = openStatus(at("2040-03-21T11:45:00Z")); // 12:45
    expect(s.open).toBe(false);
    expect(nextText(s)).toBe("2040-03-21 13:30");
  });
  it("includes the first minute and excludes the last", () => {
    expect(openStatus(at("2040-03-21T07:00:00Z")).open).toBe(true); // 08:00 sharp
    expect(openStatus(at("2040-03-21T06:59:00Z")).open).toBe(false);
    expect(openStatus(at("2040-03-21T11:29:00Z")).open).toBe(true); // 12:29
    expect(openStatus(at("2040-03-21T11:30:00Z")).open).toBe(false); // 12:30
  });
  it("opens the next morning after closing time, and on Saturday after Friday", () => {
    expect(nextText(openStatus(at("2040-03-21T17:30:00Z")))).toBe("2040-03-22 08:00"); // Wed 18:30
    expect(nextText(openStatus(at("2040-03-23T17:30:00Z")))).toBe("2040-03-24 09:00"); // Fri 18:30 -> Saturday 09:00
  });
  it("is open on Saturday morning only, then skips Sunday", () => {
    expect(openStatus(at("2040-03-24T11:59:00Z")).open).toBe(true); // 12:59
    const closed = openStatus(at("2040-03-24T12:00:00Z")); // 13:00
    expect(closed.open).toBe(false);
    expect(nextText(closed)).toBe("2040-03-26 08:00"); // Monday
  });
  it("skips public holidays and closure days", () => {
    expect(openStatus(at("2040-04-02T08:00:00Z")).open).toBe(false); // Easter Monday
    expect(nextText(openStatus(at("2040-04-02T08:00:00Z")))).toBe("2040-04-03 08:00");
    expect(nextText(openStatus(at("2040-03-21T17:30:00Z"), [d("2040-03-22")]))).toBe("2040-03-23 08:00"); // Thursday is a closure day
    expect(openStatus(at("2040-03-22T09:00:00Z"), [d("2040-03-22")]).open).toBe(false);
  });
  it("uses summer time after the clock change", () => {
    expect(openStatus(at("2040-03-26T06:00:00Z")).open).toBe(true); // Monday 08:00 CEST
    expect(openStatus(at("2040-03-26T05:59:00Z")).open).toBe(false);
  });
});

describe("reimbursement", () => {
  it("pays preventive care fully for children and half up to 30 euro for adults", () => {
    expect(reimbursement("PREVENTIVE", 10, 6500)).toBe(6500);
    expect(reimbursement("PREVENTIVE", 17, 6500)).toBe(6500);
    expect(reimbursement("PREVENTIVE", 18, 6500)).toBe(3000);
    expect(reimbursement("PREVENTIVE", 40, 4000)).toBe(2000);
  });
  it("pays 40% of restorative care up to 150 euro at any age", () => {
    expect(reimbursement("RESTORATIVE", 30, 10000)).toBe(4000);
    expect(reimbursement("RESTORATIVE", 5, 100000)).toBe(15000);
  });
  it("pays orthodontics for under-15s only, 60% up to 400 euro; cosmetic never", () => {
    expect(reimbursement("ORTHO", 14, 100000)).toBe(40000);
    expect(reimbursement("ORTHO", 14, 20000)).toBe(12000);
    expect(reimbursement("ORTHO", 15, 100000)).toBe(0);
    expect(reimbursement("COSMETIC", 30, 30000)).toBe(0);
    expect(patientShare("RESTORATIVE", 30, 10000)).toBe(6000);
    expect(patientShare("COSMETIC", 30, 30000)).toBe(30000);
    expect(validAge(0)).toBe(true);
    expect(validAge(111)).toBe(false);
    expect(validAge(-1)).toBe(false);
    expect(validAge(10.5)).toBe(false);
  });
});

describe("requesting a day", () => {
  const today = d("2040-03-19"); // Monday
  const weekdays = [1, 2, 4]; // a dentist working Monday, Tuesday and Thursday
  it("needs 2 to 60 days ahead", () => {
    expect(requestableDay(d("2040-03-20"), today, null, [])).toBe(false);
    expect(requestableDay(d("2040-03-21"), today, null, [])).toBe(true);
    expect(requestableDay(d("2040-05-18"), today, null, [])).toBe(true); // 60 days (a Friday)
    expect(requestableDay(d("2040-05-19"), today, null, [])).toBe(false);
  });
  it("follows the dentist's working days and the clinic's closed days", () => {
    expect(requestableDay(d("2040-03-22"), today, weekdays, [])).toBe(true); // Thursday
    expect(requestableDay(d("2040-03-21"), today, weekdays, [])).toBe(false); // Wednesday
    expect(requestableDay(d("2040-03-25"), today, null, [])).toBe(false); // Sunday
    expect(requestableDay(d("2040-04-02"), today, null, [])).toBe(false); // Easter Monday
    expect(requestableDay(d("2040-03-22"), today, null, [d("2040-03-22")])).toBe(false); // closure
  });
  it("allows Saturday mornings only", () => {
    expect(partAllowed(d("2040-03-24"), "MORNING")).toBe(true);
    expect(partAllowed(d("2040-03-24"), "AFTERNOON")).toBe(false);
    expect(partAllowed(d("2040-03-22"), "AFTERNOON")).toBe(true);
    expect(partAllowed(d("2040-03-22"), "EVENING")).toBe(false);
  });
  it("allows the documented moves", () => {
    expect(checkMove("NEW", "CONTACTED")).toBe(true);
    expect(checkMove("NEW", "BOOKED")).toBe(false);
    expect(checkMove("CONTACTED", "BOOKED")).toBe(true);
    expect(checkMove("BOOKED", "DECLINED")).toBe(false);
  });
});
