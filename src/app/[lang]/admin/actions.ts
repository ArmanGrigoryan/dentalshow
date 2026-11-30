"use server";

import { STAFF, on, run, str } from "@/lib/admin-run";
import { addClosure, createDentist, createTreatment, removeClosure, setRequestStatus, updateDentist, updateTreatment } from "@/lib/clinic";
import type { RequestStatus } from "@/lib/rules";
import { AppError } from "@/lib/svc";

export async function requestStatusAction(lang: string, id: string, fd: FormData) {
  const to = str(fd, "to") as RequestStatus;
  await run(lang, "/requests", STAFF, (a) => (["CONTACTED", "BOOKED", "DECLINED"].includes(to) ? setRequestStatus(id, to, a) : Promise.reject(new AppError("INVALID"))));
}

const treatmentFields = (fd: FormData) => ({
  nameEn: str(fd, "nameEn"), nameNl: str(fd, "nameNl"), nameFr: str(fd, "nameFr"), descEn: str(fd, "descEn"), descNl: str(fd, "descNl"), descFr: str(fd, "descFr"),
  category: str(fd, "category"), minEuros: str(fd, "minEuros"), maxEuros: str(fd, "maxEuros"), minutes: str(fd, "minutes"), active: on(fd, "active"),
});
export async function createTreatmentAction(lang: string, fd: FormData) {
  await run(lang, "/treatments", ["OWNER"], (a) => createTreatment(treatmentFields(fd), a));
}
export async function updateTreatmentAction(lang: string, id: string, fd: FormData) {
  await run(lang, "/treatments", ["OWNER"], (a) => updateTreatment(id, treatmentFields(fd), a));
}

const dentistFields = (fd: FormData) => ({
  name: str(fd, "name"), roleEn: str(fd, "roleEn"), roleNl: str(fd, "roleNl"), roleFr: str(fd, "roleFr"), bioEn: str(fd, "bioEn"), bioNl: str(fd, "bioNl"), bioFr: str(fd, "bioFr"),
  weekdays: [1, 2, 3, 4, 5, 6].filter((w) => on(fd, `wd-${w}`)), languages: ["en", "nl", "fr"].filter((l) => on(fd, `lang-${l}`)), accepting: on(fd, "accepting"), active: on(fd, "active"),
});
export async function createDentistAction(lang: string, fd: FormData) {
  await run(lang, "/dentists", ["OWNER"], (a) => createDentist(dentistFields(fd), a));
}
export async function updateDentistAction(lang: string, id: string, fd: FormData) {
  await run(lang, "/dentists", ["OWNER"], (a) => updateDentist(id, dentistFields(fd), a));
}

/** A new closure day: the note says how many open requests were for that day. */
export async function addClosureAction(lang: string, fd: FormData) {
  await run(lang, "/closures", ["OWNER"], (a) => addClosure(str(fd, "date"), str(fd, "reason"), a), { flag: "affected" });
}
export async function removeClosureAction(lang: string, id: string) {
  await run(lang, "/closures", ["OWNER"], (a) => removeClosure(id, a));
}
