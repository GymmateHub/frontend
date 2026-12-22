import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, ImageOff, Images, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { twMerge } from "tailwind-merge";
import type { GymResponse } from "../../features/gyms/gyms.api";
import { useUpdateGymGallery } from "../../features/gyms/gyms.hooks";
import {
  MAX_GALLERY_PHOTOS,
  checkNewPhoto,
  galleryUrlsOf,
  movePhoto,
  sameGallery,
  validateGallery,
} from "../../features/gyms/gallery";
import { useToast } from "../../hooks/use-toast";
import { sanitizeExternalUrl } from "../../utils/url";
import { cardClass, inputClass, labelClass, primaryButtonClass, secondaryButtonClass } from "./styles";

const iconButtonClass =
  "inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 transition-colors hover:bg-gray-50 dark:hover:bg-white/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent dark:disabled:hover:bg-transparent";
const removeButtonClass = `${iconButtonClass} hover:border-error-200 hover:bg-error-50 hover:text-error-600 dark:hover:border-error-500/30 dark:hover:bg-error-500/10 dark:hover:text-error-400`;

type PhotoAction = "earlier" | "later" | "remove";
type FocusTarget = { action: PhotoAction; index: number } | "input";

const countLabel = (count: number) => `${count} of ${MAX_GALLERY_PHOTOS} photos`;

function PhotoThumbnail({ url, position, broken, onBroken }: {
  url: string;
  position: number;
  broken: boolean;
  onBroken: () => void;
}) {
  const src = sanitizeExternalUrl(url);
  return (
    <div className="flex h-16 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800">
      {src && !broken ? (
        <img
          src={src}
          alt={`Preview of photo ${position}`}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={onBroken}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="flex flex-col items-center gap-0.5 text-gray-400 dark:text-gray-500">
          <ImageOff className="h-5 w-5" aria-hidden="true" />
          <span className="text-[11px] font-medium">No preview</span>
        </span>
      )}
    </div>
  );
}

/**
 * The gym's photo gallery for the member app. Owners paste links to hosted photos (there is no
 * upload service), order them, and save the whole list with one `PUT /gyms/{id}/gallery`.
 *
 * Render as `<GymGalleryCard key={gym.id} gym={gym} />` so state re-seeds when the gym changes.
 */
