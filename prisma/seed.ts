import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL }) });
type T3 = [string, string, string];

const treatments: { name: T3; desc: T3; category: "PREVENTIVE" | "RESTORATIVE" | "ORTHO" | "COSMETIC"; min: number; max: number; minutes: number }[] = [
  { name: ["Check-up and cleaning", "Controle en reiniging", "Contrôle et nettoyage"], desc: ["A full check of teeth and gums with a professional clean.", "Een volledige controle van tanden en tandvlees met professionele reiniging.", "Un contrôle complet des dents et gencives avec nettoyage professionnel."], category: "PREVENTIVE", min: 45, max: 75, minutes: 30 },
  { name: ["Filling", "Vulling", "Plombage"], desc: ["Repair a cavity with a tooth-coloured filling.", "Een gaatje herstellen met een tandkleurige vulling.", "Réparer une carie avec un plombage de la couleur de la dent."], category: "RESTORATIVE", min: 90, max: 160, minutes: 45 },
  { name: ["Root canal treatment", "Wortelkanaalbehandeling", "Traitement de canal"], desc: ["Save an infected tooth by cleaning the root canals.", "Een ontstoken tand redden door de wortelkanalen te reinigen.", "Sauver une dent infectée en nettoyant les canaux."], category: "RESTORATIVE", min: 250, max: 450, minutes: 90 },
  { name: ["Braces for children", "Beugel voor kinderen", "Appareil dentaire pour enfants"], desc: ["Straighten teeth in growing children; price per year.", "Tanden rechtzetten bij kinderen in de groei; prijs per jaar.", "Redresser les dents des enfants en croissance ; prix par an."], category: "ORTHO", min: 900, max: 1500, minutes: 40 },
  { name: ["Teeth whitening", "Tanden bleken", "Blanchiment des dents"], desc: ["A brighter smile in one visit.", "Een stralendere glimlach in één bezoek.", "Un sourire plus éclatant en une visite."], category: "COSMETIC", min: 220, max: 320, minutes: 60 },
];
const dentists: { name: string; role: T3; bio: T3; weekdays: number[]; languages: string[]; accepting: boolean }[] = [
  { name: "Dr. Lien Peeters", role: ["Dentist, family care", "Tandarts, gezinszorg", "Dentiste, soins familiaux"], bio: ["Calm hands and a love for nervous children.", "Rustige handen en een hart voor angstige kinderen.", "Mains calmes et un faible pour les enfants anxieux."], weekdays: [1, 2, 4, 5], languages: ["en", "nl", "fr"], accepting: true },
  { name: "Dr. Omar Haddad", role: ["Dentist, endodontics", "Tandarts, endodontie", "Dentiste, endodontie"], bio: ["Root canals without drama.", "Wortelkanalen zonder drama.", "Des canaux sans drame."], weekdays: [2, 3, 5, 6], languages: ["en", "nl", "fr"], accepting: true },
  { name: "Dr. Sofie Maes", role: ["Orthodontist", "Orthodontist", "Orthodontiste"], bio: ["Straight teeth for every age.", "Rechte tanden voor elke leeftijd.", "Des dents droites à tout âge."], weekdays: [3, 4], languages: ["nl", "fr"], accepting: false },
];

async function main() {
  await db.activityLog.deleteMany();
  await db.message.deleteMany();
  await db.request.deleteMany();
  await db.closure.deleteMany();
  await db.dentist.deleteMany();
  await db.treatment.deleteMany();
  await db.user.deleteMany();

  const hash = await bcrypt.hash("demo1234", 10);
  await db.user.create({ data: { email: "owner@dentalshow.demo", name: "Demo Owner", passwordHash: hash, role: "OWNER" } });
  await db.user.create({ data: { email: "reception@dentalshow.demo", name: "Demo Receptionist", passwordHash: hash, role: "STAFF" } });
  const tr = [];
  for (const [i, t] of treatments.entries()) tr.push(await db.treatment.create({ data: { nameEn: t.name[0], nameNl: t.name[1], nameFr: t.name[2], descEn: t.desc[0], descNl: t.desc[1], descFr: t.desc[2], category: t.category, minCents: t.min * 100, maxCents: t.max * 100, minutes: t.minutes, position: i * 10 } }));
  const dn = [];
  for (const d of dentists) dn.push(await db.dentist.create({ data: { name: d.name, roleEn: d.role[0], roleNl: d.role[1], roleFr: d.role[2], bioEn: d.bio[0], bioNl: d.bio[1], bioFr: d.bio[2], weekdays: d.weekdays, languages: d.languages, accepting: d.accepting } }));

  const day = (n: number) => { const x = new Date(); x.setUTCHours(0, 0, 0, 0); x.setUTCDate(x.getUTCDate() + n); while (x.getUTCDay() === 0) x.setUTCDate(x.getUTCDate() + 1); return x; };
  await db.request.create({ data: { name: "Anna Verbeke", email: "anna@example.com", phone: "+32 470 12 34 56", treatmentId: tr[0].id, dentistId: dn[0].id, day: day(9), part: "MORNING", note: "First visit in years." } });
  await db.request.create({ data: { name: "Bram Claes", email: "bram@example.com", phone: "+32 470 98 76 54", treatmentId: tr[2].id, day: day(12), part: "AFTERNOON", status: "CONTACTED" } });
  console.log("Seeded.");
}

main().then(() => db.$disconnect()).catch(async (e) => { console.error(e); await db.$disconnect(); process.exit(1); });
