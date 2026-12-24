import { useState } from "react";
import { format, parseISO } from "date-fns";
import PageMeta from "../../components/common/PageMeta";
import SessionBookings from "../../components/bookings/SessionBookings";
import TrainerSessionActions from "../../components/classes/TrainerSessionActions";
import { Modal } from "../../components/ui/modal";
import { useActiveGym } from "../../features/gyms/useActiveGym";
import type { ClassScheduleResponse } from "../../features/classes/classes.api";
import { useClassesById, useClassSchedules, useMySchedules } from "../../features/classes/classes.hooks";

const cardClass = "rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]";
const quietButton =
  "rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/[0.03]";

/** Session times are the gym's wall-clock time without a zone, so they compare as text. */
const wallClockNow = () => format(new Date(), "yyyy-MM-dd'T'HH:mm:ss");
const dayOf = (s: ClassScheduleResponse) => format(parseISO(s.startTime), "EEE d MMM");
const timeOf = (s: ClassScheduleResponse) =>
  `${format(parseISO(s.startTime), "HH:mm")} – ${format(parseISO(s.endTime), "HH:mm")}`;
const overlap = (a: ClassScheduleResponse, b: ClassScheduleResponse) => a.startTime < b.endTime && b.startTime < a.endTime;

/** What a trainer teaches, who is coming, and the sessions still without a trainer. */
export default function MyClassesPage() {
  const { gyms, gymId, isLoading: gymsLoading } = useActiveGym();
  const [pickedGymId, setPickedGymId] = useState("");
  const freeGymId = pickedGymId || gymId;
  const mine = useMySchedules();
  const timetable = useClassSchedules(freeGymId);
  const classes = useClassesById(gyms.map((g) => g.id));
  const [openId, setOpenId] = useState<string | null>(null);

  const now = wallClockNow();
  const live = (mine.data ?? []).filter((s) => s.status !== "CANCELLED");
  const upcoming = live.filter((s) => s.endTime > now);
  const recent = live.filter((s) => s.endTime <= now).reverse();
  const free = (timetable.data ?? []).filter((s) => !s.trainerId && s.status === "SCHEDULED" && s.startTime > now);

  const className = (s: ClassScheduleResponse) => classes.get(s.classId)?.name ?? "Class";
  const gymName = (s: ClassScheduleResponse) => (gyms.length > 1 ? gyms.find((g) => g.id === s.gymId)?.name : undefined);
  const capacity = (s: ClassScheduleResponse) => s.capacityOverride ?? classes.get(s.classId)?.capacity ?? null;
  const label = (s: ClassScheduleResponse) => `${className(s)}, ${dayOf(s)} ${format(parseISO(s.startTime), "HH:mm")}`;
  const booked = (s: ClassScheduleResponse) =>
    capacity(s) === null ? `${s.bookedCount ?? 0} booked` : `${s.bookedCount ?? 0} of ${capacity(s)} booked`;
  const opened = live.find((s) => s.id === openId);

  const row = (s: ClassScheduleResponse, actions: React.ReactNode) => (
    <li key={s.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
      <div className="flex min-w-0 items-center gap-5">
        <div className="w-28 shrink-0">
          <p className="text-sm font-semibold text-gray-800 dark:text-white/90">{dayOf(s)}</p>
          <p className="text-sm tabular-nums text-gray-500 dark:text-gray-400">{timeOf(s)}</p>
        </div>
        <div className="min-w-0">
          <p className="truncate font-medium text-gray-800 dark:text-white/90">{className(s)}</p>
          <p className="text-sm text-gray-500 dark:text-gray-400">{[booked(s), gymName(s)].filter(Boolean).join(" · ")}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">{actions}</div>
    </li>
  );

  const bookingsButton = (s: ClassScheduleResponse) => (
    <button type="button" className={quietButton} aria-label={`Bookings for ${label(s)}`} onClick={() => setOpenId(s.id)}>
      Bookings
    </button>
  );

  const list = (rows: React.ReactNode[], empty: string, query: { isLoading: boolean; isError: boolean; error?: Error | null }) => {
    if (query.isLoading || gymsLoading) {
      return <div role="status" aria-label="Loading" className={`${cardClass} h-24 animate-pulse`} />;
    }
    if (query.isError) {
      return (
        <p role="alert" className={`${cardClass} p-5 text-sm text-error-600 dark:text-error-400`}>
          {query.error?.message || "Couldn't load the classes."}
        </p>
      );
    }
    if (rows.length === 0) return <p className={`${cardClass} p-5 text-sm text-gray-500 dark:text-gray-400`}>{empty}</p>;
    return <ul className={`${cardClass} divide-y divide-gray-100 dark:divide-gray-800`}>{rows}</ul>;
  };

  return (
    <>
      <PageMeta title="My Classes | GymMateHub" description="The class sessions you teach, and free ones to take" />
      <div className="space-y-8">
        <h1 className="text-2xl font-bold text-gray-800 dark:text-white/90">My Classes</h1>

        <section aria-labelledby="my-upcoming" className="space-y-3">
          <h2 id="my-upcoming" className="text-lg font-semibold text-gray-800 dark:text-white/90">Coming up</h2>
          {list(
            upcoming.map((s) =>
              row(
                s,
                <>
                  {bookingsButton(s)}
                  {s.startTime > now && <TrainerSessionActions sessionId={s.id} label={label(s)} isMine />}
                </>
              )
            ),
            "You have no classes coming up. Take a free one below, or ask a manager to give you one.",
            mine
          )}
        </section>

        <section aria-labelledby="free-sessions" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="free-sessions" className="text-lg font-semibold text-gray-800 dark:text-white/90">Free to take</h2>
            {gyms.length > 1 && (
              <select
                aria-label="Gym"
                value={freeGymId}
                onChange={(e) => setPickedGymId(e.target.value)}
                className="h-10 rounded-lg border border-gray-300 bg-white px-3 text-sm text-gray-800 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white"
              >
                {gyms.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            )}
          </div>
          {list(
            free.map((s) => {
              const clash = upcoming.find((m) => overlap(m, s));
              return row(
                s,
                clash ? (
                  <span className="text-sm text-gray-500 dark:text-gray-400">Clashes with your {label(clash)}</span>
                ) : (
                  <TrainerSessionActions sessionId={s.id} label={label(s)} isMine={false} />
                )
              );
            }),
            "Every class here has a trainer.",
            timetable
          )}
        </section>

        {recent.length > 0 && (
          <section aria-labelledby="my-recent" className="space-y-3">
            <h2 id="my-recent" className="text-lg font-semibold text-gray-800 dark:text-white/90">Last 7 days</h2>
            {list(recent.map((s) => row(s, bookingsButton(s))), "", mine)}
          </section>
        )}
      </div>

      <Modal isOpen={!!opened} onClose={() => setOpenId(null)} className="max-w-[600px] p-6 lg:p-8">
        {opened && (
          <div className="custom-scrollbar max-h-[80vh] overflow-y-auto">
            <h3 className="pr-12 text-xl font-semibold text-gray-800 dark:text-white/90">{className(opened)}</h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{dayOf(opened)}, {timeOf(opened)}</p>
            <SessionBookings key={opened.id} gymId={opened.gymId ?? gymId} scheduleId={opened.id} session={opened} capacity={capacity(opened)} />
          </div>
        )}
      </Modal>
    </>
  );
}
