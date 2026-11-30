import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../dictionaries";
import { Calculator } from "./Calculator";
import { activeTreatments } from "@/lib/clinic";
import { alternates, formatPrice, pick } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[lang]/treatments">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const d = await getDictionary(lang);
  return { title: d.meta.treatmentsTitle, description: d.meta.treatmentsDesc, alternates: alternates(lang, "/treatments") };
}

export default async function Treatments({ params }: PageProps<"/[lang]/treatments">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = await getDictionary(lang);
  const t = d.tr;
  const list = await activeTreatments();
  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <h1 className="text-4xl md:text-5xl">{t.title}</h1>
      <p className="mt-3 text-lg text-muted">{t.lead}</p>
      <ul className="mt-8 grid gap-4 md:grid-cols-2">
        {list.map((x) => (
          <li key={x.id} className="card" data-testid="treatment">
            <span className="chip">{d.cat[x.category]}</span>
            <h2 className="mt-2 text-2xl">{pick(x, "name", lang)}</h2>
            <p className="mt-1 text-muted">{pick(x, "desc", lang)}</p>
            <p className="mt-3 font-bold">{t.priceRange.replace("{min}", formatPrice(x.minCents, lang)).replace("{max}", formatPrice(x.maxCents, lang))} · <span className="font-normal text-muted">{t.minutes.replace("{n}", String(x.minutes))}</span></p>
            <p className="mt-1 text-xs text-muted">{d.cat.rule[x.category]}</p>
          </li>
        ))}
      </ul>
      <section className="card mt-12" aria-labelledby="calc">
        <h2 id="calc" className="text-3xl">{t.calcTitle}</h2>
        <p className="mt-1 text-sm text-muted">{t.calcLead}</p>
        <div className="mt-4"><Calculator lang={lang} t={t} treatments={list.map((x) => ({ id: x.id, label: pick(x, "name", lang), category: x.category, minCents: x.minCents, maxCents: x.maxCents }))} /></div>
      </section>
      <Link href={`/${lang}/appointment`} className="btn mt-8">{d.nav.appointment}</Link>
    </div>
  );
}
