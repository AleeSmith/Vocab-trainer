// Qeydiyyatda seçilən rol. Hamı tələbə kimi yaranır; müəllim və kurs mərkəzi üçün adminə müraciət gedir
export const ROLES = [["student", "Tələbə"], ["teacher", "Müəllim"], ["center", "Kurs mərkəzi"]] as const;
export type SignupRole = (typeof ROLES)[number][0];
export const INFO_MAX = 300;

// Admin paneldə «Rəylər»ə düşən mətn; tələbə üçün müraciət yoxdur
export function roleRequest(role: unknown, name: string, email: string, info: unknown): string | null {
  if (role !== "teacher" && role !== "center") return null;
  const title = role === "teacher" ? "Müəllim müraciəti" : "Kurs mərkəzi";
  const note = String(info ?? "").replaceAll("\0", "").trim().slice(0, INFO_MAX);
  return `${title}: ${name} (${email})${note ? ` — ${note}` : ""}`;
}
