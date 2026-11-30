"use server";

import { redirect } from "next/navigation";
import { requestAppointment } from "@/lib/clinic";
import { asLocale } from "@/lib/common";
import { AppError } from "@/lib/svc";

export type AppointmentState = { error?: string } | null;

export async function appointmentAction(lang: string, _prev: AppointmentState, fd: FormData): Promise<AppointmentState> {
  const s = (k: string) => String(fd.get(k) ?? "").trim();
  const l = asLocale(lang);
  try {
    await requestAppointment({ treatmentId: s("treatmentId"), dentistId: s("dentistId") || undefined, date: s("date"), part: s("part"), note: s("note"), name: s("name"), email: s("email"), phone: s("phone"), locale: l, website: s("website") });
  } catch (e) {
    if (e instanceof AppError) return { error: e.code };
    throw e;
  }
  redirect(`/${l}/appointment/thanks`);
}
