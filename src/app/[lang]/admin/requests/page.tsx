import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../../dictionaries";
import { requestStatusAction } from "../actions";
import { AutoRefresh } from "@/components/AutoRefresh";
import { Flash } from "@/components/Flash";
import { db } from "@/lib/db";
import { nextStatuses, type RequestStatus } from "@/lib/rules";
import { requireUser } from "@/lib/session";
import { pick } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function Requests({ params, searchParams }: PageProps<"/[lang]/admin/requests">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  await requireUser(lang, ["OWNER", "STAFF"]);
  const sp = await searchParams;
  const d = await getDictionary(lang);
  const t = d.admin.rq;
  const rows = await db.request.findMany({ orderBy: [{ status: "asc" }, { day: "asc" }], take: 60, include: { treatment: true, dentist: true } });
  const day = (x: Date) => new Intl.DateTimeFormat(`${lang}-BE`, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(x);
  return (
    <div>
      <AutoRefresh seconds={20} />
      <h1 className="text-4xl md:text-5xl">{t.title}</h1>
      <Flash sp={sp} errors={d.admin.errors} ok={d.admin.done} />
      <div className="card mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm" data-testid="requests">
          <caption className="sr-only">{t.title}</caption>
          <thead><tr className="border-b border-line"><th className="py-2">#</th><th>{d.ap.name}</th><th>{d.ap.treatment}</th><th>{d.ap.dentist}</th><th>{d.ap.date}</th><th>{t.statusLabel}</th><th><span className="sr-only">{d.admin.edit}</span></th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-line align-top" data-testid="request-row" data-no={r.reqNo} data-status={r.status} data-name={r.name}>
                <td className="py-2 font-mono font-bold">#{r.reqNo}</td>
                <td>{r.name}<br /><span className="text-muted">{r.email} · {r.phone}</span>{r.note ? <><br /><span className="text-xs">{r.note}</span></> : null}</td>
                <td>{pick(r.treatment, "name", lang)}</td><td>{r.dentist ? r.dentist.name : t.any}</td>
                <td>{day(r.day)} · {d.ap[r.part as "MORNING"].split(" (")[0]}</td><td className="font-bold">{t.status[r.status]}</td>
                <td><div className="flex flex-wrap gap-1">{nextStatuses(r.status as RequestStatus).map((m) => (
                  <form key={m} action={requestStatusAction.bind(null, lang, r.id)}><input type="hidden" name="to" value={m} /><button className="btn btn-ghost !min-h-[34px] !px-3 !text-xs" data-testid={`to-${m}`}>{(t.to as Record<string, string>)[m]}</button></form>
                ))}</div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
