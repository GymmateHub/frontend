import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { format, parseISO } from "date-fns";
import { QRCodeSVG } from "qrcode.react";
import { X } from "lucide-react";
import PageMeta from "../../components/common/PageMeta";
import { MEMBER_APP_NAME } from "../../config/memberApp";
import { checkInLink, hasAttended, holdsPlace, useCheckInCodes, useSessionBookings } from "../../features/bookings";
import { useClass, useClassSchedule } from "../../features/classes/classes.hooks";
import { useScreenAwake } from "../../hooks/useScreenAwake";

const COUNT_EVERY = 30_000;

/** /class-check-in/<session>: the code members scan to check in, for a screen at the desk or the trainer's phone. */
export default function ClassCheckInPage() {
  const { scheduleId = "" } = useParams();
  const navigate = useNavigate();
  const session = useClassSchedule(scheduleId).data;
  const gymClass = useClass(session?.classId ?? "").data;
  const codes = useCheckInCodes(scheduleId);
  const bookings = (useSessionBookings(scheduleId, COUNT_EVERY).data ?? []).filter(holdsPlace);
  const now = useNow();
  useScreenAwake();

  const isOver = !!session && now >= parseISO(session.endTime).getTime();
  const current = isOver ? undefined : codes.data?.find((c) => c.endsAt > now);
  const problem = isOver ? "This class is over." : !current && codes.error ? codes.error.message : null;
  const title = gymClass?.name ?? "Class check-in";

  const close = () => (window.history.length > 1 ? navigate(-1) : navigate("/calendar"));

  return (
    <>
      <PageMeta title={`${title} | GymMateHub`} description="The code members scan to check in to this class" />
      <main className="relative flex min-h-screen flex-col items-center justify-center gap-6 bg-gray-50 px-6 py-16 text-center dark:bg-gray-900">
        <button
          type="button"
          onClick={close}
          aria-label="Close"
          className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/[0.06]"
        >
          <X className="h-6 w-6" aria-hidden />
        </button>

        <div>
          <h1 className="text-3xl font-bold text-gray-800 sm:text-4xl dark:text-white/90">{title}</h1>
          {session && (
            <p className="mt-2 text-lg tabular-nums text-gray-500 dark:text-gray-400">
              {format(parseISO(session.startTime), "EEE d MMM, HH:mm")} – {format(parseISO(session.endTime), "HH:mm")}
            </p>
          )}
        </div>

        {/* Always dark on white, in dark mode too, so every camera can read it. */}
        <div className="flex aspect-square w-[min(80vw,55vh)] items-center justify-center rounded-2xl border border-gray-200 bg-white p-2 dark:border-gray-700">
          {current ? (
            <QRCodeSVG
              value={checkInLink(scheduleId, current.code)}
              level="M"
              marginSize={4}
              bgColor="#FFFFFF"
              fgColor="#101828"
              role="img"
              aria-label="Check-in code"
              className="h-full w-full"
            />
          ) : problem ? (
            <div role="alert" className="p-6">
              <p className="text-lg font-medium text-gray-800">{problem}</p>
              {!isOver && (
                <button type="button" onClick={() => codes.refetch()} className="mt-4 text-sm font-medium text-brand-600 underline">
                  Try again
                </button>
              )}
            </div>
          ) : (
            <div role="status" aria-label="Loading" className="h-full w-full animate-pulse rounded-xl bg-gray-100" />
          )}
        </div>

        <div>
          <p className="text-lg text-gray-700 dark:text-gray-300">
            In the {MEMBER_APP_NAME} app, open your class, tap <strong className="font-semibold">Check in</strong> and scan
          </p>
          <p className="mt-3 text-xl font-semibold tabular-nums text-gray-800 dark:text-white/90">
            {bookings.filter(hasAttended).length} of {bookings.length} checked in
          </p>
        </div>
      </main>
    </>
  );
}

function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
