import { useId, useState, type FormEvent, type KeyboardEvent } from "react";
import { Loader2, Plus, Save, UserRound, X } from "lucide-react";
import { problemWithUrl } from "../../features/gyms/gallery";
import { TRAINER_PROFILE_LIMITS as LIMITS, type TrainerProfile } from "../../features/team/team.api";
import { useTrainerProfile, useUpdateTrainerProfile } from "../../features/team/team.hooks";
import { sanitizeExternalUrl } from "../../utils/url";
import { inputClass, labelClass, primaryButtonClass, secondaryButtonClass } from "../settings/styles";

const SPECIALTIES = [
  "Strength training",
  "Weight loss",
  "HIIT",
  "Yoga",
  "Pilates",
  "Boxing",
  "Spinning",
  "Mobility",
  "Rehabilitation",
  "Sports performance",
];

const hintClass = "mt-1.5 text-xs text-gray-500 dark:text-gray-400";
const errorClass = "mt-1.5 text-xs text-error-600 dark:text-error-400";

interface FormProps {
  /** The trainer's user account id, not the trainer id. */
  userId: string;
  readOnly?: boolean;
  onSaved?: () => void;
}

/** What members see of a trainer in the app: photo, bio, specialties and qualifications. */
export default function TrainerProfileForm(props: FormProps) {
  const { data, isLoading, refetch } = useTrainerProfile(props.userId);
  if (isLoading) return <Loader2 className="mx-auto h-5 w-5 animate-spin text-gray-400" aria-label="Loading" />;
  if (!data) {
    return (
      <p role="alert" className="text-sm text-warning-700 dark:text-warning-400">
        Couldn't load the trainer profile.{" "}
        <button type="button" onClick={() => refetch()} className="font-medium underline">
          Try again
        </button>
      </p>
    );
  }
  return <Fields key={props.userId} {...props} saved={data} />;
}

function Fields({ userId, readOnly = false, onSaved, saved }: FormProps & { saved: TrainerProfile }) {
  const update = useUpdateTrainerProfile(userId);
  const id = useId();
  const [photo, setPhoto] = useState(saved.profilePhotoUrl ?? "");
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [bio, setBio] = useState(saved.bio ?? "");
  const [specialties, setSpecialties] = useState<NameList>({ names: saved.specializations, draft: "", error: null });
  const [qualifications, setQualifications] = useState<NameList>({ names: saved.certifications, draft: "", error: null });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const url = photo.trim();
    const problem = url ? problemWithUrl(url) : null;
    // A name typed but not added yet is clearly meant to be saved too.
    const nextSpecialties = withDraft(specialties, LIMITS.specializations);
    const nextQualifications = withDraft(qualifications, LIMITS.certifications);
    setPhotoError(problem);
    setSpecialties(nextSpecialties);
    setQualifications(nextQualifications);
    if (problem || nextSpecialties.error || nextQualifications.error) return;
    update.mutate(
      {
        profilePhotoUrl: url || null,
        bio: bio.trim() || null,
        specializations: nextSpecialties.names,
        certifications: nextQualifications.names,
      },
      { onSuccess: () => onSaved?.() }
    );
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <p className="text-sm text-gray-500 dark:text-gray-400">
        Members see this in the GymMateHub app. So do guests, if your gym is listed there.
      </p>

      <div className="flex items-start gap-4">
        <PhotoPreview key={photo} url={photo.trim()} />
        <div className="min-w-0 flex-1">
          <label htmlFor={`${id}-photo`} className={labelClass}>Photo link</label>
          <input
            id={`${id}-photo`}
            type="url"
            autoComplete="off"
            spellCheck={false}
            disabled={readOnly}
            value={photo}
            onChange={(e) => {
              setPhoto(e.target.value);
              setPhotoError(null);
            }}
            aria-invalid={photoError ? true : undefined}
            aria-describedby={`${id}-photo-hint`}
            placeholder={readOnly ? "None" : "https://example.com/photo.jpg"}
            className={inputClass}
          />
          {photoError && <p role="alert" className={errorClass}>{photoError}</p>}
          <p id={`${id}-photo-hint`} className={hintClass}>
            {readOnly ? "" : "A link to a photo that's already online. Image uploads aren't available yet."}
          </p>
        </div>
      </div>

      <div>
        <label htmlFor={`${id}-bio`} className={labelClass}>Bio</label>
        <textarea
          id={`${id}-bio`}
          rows={4}
          maxLength={LIMITS.bio}
          disabled={readOnly}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          aria-describedby={`${id}-bio-count`}
          className={inputClass}
        />
        <p id={`${id}-bio-count`} className={`${hintClass} tabular-nums`}>{bio.length} of {LIMITS.bio} characters</p>
      </div>

      <NameListField
        label="Specialties"
        item="specialty"
        placeholder="Strength training"
        suggestions={SPECIALTIES}
        limit={LIMITS.specializations}
        value={specialties}
        onChange={setSpecialties}
        readOnly={readOnly}
      />
      <NameListField
        label="Qualifications"
        item="qualification"
        placeholder="NASM Certified Personal Trainer"
        limit={LIMITS.certifications}
        value={qualifications}
        onChange={setQualifications}
        readOnly={readOnly}
      />

      {!readOnly && (
        <div className="flex justify-end">
          <button type="submit" disabled={update.isPending} className={primaryButtonClass}>
            {update.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save profile
          </button>
        </div>
      )}
    </form>
  );
}

