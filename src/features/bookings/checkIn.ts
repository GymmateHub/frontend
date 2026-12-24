import { SITE } from "@/config/site";
import type { ClassScheduleResponse } from "@/features/classes/classes.api";
import type { BookingResponse } from "./bookings.api";

/**
 * What the check-in code holds. The member app reads the session and code from it
 * (gymmate_mobile features/classes/domain/check_in_link.dart); a phone's own camera opens
 * the public page at that address.
 */
export function checkInLink(scheduleId: string, code: string): string {
  return `${SITE.url}/check-in/${encodeURIComponent(scheduleId)}?code=${encodeURIComponent(code)}`;
}

export type SessionTimes = Pick<ClassScheduleResponse, "startTime" | "endTime" | "checkInOpensAt">;

/**
 * Where a session is in its attendance. `null` on backends without check-in codes, which
 * can't record no-shows either.
 */
export function attendancePhase(session: SessionTimes | undefined, now = new Date()): "closed" | "open" | "started" | "over" | null {
  if (!session?.checkInOpensAt) return null;
  if (now >= new Date(session.endTime)) return "over";
  if (now >= new Date(session.startTime)) return "started";
  return now >= new Date(session.checkInOpensAt) ? "open" : "closed";
}

export const hasAttended = (b: BookingResponse) => !!b.checkedInAt && (b.status === "CONFIRMED" || b.status === "COMPLETED");

/** Bookings that hold a place; WAITLISTED only appears on old, closed rows. */
export const holdsPlace = (b: BookingResponse) => b.status !== "CANCELLED" && b.status !== "WAITLISTED";
