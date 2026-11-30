"use client";

import { useActionState, useState } from "react";
import { appointmentAction, type AppointmentState } from "./actions";
import { addDays, dayString, parseDay, todayIn, weekdayOf } from "@/lib/common";

type Dict = Record<string, string>;

export function AppointmentForm({ lang, t, errors, dayNames, treatments, dentists }: { lang: string; t: Dict; errors: Record<string, string>; dayNames: Dict; treatments: { id: string; label: string }[]; dentists: { id: string; label: string; weekdays: number[] }[] }) {
  const [state, action, pending] = useActionState<AppointmentState, FormData>(appointmentAction.bind(null, lang), null);
  const [dentistId, setDentistId] = useState("");
  const [date, setDate] = useState("");
  const msg = state?.error ? (errors[state.error] ?? errors.generic) : null;
  const dentist = dentists.find((d) => d.id === dentistId);
  const day = parseDay(date);
  const saturday = day ? weekdayOf(day) === 6 : false;
  const today = todayIn(new Date());
  return (
    <form action={action} className="grid gap-5">
      <div><label className="label" htmlFor="treatmentId">{t.treatment}</label>
        <select id="treatmentId" name="treatmentId" className="field" required data-testid="treatment-select">{treatments.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></div>
      <div><label className="label" htmlFor="dentistId">{t.dentist}</label>
        <select id="dentistId" name="dentistId" className="field" value={dentistId} onChange={(e) => setDentistId(e.target.value)} data-testid="dentist-select">
          <option value="">{t.anyDentist}</option>
          {dentists.map((x) => <option key={x.id} value={x.id}>{x.label} ({x.weekdays.map((w) => dayNames[String(w)].slice(0, 3)).join(" ")})</option>)}
        </select></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="date">{t.date}</label>
          <input id="date" name="date" type="date" className="field" required min={dayString(addDays(today, 2))} max={dayString(addDays(today, 60))} value={date} onChange={(e) => setDate(e.target.value)} aria-describedby="date-note" data-testid="date" />
          <p id="date-note" className="mt-1 text-xs text-muted">{t.dateNote}</p>
          {dentist && day && !dentist.weekdays.includes(weekdayOf(day)) && <p className="err" data-testid="day-warning">{errors.BAD_DAY_FOR_DENTIST}</p>}</div>
        <div><label className="label" htmlFor="part">{t.part}</label>
          <select id="part" name="part" className="field" data-testid="part-select"><option value="MORNING">{t.MORNING}</option><option value="AFTERNOON" disabled={saturday}>{t.AFTERNOON}</option></select></div>
      </div>
      <div><label className="label" htmlFor="note">{t.note}</label><textarea id="note" name="note" className="field" maxLength={300} /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><label className="label" htmlFor="name">{t.name}</label><input id="name" name="name" autoComplete="name" className="field" required minLength={2} maxLength={80} /></div>
        <div><label className="label" htmlFor="email">{t.email}</label><input id="email" name="email" type="email" autoComplete="email" className="field" required maxLength={120} /></div>
        <div><label className="label" htmlFor="phone">{t.phone}</label><input id="phone" name="phone" type="tel" autoComplete="tel" className="field" required maxLength={20} /></div>
      </div>
      <div className="hp" aria-hidden><label htmlFor="website">{t.hp}</label><input id="website" name="website" tabIndex={-1} autoComplete="off" /></div>
      {msg && <p className="err" role="alert" data-testid="appointment-error">{msg}</p>}
      <p className="text-xs text-muted">{t.privacy}</p>
      <button className="btn w-fit" disabled={pending} data-testid="appointment-submit">{pending ? t.submitting : t.submit}</button>
    </form>
  );
}
