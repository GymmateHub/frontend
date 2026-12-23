import { useState } from "react";
import { useMembers } from "@/features/members/members.hooks";
import type { MemberResponse } from "@/features/members/members.api";
import {
  useCancelBooking,
  useCheckInBooking,
  useCheckOutBooking,
  useCreateBooking,
  useSessionBookings,
  type BookingResponse,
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
  /** Show who is booked without changing anything: a trainer looking at someone else's session. */
  readOnly?: boolean;
}

/** Who is booked on a session, with check-in, cancelling and booking a member at the desk. */
export default function SessionBookings({ gymId, scheduleId, capacity, readOnly = false }: Props) {
  const { data = [], isLoading, isError } = useSessionBookings(scheduleId);
  const { data: members = [] } = useMembers();
  const createBooking = useCreateBooking();
  const cancelBooking = useCancelBooking();
  const checkIn = useCheckInBooking();
  const checkOut = useCheckOutBooking();
  const [search, setSearch] = useState("");
  const [cancelling, setCancelling] = useState<string | null>(null);

  const bookings = data.filter((b) => b.status !== "CANCELLED" && b.status !== "WAITLISTED");
  const memberById = new Map(members.map((m) => [m.id, m]));
  const booked = new Set(bookings.map((b) => b.memberId));
  const isFull = capacity !== null && bookings.length >= capacity;
  const busy = createBooking.isPending || cancelBooking.isPending || checkIn.isPending || checkOut.isPending;

  const query = search.trim().toLowerCase();
  const matches = query
    ? members
        .filter((m) => !booked.has(m.id) && `${fullName(m)} ${m.email}`.toLowerCase().includes(query))
        .slice(0, MAX_MATCHES)
    : [];

  return (
    <section aria-label="Bookings" className="mt-8 border-t border-gray-200 pt-6 dark:border-gray-800">
      <div className="flex items-baseline justify-between">
        <h6 className="text-sm font-semibold text-gray-800 dark:text-white/90">Bookings</h6>
        <span className="text-sm text-gray-500 dark:text-gray-400">
          {capacity === null ? `${bookings.length} booked` : `${bookings.length} of ${capacity} booked`}
          {isFull && " · Full"}
        </span>
      </div>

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
                {!readOnly && b.status === "CONFIRMED" && (
                  <div className="flex items-center gap-2">
                    {cancelling === b.id ? (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          className={`${buttonClass} text-error-600 dark:text-error-400`}
                          onClick={() => cancelBooking.mutate(b.id, { onSettled: () => setCancelling(null) })}
                        >
                          Yes, cancel it
                        </button>
                        <button type="button" className={buttonClass} onClick={() => setCancelling(null)}>
                          Keep
                        </button>
                      </>
                    ) : (
                      <>
                        {b.checkedInAt ? (
                          <button
                            type="button"
                            disabled={busy}
                            aria-label={`Check out ${name}`}
                            className={buttonClass}
                            onClick={() => checkOut.mutate(b.id)}
                          >
                            Check out
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              aria-label={`Check in ${name}`}
                              className={buttonClass}
                              onClick={() => checkIn.mutate(b.id)}
                            >
                              Check in
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              aria-label={`Cancel ${name}'s booking`}
                              className={buttonClass}
                              onClick={() => setCancelling(b.id)}
                            >
                              Cancel
                            </button>
                          </>
                        )}
                      </>
                    )}
                  </div>
                )}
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
