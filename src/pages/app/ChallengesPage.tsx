import { useState } from "react";
import { addDays, format, parseISO } from "date-fns";
import { Trophy, Plus, Calendar, Target, Award, Users, X } from "lucide-react";
import PageMeta from "../../components/common/PageMeta";
import { Modal } from "../../components/ui/modal";
import { useModal } from "../../hooks/useModal";
import { useActiveGym } from "../../features/gyms/useActiveGym";
import ChallengeParticipants from "../../components/challenges/ChallengeParticipants";
import type { ChallengeResponse, ChallengeStatus } from "../../features/challenges/challenges.api";
import {
  useChallenges,
  useCreateChallenge,
  useDeleteChallenge,
  useUpdateChallenge,
} from "../../features/challenges/challenges.hooks";
import {
  loadChallenges,
  saveChallenges,
  validateChallengeDates,
  type LocalChallenge,
} from "../../utils/challengesStore";

const inputClass =
  "h-11 w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 shadow-theme-xs placeholder:text-gray-400 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:placeholder:text-white/30 dark:focus:border-brand-800";

const buttonClass =
  "rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/[0.03]";

const CATEGORIES: Record<string, string> = {
  Consistency: "Consistency",
  Endurance: "Endurance",
  Strength: "Strength",
  "Weight Loss": "Weight Loss",
  Classes: "Class Attendance",
};
const STATUS_LABEL: Record<ChallengeStatus, string> = { UPCOMING: "Upcoming", ACTIVE: "Running", ENDED: "Ended" };

const isoDay = (date: Date) => format(date, "yyyy-MM-dd");
const showDay = (iso: string) => format(parseISO(iso), "EEE d MMM yyyy");

const blankForm = () => ({
  title: "",
  description: "",
  category: "Consistency",
  targetClasses: "",
  startDate: isoDay(new Date()),
  endDate: isoDay(addDays(new Date(), 30)),
  points: "250",
});

export default function ChallengesPage() {
  const { gymId, isLoading: gymLoading } = useActiveGym();
  // Keyed remount re-reads storage when the active gym resolves or changes.
  return gymLoading ? null : <ChallengesView key={gymId} gymId={gymId} />;
}

