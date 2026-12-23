import { useState } from "react";
import { useClaimSchedule, useHandBackSchedule } from "../../features/classes/classes.hooks";

const primary =
  "rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50";
const secondary =
  "rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/[0.03]";

interface Props {
  sessionId: string;
  /** What screen readers call the session, e.g. "Spin, Thu 24 Dec 18:00". */
  label: string;
  isMine: boolean;
}

/** A trainer takes a free session, or hands back one of theirs. The server decides: it knows the gym's time. */
export default function TrainerSessionActions({ sessionId, label, isMine }: Props) {
  const claim = useClaimSchedule();
  const handBack = useHandBackSchedule();
  const [confirming, setConfirming] = useState(false);

  if (!isMine) {
    return (
      <button type="button" className={primary} disabled={claim.isPending} aria-label={`Take ${label}`} onClick={() => claim.mutate(sessionId)}>
        {claim.isPending ? "Taking…" : "Take this class"}
      </button>
    );
  }
  if (!confirming) {
    return (
      <button type="button" className={secondary} aria-label={`Hand back ${label}`} onClick={() => setConfirming(true)}>
        Hand back
      </button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-gray-600 dark:text-gray-300">Another trainer can then take it.</span>
      <button
        type="button"
        className={`${secondary} text-error-600 dark:text-error-400`}
        disabled={handBack.isPending}
        onClick={() => handBack.mutate(sessionId, { onSettled: () => setConfirming(false) })}
      >
        {handBack.isPending ? "Handing back…" : "Yes, hand it back"}
      </button>
      <button type="button" className={secondary} disabled={handBack.isPending} onClick={() => setConfirming(false)}>
        Keep it
      </button>
    </div>
  );
}
