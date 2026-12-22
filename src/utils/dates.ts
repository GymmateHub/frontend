/** `joinDate` is a bare date (yyyy-MM-dd): parse it as local time so it can't render a day early. */
export function formatJoinDate(joinDate: string | null | undefined): string {
  if (!joinDate) return "—";
  const [y, m, d] = joinDate.split("-").map(Number);
  const date = new Date(y, (m ?? 1) - 1, d ?? 1);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
}
