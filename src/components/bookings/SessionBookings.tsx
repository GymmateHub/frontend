import { useState } from "react";
import { Link } from "react-router";
import { QrCode } from "lucide-react";
import { useMembers } from "@/features/members/members.hooks";
import type { MemberResponse } from "@/features/members/members.api";
import {
  attendancePhase,
  holdsPlace,
  useCancelBooking,
  useCheckInBooking,
  useCheckOutBooking,
  useCreateBooking,
  useMarkNoShow,
  useSessionBookings,
  type BookingResponse,
  type SessionTimes,
} from "@/features/bookings";

const MAX_MATCHES = 5;

const buttonClass =
  "rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/[0.03]";

const statusLabel = (b: BookingResponse) => {
  if (b.status === "COMPLETED") return "Attended";
  if (b.status === "NO_SHOW") return "Didn't come";
  return b.checkedInAt ? "Checked in" : "Booked";
};

const fullName = (m: MemberResponse) => [m.firstName, m.lastName].filter(Boolean).join(" ") || m.email;

interface Props {
  gymId: string;
  scheduleId: string;
  /** Null when the class has no limit. */
  capacity: number | null;
  /** When it is, for the check-in code and marking who didn't come. */
  session?: SessionTimes;
  /** Show who is booked without changing anything: a trainer looking at someone else's session. */
  readOnly?: boolean;
}

/** Who is booked on a session, with check-in, cancelling and booking a member at the desk. */
export default function SessionBookings({ gymId, scheduleId, capacity, session, readOnly = false }: Props) {
  const { data = [], isLoading, isError } = useSessionBookings(scheduleId);
  const { data: members = [] } = useMembers();
  const createBooking = useCreateBooking();
  const cancelBooking = useCancelBooking();
  const checkIn = useCheckInBooking();
  const checkOut = useCheckOutBooking();
  const markNoShow = useMarkNoShow();
  const [search, setSearch] = useState("");
  const [cancelling, setCancelling] = useState<string | null>(null);

  const bookings = data.filter(holdsPlace);
  const memberById = new Map(members.map((m) => [m.id, m]));
  const booked = new Set(bookings.map((b) => b.memberId));
  const isFull = capacity !== null && bookings.length >= capacity;
  const busy = createBooking.isPending || cancelBooking.isPending || checkIn.isPending || checkOut.isPending || markNoShow.isPending;
  const phase = attendancePhase(session);
  const hasStarted = phase === "started" || phase === "over";

  const query = search.trim().toLowerCase();
  const matches = query
    ? members
        .filter((m) => !booked.has(m.id) && `${fullName(m)} ${m.email}`.toLowerCase().includes(query))
        .slice(0, MAX_MATCHES)
    : [];

  const action = (text: string, label: string, onClick: () => void, className = buttonClass) => (
    <button key={text} type="button" disabled={busy} aria-label={label} className={className} onClick={onClick}>
      {text}
    </button>
  );

  const actionsFor = (b: BookingResponse, name: string) => {
    const checkInButton = action("Check in", `Check in ${name}`, () => checkIn.mutate(b.id));
    // Also undoes a check-in made by mistake.
    const noShowButton = hasStarted && action("Didn't come", `${name} didn't come`, () => markNoShow.mutate(b.id));
    if (b.status === "NO_SHOW") return phase && checkInButton;
    if (b.status === "COMPLETED") return noShowButton;
    if (b.status !== "CONFIRMED") return null;
    if (b.checkedInAt) {
      return [action("Check out", `Check out ${name}`, () => checkOut.mutate(b.id)), noShowButton];
    }
    if (cancelling === b.id) {
      return [
        action(
          "Yes, cancel it",
          "Yes, cancel it",
          () => cancelBooking.mutate(b.id, { onSettled: () => setCancelling(null) }),
          `${buttonClass} text-error-600 dark:text-error-400`,
        ),
        action("Keep", "Keep", () => setCancelling(null)),
      ];
    }
    return [checkInButton, noShowButton || action("Cancel", `Cancel ${name}'s booking`, () => setCancelling(b.id))];
  };

  return (
    <section aria-label="Bookings" className="mt-8 border-t border-gray-200 pt-6 dark:border-gray-800">
      <div className="flex items-baseline justify-between">
        <h6 className="text-sm font-semibold text-gray-800 dark:text-white/90">Bookings</h6>
        <span className="text-sm text-gray-500 dark:text-gray-400">
          {capacity === null ? `${bookings.length} booked` : `${bookings.length} of ${capacity} booked`}
          {isFull && " · Full"}
        </span>
      </div>

      {!readOnly && (phase === "open" || phase === "started") && (
        <Link
          to={`/class-check-in/${scheduleId}`}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-600"
        >
          <QrCode className="h-4 w-4" aria-hidden />
          Show check-in code
        </Link>
      )}

      {isLoading ? (
        <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">Loading bookings…</p>
      ) : isError ? (
        <p role="alert" className="mt-3 text-sm text-error-600 dark:text-error-400">
          Couldn't load the bookings. Close this and try again.
        </p>
      ) : bookings.length === 0 ? (
        <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">Nobody has booked yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-gray-100 dark:divide-gray-800">
          {bookings.map((b) => {
            const member = memberById.get(b.memberId);
            const name = member ? fullName(member) : "Member";
            return (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-gray-800 dark:text-white/90">{name}</p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{statusLabel(b)}</p>
                </div>
                {!readOnly && <div className="flex items-center gap-2">{actionsFor(b, name)}</div>}
              </li>
            );
          })}
        </ul>
      )}

      {!readOnly && !isLoading && !isError && !isFull && (
        <div className="mt-4">
          <label htmlFor="book-member" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">
            Book a member
          </label>
          <input
            id="book-member"
            type="search"
            autoComplete="off"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email"
            className="h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 placeholder:text-gray-400 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
          />
          {query && matches.length === 0 && (
            <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">No other members match.</p>
          )}
          <ul>
            {matches.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-2 py-2">
                <span className="min-w-0 truncate text-sm text-gray-800 dark:text-white/90">
                  {fullName(m)} <span className="text-gray-500 dark:text-gray-400">{m.email}</span>
                </span>
                <button
                  type="button"
                  disabled={busy}
                  aria-label={`Book ${fullName(m)}`}
                  className={buttonClass}
                  onClick={() =>
                    createBooking.mutate({ gymId, memberId: m.id, scheduleId }, { onSuccess: () => setSearch("") })
                  }
                >
                  Book
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