function PhotoPreview({ url }: { url: string }) {
  const [broken, setBroken] = useState(false);
  const src = url && !problemWithUrl(url) ? sanitizeExternalUrl(url) : undefined;
  return (
    <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800">
      {src && !broken ? (
        <img
          src={src}
          alt="Preview of the trainer's photo"
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <UserRound className="h-8 w-8 text-gray-400" aria-label={broken ? "This link didn't load an image" : "No photo"} />
      )}
    </div>
  );
}

interface NameList {
  names: string[];
  draft: string;
  error: string | null;
}

interface Limit {
  count: number;
  length: number;
}

/** The list with its typed draft added, or with the reason it can't be. */
function withDraft(list: NameList, limit: Limit): NameList {
  const name = list.draft.trim();
  if (!name) return { ...list, draft: "", error: null };
  if (list.names.some((n) => n.toLowerCase() === name.toLowerCase())) return { ...list, error: "Already in the list." };
  if (list.names.length >= limit.count) return { ...list, error: `Up to ${limit.count}. Remove one to add another.` };
  return { names: [...list.names, name], draft: "", error: null };
}

function NameListField({ label, item, placeholder, suggestions, limit, value, onChange, readOnly }: {
  label: string;
  item: string;
  placeholder: string;
  suggestions?: string[];
  limit: Limit;
  value: NameList;
  onChange: (value: NameList) => void;
  readOnly: boolean;
}) {
  const id = useId();
  const add = () => onChange(withDraft(value, limit));
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Enter") return;
    e.preventDefault(); // adds the name instead of saving the form
    add();
  };
  return (
    <div>
      <label htmlFor={readOnly ? undefined : id} className={labelClass}>{label}</label>
      {value.names.length > 0 ? (
        <ul aria-label={label} className="mb-3 flex flex-wrap gap-2">
          {value.names.map((name) => (
            <li
              key={name}
              className="inline-flex max-w-full items-center gap-1 rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-700 dark:bg-white/5 dark:text-gray-300"
            >
              <span className="min-w-0 break-words">{name}</span>
              {!readOnly && (
                <button
                  type="button"
                  aria-label={`Remove ${name}`}
                  onClick={() => onChange({ ...value, names: value.names.filter((n) => n !== name), error: null })}
                  className="-mr-1.5 shrink-0 rounded-full p-1 text-gray-500 hover:bg-gray-200 hover:text-gray-800 dark:hover:bg-white/10 dark:hover:text-white"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        readOnly && <p className="text-sm text-gray-500 dark:text-gray-400">None</p>
      )}
      {!readOnly && (
        <>
          <div className="flex gap-2">
            <input
              id={id}
              autoComplete="off"
              list={suggestions && `${id}-suggestions`}
              maxLength={limit.length}
              value={value.draft}
              onChange={(e) => onChange({ ...value, draft: e.target.value, error: null })}
              onKeyDown={onKeyDown}
              aria-invalid={value.error ? true : undefined}
              aria-describedby={value.error ? `${id}-error` : undefined}
              placeholder={placeholder}
              className={inputClass}
            />
            <button
              type="button"
              onClick={add}
              aria-label={`Add ${item}`}
              className={`${secondaryButtonClass} inline-flex shrink-0 items-center gap-2`}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add
            </button>
          </div>
          {suggestions && (
            <datalist id={`${id}-suggestions`}>
              {suggestions.filter((s) => !value.names.includes(s)).map((s) => <option key={s} value={s} />)}
            </datalist>
          )}
          {value.error && <p id={`${id}-error`} role="alert" className={errorClass}>{value.error}</p>}
        </>
      )}
    </div>
  );
}