export default function GymGalleryCard({ gym }: { gym: GymResponse }) {
  const updateGallery = useUpdateGymGallery();
  const { toast } = useToast();
  const ids = useId();
  const inputId = `${ids}-photo-link`;
  const hintId = `${ids}-photo-link-hint`;
  const errorId = `${ids}-photo-link-error`;

  const saved = galleryUrlsOf(gym);
  const [photos, setPhotos] = useState<string[]>(saved);
  const [draft, setDraft] = useState("");
  const [draftError, setDraftError] = useState<string | null>(null);
  const [broken, setBroken] = useState<ReadonlySet<string>>(() => new Set());
  const [announcement, setAnnouncement] = useState("");

  const listRef = useRef<HTMLOListElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const saveRef = useRef<HTMLButtonElement>(null);
  const pendingFocus = useRef<FocusTarget | null>(null);
  const refocusSave = useRef(false);

  const full = photos.length >= MAX_GALLERY_PHOTOS;
  const hasDraft = draft.trim().length > 0;
  const dirty = !sameGallery(photos, saved);

  // Keyboard and screen-reader users keep their place after a photo moves or disappears.
  useEffect(() => {
    const target = pendingFocus.current;
    pendingFocus.current = null;
    if (!target) return;
    if (target === "input") {
      inputRef.current?.focus();
      return;
    }
    listRef.current
      ?.querySelector<HTMLButtonElement>(`[data-photo-action="${target.action}"][data-photo-index="${target.index}"]`)
      ?.focus();
  }, [photos]);

  // The Save button is disabled while saving, which drops focus; give it back afterwards.
  useEffect(() => {
    if (!updateGallery.isPending && refocusSave.current) {
      refocusSave.current = false;
      saveRef.current?.focus();
    }
  }, [updateGallery.isPending]);

  /** Adds the typed link. Returns the new list, or null (with a field message) when it can't be added. */
  const addDraft = (): string[] | null => {
    const result = checkNewPhoto(draft, photos);
    if (!result.ok) {
      setDraftError(result.error);
      inputRef.current?.focus();
      return null;
    }
    const next = [...photos, result.url];
    setPhotos(next);
    setDraft("");
    setDraftError(null);
    setBroken((current) => {
      if (!current.has(result.url)) return current;
      const copy = new Set(current);
      copy.delete(result.url);
      return copy;
    });
    setAnnouncement(`Photo ${next.length} added. ${countLabel(next.length)}.`);
    // The field is disabled once the gallery is full, so land on the new photo instead.
    pendingFocus.current = next.length >= MAX_GALLERY_PHOTOS ? { action: "remove", index: next.length - 1 } : "input";
    return next;
  };

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    addDraft();
  };

  const move = (from: number, to: number) => {
    const next = movePhoto(photos, from, to);
    setPhotos(next);
    const action: PhotoAction = to < from ? "earlier" : "later";
    const atEdge = action === "earlier" ? to === 0 : to === next.length - 1;
    // At the first or last place that button is disabled, so focus its partner.
    pendingFocus.current = { action: atEdge ? (action === "earlier" ? "later" : "earlier") : action, index: to };
    setAnnouncement(`Photo ${from + 1} moved to position ${to + 1}.${to === 0 ? " Members see it first." : ""}`);
  };

  const remove = (index: number) => {
    const next = photos.filter((_, i) => i !== index);
    setPhotos(next);
    pendingFocus.current = next.length === 0 ? "input" : { action: "remove", index: Math.min(index, next.length - 1) };
    setAnnouncement(`Photo ${index + 1} removed. ${countLabel(next.length)}.`);
  };

  const discard = () => {
    setPhotos(saved);
    setDraft("");
    setDraftError(null);
    pendingFocus.current = "input";
    setAnnouncement("Changes discarded.");
  };

  const handleSave = async () => {
    let next = photos;
    // A link that was pasted but not added yet is clearly meant to be saved too.
    if (hasDraft) {
      const added = addDraft();
      if (!added) return;
      pendingFocus.current = null;
      next = added;
    }
    const problem = validateGallery(next);
    if (problem) {
      toast({ title: "Check the gallery", description: problem, variant: "destructive" });
      return;
    }
    refocusSave.current = document.activeElement === saveRef.current;
    try {
      await updateGallery.mutateAsync({ id: gym.id, galleryUrls: next });
    } catch {
      // error toast is shown by the hook
    }
  };

  const describedBy = [draftError ? errorId : null, hintId].filter(Boolean).join(" ");

  return (
    <section className={cardClass} aria-labelledby="gym-gallery-heading">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-100 dark:bg-orange-500/20">
            <Images className="h-5 w-5 text-orange-600 dark:text-orange-400" />
          </div>
          <div>
            <h2 id="gym-gallery-heading" className="text-base font-semibold text-gray-800 dark:text-white/90">
              Gallery
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Members see these photos on your gym's page in the GymMateHub member app, in this order.
            </p>
          </div>
        </div>
        <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-600 tabular-nums dark:bg-white/5 dark:text-gray-300">
          {countLabel(photos.length)}
        </span>
      </div>

      <form onSubmit={handleAdd} noValidate>
        <label htmlFor={inputId} className={labelClass}>Photo link</label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            ref={inputRef}
            id={inputId}
            type="url"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              if (draftError) setDraftError(null);
            }}
            disabled={full}
            aria-invalid={draftError ? true : undefined}
            aria-describedby={describedBy}
            className={twMerge(
              inputClass,
              draftError && "border-error-500 focus:ring-error-500/20 dark:border-error-500"
            )}
            placeholder="https://example.com/gym-floor.jpg"
          />
          <button
            type="submit"
            disabled={full}
            className={`${secondaryButtonClass} inline-flex shrink-0 items-center justify-center gap-2`}
          >
            <Plus className="h-4 w-4" />
            Add Photo
          </button>
        </div>
        {draftError && (
          <p id={errorId} role="alert" className="mt-1.5 text-xs text-error-600 dark:text-error-400">
            {draftError}
          </p>
        )}
        <p id={hintId} className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
          {full
            ? `The gallery is full (${MAX_GALLERY_PHOTOS} photos). Remove a photo to add another.`
            : `Paste a link to a photo that's already online. It must start with https://. Image uploads aren't available yet. Up to ${MAX_GALLERY_PHOTOS} photos.`}
        </p>
      </form>

      {photos.length === 0 ? (
        <div className="mt-5 rounded-xl border-2 border-dashed border-gray-200 px-4 py-8 text-center dark:border-gray-700">
          <Images className="mx-auto mb-2 h-8 w-8 text-gray-300 dark:text-gray-600" aria-hidden="true" />
          <p className="text-sm font-medium text-gray-700 dark:text-gray-300">No photos yet</p>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            Add photos of your floor, equipment and classes. The first photo is the one members see first.
          </p>
        </div>
      ) : (
        <ol ref={listRef} aria-label="Gallery photos" className="mt-5 space-y-3">
          {photos.map((url, index) => {
            const position = index + 1;
            const isBroken = broken.has(url);
            return (
              <li
                key={url}
                className="flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 p-3 dark:border-gray-800"
              >
                <PhotoThumbnail
                  url={url}
                  position={position}
                  broken={isBroken}
                  onBroken={() => setBroken((current) => new Set(current).add(url))}
                />
                <div className="min-w-[8rem] flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-gray-800 dark:text-white/90">
                    Photo {position}
                    {index === 0 && (
                      <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
                        Shown first
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-gray-500 dark:text-gray-400" title={url}>
                    {url}
                  </p>
                  {isBroken && (
                    <p className="mt-1 text-xs text-warning-700 dark:text-warning-400">
                      This link didn't load an image. Check that it opens the picture itself, not a web page.
                    </p>
                  )}
                </div>
                <div className="ml-auto flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => move(index, index - 1)}
                    disabled={index === 0}
                    aria-label={`Move photo ${position} earlier`}
                    data-photo-action="earlier"
                    data-photo-index={index}
                    className={iconButtonClass}
                  >
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(index, index + 1)}
                    disabled={index === photos.length - 1}
                    aria-label={`Move photo ${position} later`}
                    data-photo-action="later"
                    data-photo-index={index}
                    className={iconButtonClass}
                  >
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(index)}
                    aria-label={`Remove photo ${position}`}
                    data-photo-action="remove"
                    data-photo-index={index}
                    className={removeButtonClass}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
        {(dirty || hasDraft) && (
          <>
            <span className="mr-auto text-xs font-medium text-warning-700 dark:text-warning-400">Unsaved changes</span>
            <button type="button" onClick={discard} disabled={updateGallery.isPending} className={secondaryButtonClass}>
              Discard Changes
            </button>
          </>
        )}
        <button
          ref={saveRef}
          type="button"
          onClick={handleSave}
          disabled={updateGallery.isPending}
          className={primaryButtonClass}
        >
          {updateGallery.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Gallery
        </button>
      </div>
    </section>
  );
}
