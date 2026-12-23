import { useState } from "react";
import { Loader2, Save, ShowerHead } from "lucide-react";
import { twMerge } from "tailwind-merge";
import type { GymResponse } from "../../features/gyms/gyms.api";
import { useUpdateGymFacilities } from "../../features/gyms/gyms.hooks";
import { FACILITY_GROUPS, facilitiesOf, facilitiesToSave, sameFacilities } from "../../features/gyms/facilities";
import { cardClass, primaryButtonClass } from "./styles";

const tileClass =
  "flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-sm transition-colors focus-within:ring-2 focus-within:ring-brand-500/30";
const offClass =
  "border-gray-200 text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5";
const onClass =
  "border-brand-300 bg-brand-50 text-brand-700 dark:border-brand-500/40 dark:bg-brand-500/10 dark:text-brand-300";

/**
 * What one gym location offers (changing rooms, sauna, parking…), ticked from the backend's
 * fixed catalog and saved with one `PUT /gyms/{id}/facilities`. Members see them on that
 * location's page in the member app.
 *
 * Render as `<GymFacilitiesCard key={gym.id} gym={gym} />` so state re-seeds when the gym changes.
 */
export default function GymFacilitiesCard({ gym }: { gym: GymResponse }) {
  const updateFacilities = useUpdateGymFacilities();
  const saved = facilitiesOf(gym);
  const [ticked, setTicked] = useState<ReadonlySet<string>>(() => new Set(saved));
  const dirty = !sameFacilities([...ticked], saved);

  const toggle = (key: string) =>
    setTicked((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  const handleSave = async () => {
    try {
      await updateFacilities.mutateAsync({ id: gym.id, facilities: facilitiesToSave(ticked) });
    } catch {
      // error toast is shown by the hook
    }
  };

  return (
    <section className={cardClass} aria-labelledby="facilities-heading">
      <div className="flex items-start gap-3 mb-5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-100 dark:bg-teal-500/20">
          <ShowerHead className="h-5 w-5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
        </div>
        <div>
          <h2 id="facilities-heading" className="text-base font-semibold text-gray-800 dark:text-white/90">
            Facilities
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Tick what {gym.name} offers. Members see them on this location's page in the member app.
          </p>
        </div>
      </div>

      <div className="space-y-5">
        {FACILITY_GROUPS.map((group) => (
          <fieldset key={group.title}>
            <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
              {group.title}
            </legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {group.facilities.map(({ key, label }) => {
                const on = ticked.has(key);
                return (
                  <label key={key} className={twMerge(tileClass, on ? onClass : offClass)}>
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() => toggle(key)}
                      className="h-4 w-4 shrink-0 accent-brand-500"
                    />
                    {label}
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>

      <div className="mt-6 flex items-center justify-between gap-4">
        <p className="text-xs text-gray-500 dark:text-gray-400" aria-live="polite">
          {ticked.size === 0 ? "None selected" : `${ticked.size} selected`}
        </p>
        <button
          type="button"
          onClick={handleSave}
          disabled={!dirty || updateFacilities.isPending}
          className={primaryButtonClass}
        >
          {updateFacilities.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="h-4 w-4" aria-hidden="true" />
          )}
          Save Facilities
        </button>
      </div>
    </section>
  );
}