function ChallengesView({ gymId }: { gymId: string }) {
  const { data: challenges = [], isLoading, isError, error } = useChallenges(gymId);
  const createChallenge = useCreateChallenge();
  const updateChallenge = useUpdateChallenge();
  const deleteChallenge = useDeleteChallenge();
  const { isOpen, openModal, closeModal } = useModal();

  const [local, setLocal] = useState<LocalChallenge[]>(() => loadChallenges(gymId));
  const [form, setForm] = useState(blankForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [editing, setEditing] = useState<ChallengeResponse | null>(null);
  /** The browser-only challenge the form is publishing. */
  const [publishing, setPublishing] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [participantsOf, setParticipantsOf] = useState<ChallengeResponse | null>(null);
  const busy = createChallenge.isPending || updateChallenge.isPending || deleteChallenge.isPending;

  const openForm = (values: Partial<ReturnType<typeof blankForm>> = {}, from: { editing?: ChallengeResponse; publishing?: string } = {}) => {
    setForm({ ...blankForm(), ...values });
    setEditing(from.editing ?? null);
    setPublishing(from.publishing ?? null);
    setConfirmDelete(false);
    setFormError(null);
    openModal();
  };

  const openEdit = (c: ChallengeResponse) =>
    openForm(
      {
        title: c.title,
        description: c.description ?? "",
        category: c.category ?? "",
        targetClasses: String(c.targetClasses),
        startDate: c.startDate,
        endDate: c.endDate,
        points: String(c.points),
      },
      { editing: c }
    );

  // The old target was free text ("20 Workouts", "5 km"), so staff enter the number of classes.
  const openPublish = (c: LocalChallenge) =>
    openForm(
      {
        title: c.title,
        description: c.description,
        category: c.category,
        points: String(c.points),
        ...(c.endDate >= isoDay(new Date()) && { startDate: c.startDate, endDate: c.endDate }),
      },
      { publishing: c.id }
    );

  const removeLocal = (id: string) => {
    const next = local.filter((c) => c.id !== id);
    if (saveChallenges(gymId, next)) setLocal(next);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetClasses = Number(form.targetClasses);
    const points = Number(form.points || 0);
    const problem = !form.title.trim()
      ? "Give the challenge a title."
      : !Number.isInteger(targetClasses) || targetClasses < 1 || targetClasses > 1000
        ? "The target must be between 1 and 1,000 classes."
        : !Number.isInteger(points) || points < 0 || points > 1_000_000
          ? "Reward points must be a whole number up to 1,000,000."
          : validateChallengeDates(form.startDate, form.endDate);
    if (problem) {
      setFormError(problem);
      return;
    }

    const data = {
      title: form.title.trim(),
      description: form.description.trim() || undefined,
      category: form.category || undefined,
      targetClasses,
      startDate: form.startDate,
      endDate: form.endDate,
      points,
    };
    setFormError(null);
    const callbacks = {
      onSuccess: () => {
        if (publishing) removeLocal(publishing);
        closeModal();
      },
      onError: (err: Error) => setFormError(err.message),
    };
    if (editing) updateChallenge.mutate({ id: editing.id, data }, callbacks);
    else createChallenge.mutate({ gymId, data }, callbacks);
  };

  const handleDelete = () => {
    if (!editing) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    deleteChallenge.mutate(editing.id, { onSuccess: closeModal, onError: (err) => setFormError(err.message) });
  };

  return (
    <>
      <PageMeta title="Challenges | GymMateHub" description="Manage fitness challenges and competitions" />

      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-800 dark:text-white/90">Challenges</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Set a number of classes to attend; progress is counted from check-ins
            </p>
          </div>
          <button
            onClick={() => openForm()}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-brand-500 hover:bg-brand-600 text-white text-sm font-medium transition-colors shadow-sm"
          >
            <Plus className="h-4 w-4" />
            Create Challenge
          </button>
        </div>

        {local.length > 0 && (
          <section
            aria-labelledby="local-challenges"
            className="rounded-2xl border border-blue-100 bg-blue-50 p-5 dark:border-blue-500/20 dark:bg-blue-500/10"
          >
            <h2 id="local-challenges" className="text-sm font-semibold text-blue-900 dark:text-blue-200">
              Only in this browser
            </h2>
            <p className="mt-1 text-sm text-blue-800 dark:text-blue-300">
              Members can't see these. Publish them with a number of classes to attend, or remove them.
            </p>
            <ul className="mt-3 space-y-2">
              {local.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 text-sm text-gray-800 dark:text-white/90">
                  <span>{c.title} <span className="text-gray-500 dark:text-gray-400">({c.target})</span></span>
                  <span className="flex gap-2">
                    <button type="button" className={buttonClass} aria-label={`Publish ${c.title}`} onClick={() => openPublish(c)}>Publish</button>
                    <button type="button" className={buttonClass} aria-label={`Remove ${c.title}`} onClick={() => removeLocal(c.id)}>Remove</button>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Challenges Grid */}
        {isLoading ? (
          <div role="status" aria-label="Loading challenges" className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {[0, 1].map((i) => (
              <div key={i} className="h-52 animate-pulse rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]" />
            ))}
          </div>
        ) : isError ? (
          <p role="alert" className="rounded-2xl border border-gray-200 bg-white p-6 text-sm text-error-600 dark:border-gray-800 dark:bg-white/[0.03] dark:text-error-400">
            {error.message || "Couldn't load the challenges."}
          </p>
        ) : challenges.length === 0 ? (
          <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-white/[0.03] p-16 text-center">
            <Trophy className="h-12 w-12 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
            <p className="text-base font-medium text-gray-600 dark:text-gray-300">No challenges yet</p>
            <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">Create your first fitness challenge to engage members</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {challenges.map((c) => (
              <div
                key={c.id}
                className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-white/[0.03] p-6 hover:shadow-sm transition-shadow flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <div className="p-2 rounded-xl bg-brand-50 dark:bg-brand-500/20 text-brand-600 dark:text-brand-400">
                        <Trophy className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">{c.title}</h3>
                        <span className="text-xs text-brand-600 dark:text-brand-400 font-medium">{CATEGORIES[c.category ?? ""] ?? c.category}</span>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-warning-50 text-warning-700 dark:bg-warning-500/20 dark:text-warning-400 flex items-center gap-1">
                      <Award className="h-3.5 w-3.5" />
                      {c.points} pts
                    </span>
                  </div>

                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">{c.description}</p>

                  <div className="grid grid-cols-2 gap-3 py-3 border-y border-gray-100 dark:border-gray-800 text-xs text-gray-500 dark:text-gray-400">
                    <div className="flex items-center gap-1.5">
                      <Target className="h-4 w-4 text-gray-400" />
                      <span>Target: <strong className="text-gray-700 dark:text-gray-300">{c.targetClasses === 1 ? "1 class" : `${c.targetClasses} classes`}</strong></span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Users className="h-4 w-4 text-gray-400" />
                      <span>{c.participantCount} joined</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between text-xs text-gray-400">
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {showDay(c.startDate)} to {showDay(c.endDate)}
                  </span>
                  <span className="px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300">
                    {STATUS_LABEL[c.status]}
                  </span>
                </div>
                <div className="mt-4 flex gap-2">
                  <button type="button" className={buttonClass} aria-label={`Participants of ${c.title}`} onClick={() => setParticipantsOf(c)}>
                    Participants
                  </button>
                  <button type="button" className={buttonClass} aria-label={`Edit ${c.title}`} onClick={() => openEdit(c)}>
                    Edit
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create / edit challenge */}
      <Modal isOpen={isOpen} onClose={closeModal} className="max-w-[550px] p-6 lg:p-8">
        <form onSubmit={handleSubmit} className="custom-scrollbar flex max-h-[80vh] flex-col overflow-y-auto">
          <div className="flex items-start justify-between">
            <div>
              <h5 className="mb-2 font-semibold text-gray-800 text-theme-xl dark:text-white/90 lg:text-2xl">
                {editing ? "Edit Challenge" : "Create Fitness Challenge"}
              </h5>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Members complete it by attending the target number of classes between the two dates.
              </p>
            </div>
            <button type="button" onClick={closeModal} aria-label="Close" className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-6 space-y-4">
            <div>
              <label htmlFor="challenge-title" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Challenge Title *</label>
              <input
                id="challenge-title"
                type="text"
                required
                maxLength={150}
                value={form.title}
                placeholder="e.g. 30-Day Summer Shred"
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="challenge-description" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Description</label>
              <textarea
                id="challenge-description"
                rows={3}
                maxLength={2000}
                value={form.description}
                placeholder="Explain the rules and what members get for completing it"
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded-lg border border-gray-300 bg-transparent px-4 py-2.5 text-sm text-gray-800 shadow-theme-xs placeholder:text-gray-400 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:placeholder:text-white/30 dark:focus:border-brand-800"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="challenge-category" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Category</label>
                <select
                  id="challenge-category"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className={inputClass}
                >
                  {/* A category set through the API that this list doesn't have. */}
                  {!(form.category in CATEGORIES) && <option value={form.category}>{form.category || "No category"}</option>}
                  {Object.entries(CATEGORIES).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="challenge-target" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Classes to Attend *</label>
                <input
                  id="challenge-target"
                  type="number"
                  min="1"
                  max="1000"
                  required
                  value={form.targetClasses}
                  placeholder="e.g. 12"
                  onChange={(e) => setForm({ ...form, targetClasses: e.target.value })}
                  className={inputClass}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="challenge-start" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Start Date</label>
                <input
                  id="challenge-start"
                  type="date"
                  value={form.startDate}
                  onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="challenge-end" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">End Date</label>
                <input
                  id="challenge-end"
                  type="date"
                  value={form.endDate}
                  onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                  className={inputClass}
                />
              </div>
            </div>
            <div>
              <label htmlFor="challenge-points" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Reward Points</label>
              <input
                id="challenge-points"
                type="number"
                min="0"
                max="1000000"
                value={form.points}
                onChange={(e) => setForm({ ...form, points: e.target.value })}
                className={inputClass}
              />
            </div>
          </div>

          {formError && (
            <p role="alert" className="mt-4 text-sm text-error-600 dark:text-error-400">{formError}</p>
          )}

          {confirmDelete && editing && (
            <p role="alert" className="mt-4 text-sm text-error-600 dark:text-error-400">
              {editing.participantCount === 0
                ? "This can't be undone."
                : `${editing.participantCount === 1 ? "1 member has" : `${editing.participantCount} members have`} joined. Deleting removes it for them, and they aren't told.`}
            </p>
          )}

          <div className="flex items-center gap-3 mt-6 sm:justify-end">
            {editing && (
              <button
                onClick={handleDelete}
                disabled={busy}
                type="button"
                className="flex justify-center rounded-lg border border-error-300 px-4 py-2.5 text-sm font-medium text-error-600 hover:bg-error-50 disabled:opacity-50 dark:border-error-700 dark:text-error-400 dark:hover:bg-error-500/10 sm:mr-auto"
              >
                {confirmDelete ? "Delete anyway" : "Delete"}
              </button>
            )}
            <button
              onClick={closeModal}
              type="button"
              className="flex w-full justify-center rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-white/[0.03] sm:w-auto"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="disabled:opacity-50 flex w-full items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-600 sm:w-auto shadow-sm"
            >
              {editing ? "Save Changes" : "Create Challenge"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={!!participantsOf} onClose={() => setParticipantsOf(null)} className="max-w-[550px] p-6 lg:p-8">
        {participantsOf && (
          <div className="custom-scrollbar max-h-[80vh] overflow-y-auto">
            <h3 className="pr-12 text-xl font-semibold text-gray-800 dark:text-white/90">{participantsOf.title}</h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {showDay(participantsOf.startDate)} to {showDay(participantsOf.endDate)}
            </p>
            <ChallengeParticipants challenge={participantsOf} />
          </div>
        )}
      </Modal>
    </>
  );
}
