import { format, parseISO } from "date-fns";
import { Star } from "lucide-react";
import PageMeta from "../../components/common/PageMeta";
import { useAuth } from "../../auth/auth.store";
import { hasPermission, PERMISSIONS } from "../../auth/permissions";
import { trainerName, useTeamTrainers } from "../../features/classes/classes.hooks";
import { useActiveGym } from "../../features/gyms/useActiveGym";
import type { StaffReview } from "../../features/reviews/reviews.api";
import { useRatings, useSetCommentsHidden, useStaffReviews } from "../../features/reviews/reviews.hooks";

const card = "rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]";
const muted = "text-sm text-gray-500 dark:text-gray-400";
const button =
  "rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/[0.03]";

function Stars({ rating }: { rating: number }) {
  return (
    <span role="img" aria-label={`${rating} out of 5 stars`} className="inline-flex gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          aria-hidden
          className={`h-4 w-4 ${i <= rating ? "fill-warning-500 text-warning-500" : "text-gray-300 dark:text-gray-600"}`}
        />
      ))}
    </span>
  );
}

function Average({ label, average, count }: { label: string; average: number; count: number }) {
  return (
    <li className={card}>
      <p className={`${muted} truncate`}>{label}</p>
      <p className="mt-1 flex items-center gap-2 text-xl font-semibold tabular-nums text-gray-800 dark:text-white/90">
        <Star aria-hidden className="h-5 w-5 fill-warning-500 text-warning-500" />
        {average.toFixed(1)}
        <span className={`${muted} font-normal`}>{count === 1 ? "1 rating" : `${count} ratings`}</span>
      </p>
    </li>
  );
}

/** What members said about the classes they attended. Owners can hide comments. */
export default function ReviewsPage() {
  const { user } = useAuth();
  const { gymId } = useActiveGym();
  const { data: ratings } = useRatings(gymId);
  const { data: trainers = [], isSuccess: trainersLoaded } = useTeamTrainers();
  const { data, isLoading, isError, error, hasNextPage, fetchNextPage, isFetchingNextPage } = useStaffReviews(gymId);
  const setHidden = useSetCommentsHidden();
  const canHide = hasPermission(user, PERMISSIONS.STAFF_MANAGE);

  const names = new Map(trainers.map((t) => [t.id, trainerName(t)]));
  const nameOf = (id: string | null) => (id && names.get(id)) || (trainersLoaded ? "Former trainer" : "Trainer");
  // A review written between two pages moves the rest down, so one can come twice.
  const reviews = [...new Map(data?.pages.flatMap((p) => p.reviews).map((r) => [r.id, r])).values()];

  const part = (who: string, rating: number, comment: string | null) => (
    <div>
      <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-gray-800 dark:text-white/90">
        {who} <Stars rating={rating} />
      </p>
      {comment && <p className="mt-1 whitespace-pre-line break-words text-sm text-gray-700 dark:text-gray-300">{comment}</p>}
    </div>
  );

  const item = (r: StaffReview) => (
    <li key={r.id} className={card}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-medium text-gray-800 dark:text-white/90">{r.memberName || "Former member"}</p>
          <p className={muted}>
            {[r.className ?? "Class", r.classStartTime && format(parseISO(r.classStartTime), "EEE d MMM yyyy, HH:mm")]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        {(r.gymComment || r.trainerComment) && (
          <div className="flex items-center gap-3">
            {r.commentsHidden && <span className={muted}>Hidden from members</span>}
            {canHide && (
              <button
                type="button"
                className={button}
                disabled={setHidden.isPending}
                aria-label={`${r.commentsHidden ? "Show" : "Hide"} ${r.memberName || "former member"}'s comments`}
                onClick={() => setHidden.mutate({ id: r.id, hidden: !r.commentsHidden })}
              >
                {r.commentsHidden ? "Show comments" : "Hide comments"}
              </button>
            )}
          </div>
        )}
      </div>
      <div className="mt-4 space-y-3">
        {r.trainerRating !== null && part(nameOf(r.trainerId), r.trainerRating, r.trainerComment)}
        {part("The gym", r.gymRating, r.gymComment)}
      </div>
    </li>
  );

  return (
    <>
      <PageMeta title="Reviews | GymMateHub" description="What members said about the classes they attended" />
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-gray-800 dark:text-white/90">Reviews</h1>
        <p className={`mt-1 ${muted}`}>
          Members can review a class once they've been checked in and it's over. In the app, others see their first name
          only. {canHide && "Hiding a review's comments keeps its stars in the average."}
        </p>
      </div>

      {!!ratings?.gym.count && (
        <ul className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Average label="The gym" {...ratings.gym} />
          {ratings.trainers.map((t) => (
            <Average key={t.trainerId} label={nameOf(t.trainerId)} average={t.average} count={t.count} />
          ))}
        </ul>
      )}

      {isLoading ? (
        <p className={muted}>Loading reviews…</p>
      ) : isError && reviews.length === 0 ? (
        <p role="alert" className="text-sm text-error-600 dark:text-error-400">
          Couldn't load the reviews: {error.message}
        </p>
      ) : reviews.length === 0 ? (
        <p className={`${card} ${muted}`}>No reviews yet. Check members in to their classes so they can leave one.</p>
      ) : (
        <ul className="space-y-4">{reviews.map(item)}</ul>
      )}
      {hasNextPage && (
        <button type="button" className={`mt-6 ${button}`} disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>
          {isFetchingNextPage ? "Loading…" : "Show more"}
        </button>
      )}
    </>
  );
}
