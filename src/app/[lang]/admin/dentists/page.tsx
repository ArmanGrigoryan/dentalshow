import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../dictionaries";
import { createDentistAction, updateDentistAction } from "../actions";
import { Flash } from "@/components/Flash";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

type X = { name?: string; roleEn?: string; roleNl?: string; roleFr?: string; bioEn?: string; bioNl?: string; bioFr?: string; weekdays?: number[]; languages?: string[]; accepting?: boolean; active?: boolean };

function Fields({ x, pre, t, days, langs }: { x: X; pre: string; t: Record<string, string>; days: Record<string, string>; langs: Record<string, string> }) {
  return (
    <>
      <div><label className="label" htmlFor={`${pre}-name`}>{t.name}</label><input id={`${pre}-name`} name="name" className="field" required minLength={2} maxLength={60} defaultValue={x.name} /></div>
      {(["roleEn", "roleNl", "roleFr"] as const).map((k) => <div key={k}><label className="label" htmlFor={`${pre}-${k}`}>{t[k]}</label><input id={`${pre}-${k}`} name={k} className="field" required minLength={2} maxLength={80} defaultValue={x[k]} /></div>)}
      {(["bioEn", "bioNl", "bioFr"] as const).map((k) => <div key={k}><label className="label" htmlFor={`${pre}-${k}`}>{t[k]}</label><input id={`${pre}-${k}`} name={k} className="field" required minLength={2} maxLength={300} defaultValue={x[k]} /></div>)}
      <fieldset className="md:col-span-3"><legend className="label">{t.weekdays}</legend>
        <div className="flex flex-wrap gap-4">{[1, 2, 3, 4, 5, 6].map((w) => <label key={w} className="flex items-center gap-2"><input id={`${pre}-wd-${w}`} type="checkbox" name={`wd-${w}`} defaultChecked={x.weekdays?.includes(w) ?? w <= 5} /> {days[String(w)]}</label>)}</div></fieldset>
      <fieldset className="md:col-span-3"><legend className="label">{t.languages}</legend>
        <div className="flex flex-wrap gap-4">{["en", "nl", "fr"].map((l) => <label key={l} className="flex items-center gap-2"><input id={`${pre}-lang-${l}`} type="checkbox" name={`lang-${l}`} defaultChecked={x.languages?.includes(l) ?? true} /> {langs[l]}</label>)}</div></fieldset>
      <label className="flex items-center gap-2 font-bold"><input id={`${pre}-accepting`} type="checkbox" name="accepting" defaultChecked={x.accepting ?? true} /> {t.accepting}</label>
      <label className="flex items-center gap-2 font-bold"><input id={`${pre}-active`} type="checkbox" name="active" defaultChecked={x.active ?? true} /> {t.active}</label>
    </>
  );
}

export default async function AdminDentists({ params, searchParams }: PageProps<"/[lang]/admin/dentists">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  await requireUser(lang, ["OWNER"]);
  const sp = await searchParams;
  const d = await getDictionary(lang);
  const t = d.admin.dn;
  const list = await db.dentist.findMany({ orderBy: { name: "asc" } });
  return (
    <div>
      <h1 className="text-4xl md:text-5xl">{t.title}</h1>
      <Flash sp={sp} errors={d.admin.errors} ok={d.admin.done} />
      <form action={createDentistAction.bind(null, lang)} className="card mt-6 grid gap-3 md:grid-cols-3" aria-labelledby="newdn">
        <h2 id="newdn" className="text-2xl md:col-span-3">{t.new}</h2>
        <Fields x={{}} pre="newdn" t={t} days={d.day} langs={d.lang} />
        <button className="btn w-fit" data-testid="newdn-submit">{d.admin.create}</button>
      </form>
      <ul className="mt-8 grid gap-4">
        {list.map((x) => (
          <li key={x.id} className="card" data-testid="dentist-row" data-name={x.name}>
            <form action={updateDentistAction.bind(null, lang, x.id)} className="grid gap-3 md:grid-cols-3">
              <Fields x={x} pre={x.id} t={t} days={d.day} langs={d.lang} />
              <button className="btn btn-ghost w-fit" data-testid="dentist-save">{d.admin.save}</button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
