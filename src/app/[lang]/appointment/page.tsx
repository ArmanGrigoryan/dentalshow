import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary, hasLocale } from "../dictionaries";
import { AppointmentForm } from "./AppointmentForm";
import { activeDentists, activeTreatments } from "@/lib/clinic";
import { alternates, pick } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/[lang]/appointment">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const d = await getDictionary(lang);
  return { title: d.meta.appointmentTitle, description: d.meta.appointmentDesc, alternates: alternates(lang, "/appointment") };
}

export default async function Appointment({ params }: PageProps<"/[lang]/appointment">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const d = await getDictionary(lang);
  const [treatments, dentists] = await Promise.all([activeTreatments(), activeDentists()]);
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-4xl md:text-5xl">{d.ap.title}</h1>
      <p className="mt-3 text-lg text-muted">{d.ap.lead}</p>
      <div className="mt-8">
        <AppointmentForm
          lang={lang} t={d.ap} errors={d.aperr} dayNames={d.day}
          treatments={treatments.map((x) => ({ id: x.id, label: pick(x, "name", lang) }))}
          dentists={dentists.filter((x) => x.accepting).map((x) => ({ id: x.id, label: x.name, weekdays: x.weekdays }))}
        />
      </div>
    </div>
  );
}
