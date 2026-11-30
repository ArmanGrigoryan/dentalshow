import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../dictionaries";
import { createTreatmentAction, updateTreatmentAction } from "../actions";
import { Flash } from "@/components/Flash";
import { db } from "@/lib/db";
import { CATEGORIES } from "@/lib/rules";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

type X = { nameEn?: string; nameNl?: string; nameFr?: string; descEn?: string; descNl?: string; descFr?: string; category?: string; minCents?: number; maxCents?: number; minutes?: number; active?: boolean };

function Fields({ x, pre, t, cats }: { x: X; pre: string; t: Record<string, string>; cats: Record<string, string> }) {
  return (
    <>
      {(["nameEn", "nameNl", "nameFr"] as const).map((k) => <div key={k}><label className="label" htmlFor={`${pre}-${k}`}>{t[k]}</label><input id={`${pre}-${k}`} name={k} className="field" required minLength={2} maxLength={80} defaultValue={x[k]} /></div>)}
      {(["descEn", "descNl", "descFr"] as const).map((k) => <div key={k}><label className="label" htmlFor={`${pre}-${k}`}>{t[k]}</label><input id={`${pre}-${k}`} name={k} className="field" required minLength={2} maxLength={300} defaultValue={x[k]} /></div>)}
      <div><label className="label" htmlFor={`${pre}-category`}>{t.category}</label><select id={`${pre}-category`} name="category" className="field" defaultValue={x.category ?? "PREVENTIVE"}>{CATEGORIES.map((c) => <option key={c} value={c}>{cats[c]}</option>)}</select></div>
      <div><label className="label" htmlFor={`${pre}-min`}>{t.min}</label><input id={`${pre}-min`} name="minEuros" type="number" min={0} max={20000} step="0.01" className="field" required defaultValue={x.minCents !== undefined ? x.minCents / 100 : undefined} /></div>
      <div><label className="label" htmlFor={`${pre}-max`}>{t.max}</label><input id={`${pre}-max`} name="maxEuros" type="number" min={0} max={20000} step="0.01" className="field" required defaultValue={x.maxCents !== undefined ? x.maxCents / 100 : undefined} /></div>
      <div><label className="label" htmlFor={`${pre}-minutes`}>{t.minutes}</label><input id={`${pre}-minutes`} name="minutes" type="number" min={5} max={480} className="field" required defaultValue={x.minutes ?? 30} /></div>
      <label className="flex items-center gap-2 font-bold"><input id={`${pre}-active`} type="checkbox" name="active" defaultChecked={x.active ?? true} /> {t.active}</label>
    </>
  );
}

export default async function AdminTreatments({ params, searchParams }: PageProps<"/[lang]/admin/treatments">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  await requireUser(lang, ["OWNER"]);
  const sp = await searchParams;
  const d = await getDictionary(lang);
  const t = d.admin.tm;
  const cats = Object.fromEntries(CATEGORIES.map((c) => [c, d.cat[c]]));
  const list = await db.treatment.findMany({ orderBy: [{ position: "asc" }, { minCents: "asc" }] });
  return (
    <div>
      <h1 className="text-4xl md:text-5xl">{t.title}</h1>
      <Flash sp={sp} errors={d.admin.errors} ok={d.admin.done} />
      <form action={createTreatmentAction.bind(null, lang)} className="card mt-6 grid gap-3 md:grid-cols-3" aria-labelledby="newtm">
        <h2 id="newtm" className="text-2xl md:col-span-3">{t.new}</h2>
        <Fields x={{}} pre="newtm" t={t} cats={cats} />
        <button className="btn w-fit" data-testid="newtm-submit">{d.admin.create}</button>
      </form>
      <ul className="mt-8 grid gap-4">
        {list.map((x) => (
          <li key={x.id} className="card" data-testid="treatment-row" data-name={x.nameEn}>
            <form action={updateTreatmentAction.bind(null, lang, x.id)} className="grid gap-3 md:grid-cols-3">
              <Fields x={x} pre={x.id} t={t} cats={cats} />
              <button className="btn btn-ghost w-fit" data-testid="treatment-save">{d.admin.save}</button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
