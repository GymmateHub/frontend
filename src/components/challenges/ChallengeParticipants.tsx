import { useMembers } from "@/features/members/members.hooks";
import type { ChallengeResponse } from "@/features/challenges/challenges.api";
import { useChallengeParticipants } from "@/features/challenges/challenges.hooks";

/** Who joined a challenge and how far each has got, most classes first. */
export default function ChallengeParticipants({ challenge }: { challenge: ChallengeResponse }) {
  const { data = [], isLoading, isError } = useChallengeParticipants(challenge.id);
  const { data: members = [], isLoading: membersLoading } = useMembers();

  if (isLoading || membersLoading) return <p className="mt-6 text-sm text-gray-500 dark:text-gray-400">Loading participants…</p>;
  if (isError) {
    return (
      <p role="alert" className="mt-6 text-sm text-error-600 dark:text-error-400">
        Couldn't load the participants. Close this and try again.
      </p>
    );
  }
  if (data.length === 0) return <p className="mt-6 text-sm text-gray-500 dark:text-gray-400">Nobody has joined yet.</p>;

  const names = new Map(members.map((m) => [m.id, [m.firstName, m.lastName].filter(Boolean).join(" ") || m.email]));
  return (
    <ul className="mt-6 divide-y divide-gray-100 border-t border-gray-100 dark:divide-gray-800 dark:border-gray-800">
      {data.map((p) => (
        <li key={p.memberId} className="flex items-center justify-between gap-4 py-3 text-sm">
          <span className="min-w-0 truncate font-medium text-gray-800 dark:text-white/90">
            {names.get(p.memberId) ?? "Former member"}
          </span>
          <span className="shrink-0 tabular-nums text-gray-500 dark:text-gray-400">
            {p.classesAttended} of {challenge.targetClasses} classes
            {p.completed && <strong className="ml-2 font-semibold text-success-600 dark:text-success-400">Completed</strong>}
          </span>
        </li>
      ))}
    </ul>
  );
}
