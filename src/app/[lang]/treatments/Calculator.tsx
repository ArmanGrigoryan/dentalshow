"use client";

import { useState } from "react";
import { patientShare, reimbursement, validAge, type Category } from "@/lib/rules";

type T = { id: string; label: string; category: Category; minCents: number; maxCents: number };

/** What the health fund pays and what the patient pays, for a treatment and an age (fictional demo rules). */
export function Calculator({ lang, t, treatments }: { lang: string; t: Record<string, string>; treatments: T[] }) {
  const [id, setId] = useState(treatments[0]?.id ?? "");
  const [age, setAge] = useState("35");
  const x = treatments.find((y) => y.id === id);
  const years = Number(age);
  const ok = age !== "" && validAge(years);
  const money = (c: number) => new Intl.NumberFormat(`${lang}-BE`, { style: "currency", currency: "EUR", minimumFractionDigits: c % 100 === 0 ? 0 : 2 }).format(c / 100);
  const range = (f: (cents: number) => number) => (x ? `${money(f(x.minCents))} – ${money(f(x.maxCents))}` : "");
  return (
    <div className="grid gap-4 md:grid-cols-[1fr_8rem_1fr]">
      <div><label className="label" htmlFor="calc-treatment">{t.calcTreatment}</label>
        <select id="calc-treatment" className="field" value={id} onChange={(e) => setId(e.target.value)} data-testid="calc-treatment">{treatments.map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}</select></div>
      <div><label className="label" htmlFor="calc-age">{t.calcAge}</label>
        <input id="calc-age" type="number" min={0} max={110} step={1} inputMode="numeric" className="field" value={age} onChange={(e) => setAge(e.target.value)} data-testid="calc-age" /></div>
      <div aria-live="polite">
        {ok && x ? (
          <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1">
            <dt>{t.calcFund}</dt><dd className="font-bold" data-testid="calc-fund">{range((c) => reimbursement(x.category, years, c))}</dd>
            <dt>{t.calcYou}</dt><dd className="font-extrabold" data-testid="calc-you">{range((c) => patientShare(x.category, years, c))}</dd>
          </dl>
        ) : <p className="err" data-testid="calc-invalid">{t.calcInvalid}</p>}
      </div>
    </div>
  );
}
