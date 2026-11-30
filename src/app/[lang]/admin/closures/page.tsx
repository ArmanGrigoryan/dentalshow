import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../dictionaries";
import { addClosureAction, removeClosureAction } from "../actions";
import { Flash } from "@/components/Flash";
import { todayIn } from "@/lib/common";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Closures({ params, searchParams }: PageProps<"/[lang]/admin/closures">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  await requireUser(lang, ["OWNER"]);
  const sp = await searchParams;
  const d = await getDictionary(lang);
  const t = d.admin.cl;
  const list = await db.closure.findMany({ where: { date: { gte: todayIn(new Date()) } }, orderBy: { date: "asc" } });
  const day = (x: Date) => new Intl.DateTimeFormat(`${lang}-BE`, { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(x);
  const affected = typeof sp.affected === "string" ? t.affected.replace("{n}", sp.affected) : undefined;
  return (
    <div>
      <h1 className="text-4xl md:text-5xl">{t.title}</h1>
      <p className="mt-2 text-muted">{t.lead}</p>
      <Flash sp={sp} errors={d.admin.errors} ok={d.admin.done} extra={affected} />
      <form action={addClosureAction.bind(null, lang)} className="card mt-6 flex flex-wrap items-end gap-3" aria-labelledby="newcl">
        <h2 id="newcl" className="w-full text-2xl">{t.add}</h2>
        <div><label className="label" htmlFor="cl-date">{t.date}</label><input id="cl-date" name="date" type="date" className="field" required /></div>
        <div><label className="label" htmlFor="cl-reason">{t.reason}</label><input id="cl-reason" name="reason" className="field" required minLength={2} maxLength={80} /></div>
        <button className="btn" data-testid="newcl-submit">{t.add}</button>
      </form>
      <ul className="mt-6 grid gap-3" data-testid="closure-list">
        {list.map((c) => (
          <li key={c.id} className="card flex flex-wrap items-center justify-between gap-3 !p-3" data-testid="closure-row" data-reason={c.reason}>
            <span><strong>{day(c.date)}</strong> · {c.reason}</span>
            <form action={removeClosureAction.bind(null, lang, c.id)}><button className="btn btn-ghost !min-h-[34px]" data-testid="closure-remove" aria-label={`${t.remove} ${c.reason}`}>{t.remove}</button></form>
          </li>
        ))}
      </ul>
    </div>
  );
}
