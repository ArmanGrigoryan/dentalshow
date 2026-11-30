import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "./dictionaries";
import { OpenBadge } from "@/components/OpenBadge";
import { activeDentists, activeTreatments, closureDates } from "@/lib/clinic";
import { alternates, formatPrice, pick } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const d = await getDictionary(lang);
  return { title: { absolute: d.meta.homeTitle }, description: d.meta.homeDesc, alternates: alternates(lang), openGraph: { title: d.meta.homeTitle, description: d.meta.homeDesc } };
}

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = await getDictionary(lang);
  const h = d.home;
  const [treatments, dentists, closures] = await Promise.all([activeTreatments(), activeDentists(), closureDates()]);
  const ld = { "@context": "https://schema.org", "@type": "Dentist", name: "Smile Studio (demo)", description: d.meta.homeDesc, areaServed: "Mechelen", openingHours: ["Mo-Fr 08:00-12:30", "Mo-Fr 13:30-18:00", "Sa 09:00-13:00"] };
  const day = (x: Date) => new Intl.DateTimeFormat(`${lang}-BE`, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(x);
  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <section className="hero-mint">
        <div className="relative mx-auto max-w-6xl px-4 py-16 md:py-24">
          <p className="eyebrow">{h.kicker}</p>
          <h1 className="mt-3 max-w-3xl text-5xl md:text-6xl">{h.title}</h1>
          <p className="mt-6 max-w-xl text-lg text-white/85">{h.lead}</p>
          <div className="mt-6"><OpenBadge lang={lang} d={d} /></div>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link href={`/${lang}/appointment`} className="btn btn-accent" data-testid="cta-appointment">{h.cta}</Link>
            <Link href={`/${lang}/treatments`} className="btn btn-ghost !border-white !text-white">{h.ctaPrices}</Link>
          </div>
        </div>
      </section>

      <section className="mx-auto mt-14 max-w-6xl px-4" aria-labelledby="why">
        <h2 id="why" className="sr-only">{h.title}</h2>
        <ul className="grid gap-4 md:grid-cols-3">
          {([["why1", "why1d"], ["why2", "why2d"], ["why3", "why3d"]] as const).map(([t, x]) => <li key={t} className="card"><h3 className="text-xl">{h[t]}</h3><p className="mt-2 text-sm text-muted">{h[x]}</p></li>)}
        </ul>
      </section>

      <section className="mx-auto mt-14 max-w-6xl px-4" aria-labelledby="tt">
        <h2 id="tt" className="text-3xl">{h.treatmentsTitle}</h2>
        <ul className="mt-4 grid gap-4 md:grid-cols-3">
          {treatments.slice(0, 3).map((t) => <li key={t.id} className="card"><h3 className="text-xl">{pick(t, "name", lang)}</h3><p className="mt-1 text-sm text-muted">{d.tr.priceRange.replace("{min}", formatPrice(t.minCents, lang)).replace("{max}", formatPrice(t.maxCents, lang))}</p></li>)}
        </ul>
      </section>

      <section className="mx-auto mt-14 max-w-6xl px-4" aria-labelledby="tmh">
        <h2 id="tmh" className="text-3xl">{h.teamTitle}</h2>
        <ul className="mt-4 grid gap-4 md:grid-cols-3">
          {dentists.map((x) => <li key={x.id} className="card"><h3 className="text-xl">{x.name}</h3><p className="mt-1 text-sm text-muted">{pick(x, "role", lang)}</p></li>)}
        </ul>
      </section>

      <section className="mx-auto my-14 max-w-6xl px-4" aria-labelledby="hrs">
        <div className="card">
          <h2 id="hrs" className="text-2xl">{d.open.hoursTitle}</h2>
          <p className="mt-2">{d.open.hoursMonFri}</p>
          <p>{d.open.hoursSat}</p>
          <p className="mt-1 text-sm text-muted">{d.open.hoursClosed}</p>
          {closures.length > 0 && <p className="mt-2 text-sm" data-testid="closures"><strong>{d.open.closures}:</strong> {closures.slice(0, 6).map(day).join(", ")}</p>}
        </div>
      </section>
    </div>
  );
}
