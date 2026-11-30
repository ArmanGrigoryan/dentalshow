import type { Role } from "@/lib/session";

/** The one project-specific file of the shell: brand, public navigation and the admin menu per role. */
export const brand = { name: "Smile Studio", initial: "S", tagline: "Dental clinic · Mechelen" };

export const publicNav: { path: string; key: string }[] = [
  { path: "/treatments", key: "treatments" },
  { path: "/team", key: "team" },
  { path: "/appointment", key: "appointment" },
  { path: "/contact", key: "contact" },
];

export function adminItems(role: Role): [string, string][] {
  const base: [string, string][] = [["", "dashboard"], ["/requests", "requests"], ["/messages", "messages"]];
  if (role === "OWNER") return [...base, ["/treatments", "treatments"], ["/dentists", "dentists"], ["/closures", "closures"], ["/activity", "activity"]];
  return base;
}
