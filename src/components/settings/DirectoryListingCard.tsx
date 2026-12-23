import { useState } from "react";
import { Compass, Loader2 } from "lucide-react";
import { useCurrentOrganisation, useSetDirectoryListed } from "../../features/organisation/organisation.hooks";
import { MEMBER_APP_NAME } from "../../config/memberApp";
import { Modal } from "../ui/modal";
import { cardClass, primaryButtonClass, secondaryButtonClass } from "./styles";

/** What `GET /directory/gyms/{code}` shows to people without an account. Keep in step with the backend's GymPage. */
const PUBLIC_DETAILS = [
  "Your gym's name, logo, photos and description",
  "Every active location, with its address, opening hours and facilities",
  "Your classes, and your membership plans with their prices",
  "Your trainers' names, photos, bios and certifications",
  "The support email and phone you set under Branding",
];

/**
 * Lists the organisation's gyms in the member app's public directory. Off until the owner turns
 * it on, which asks first, since it publishes trainers' details too. Turning it off is immediate.
 * Hidden on backends without the directory. Render only for users who pass `canListInDirectory`.
 */
export default function DirectoryListingCard({ orgKey }: { orgKey: string }) {
  const { data, isLoading, isError, refetch } = useCurrentOrganisation(orgKey);
  const setListed = useSetDirectoryListed(orgKey);
  const [confirming, setConfirming] = useState(false);
  const listed = data?.directoryListed;

  if (data && listed === undefined) return null;

  const close = () => {
    if (setListed.isPending) return;
    setConfirming(false);
    setListed.reset();
  };
  const publish = () => setListed.mutate(true, { onSuccess: () => setConfirming(false) });
  const error = setListed.isError && (
    <p role="alert" className="mt-4 text-sm text-error-600 dark:text-error-400">
      Couldn't save: {setListed.error.message}
    </p>
  );

  return (
    <section className={cardClass} aria-labelledby="directory-heading">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-100 dark:bg-brand-500/20">
            <Compass className="h-5 w-5 text-brand-600 dark:text-brand-400" aria-hidden="true" />
          </div>
          <div>
            <h2 id="directory-heading" className="text-base font-semibold text-gray-800 dark:text-white/90">
              List my gym in the {MEMBER_APP_NAME} directory
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              People looking for a gym can find yours in the app and join, without needing your code first.
            </p>
          </div>
        </div>
        {data && (
          <button
            type="button"
            role="switch"
            aria-checked={listed}
            aria-labelledby="directory-heading"
            disabled={setListed.isPending}
            onClick={() => (listed ? setListed.mutate(false) : setConfirming(true))}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:focus-visible:ring-offset-gray-900 ${listed ? "bg-brand-500" : "bg-gray-200 dark:bg-gray-700"}`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ease-in-out ${listed ? "translate-x-5" : "translate-x-0"}`}
            />
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="mt-4 h-5 w-1/2 animate-pulse rounded bg-gray-100 dark:bg-gray-800" aria-busy="true" />
      ) : isError || !data ? (
        <p role="alert" className="mt-4 text-sm text-error-600 dark:text-error-400">
          Couldn't load this setting.{" "}
          <button type="button" onClick={() => refetch()} className="font-medium underline">
            Try again
          </button>
        </p>
      ) : (
        <p className="mt-4 text-sm text-gray-600 dark:text-gray-300">
          {listed
            ? "Listed. Anyone with the app can see your gym, including plan prices and trainers."
            : "Not listed. People can still join with your code."}
        </p>
      )}
      {!confirming && error}

      <Modal isOpen={confirming} onClose={close} showCloseButton={false} className="max-w-lg w-full p-6 sm:p-8">
        <div role="dialog" aria-modal="true" aria-labelledby="directory-dialog-heading">
          <h2 id="directory-dialog-heading" className="text-lg font-semibold text-gray-800 dark:text-white/90">
            Make your gym public?
          </h2>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
            Anyone will be able to see this, without an account:
          </p>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-gray-600 dark:text-gray-300">
            {PUBLIC_DETAILS.map((detail) => (
              <li key={detail}>{detail}</li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-gray-600 dark:text-gray-300">
            Tell your trainers before you list. Member details are never shown, and you can turn this off at any time.
          </p>
          {error}
          <div className="mt-6 flex justify-end gap-3">
            <button type="button" autoFocus onClick={close} disabled={setListed.isPending} className={secondaryButtonClass}>
              Cancel
            </button>
            <button type="button" onClick={publish} disabled={setListed.isPending} className={primaryButtonClass}>
              {setListed.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              List my gym
            </button>
          </div>
        </div>
      </Modal>
    </section>
  );
}
