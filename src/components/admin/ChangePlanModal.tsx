import { useState } from "react";
import { addDays, addYears, format } from "date-fns";
import { Loader2 } from "lucide-react";
import { Modal } from "../ui/modal";
import { useSubscriptionTiers } from "../../features/billing";
import { useAdminOrganisation, useChangeOrganisationPlan } from "../../features/admin/admin.hooks";

const DATE = "yyyy-MM-dd";

const limit = (max: number | null | undefined, one: string, many: string) =>
  max == null ? `Unlimited ${many}` : `${max.toLocaleString()} ${max === 1 ? one : many}`;

/** Puts an organisation on a plan straight away, without Stripe. */
export default function ChangePlanModal({
  organisationId,
  onClose,
}: {
  organisationId: string;
  onClose: () => void;
}) {
  const organisation = useAdminOrganisation(organisationId);
  const tiersQuery = useSubscriptionTiers();
  const changePlan = useChangeOrganisationPlan(organisationId);
  const [picked, setPicked] = useState<string | null>(null);
  const [endDate, setEndDate] = useState(() => format(addYears(new Date(), 1), DATE));

  const details = organisation.data?.details;
  const subscription = organisation.data?.subscription;
  const billedByStripe = !!subscription?.hasStripeSubscription;
  const selected = tiersQuery.data?.find((t) => t.name === (picked ?? subscription?.tierName));
  const minDate = format(addDays(new Date(), 1), DATE);
  const tooManyGyms =
    details && selected?.maxLocations != null && details.gymCount > selected.maxLocations;

  const save = async () => {
    if (!selected) return;
    try {
      await changePlan.mutateAsync({ tierName: selected.name, expiresAt: `${endDate}T23:59:59` });
      onClose();
    } catch {
      // the mutation's onError already toasted the API message
    }
  };

  return (
    <Modal isOpen onClose={onClose} className="max-w-[520px] m-4 p-6 lg:p-8">
      <div role="dialog" aria-modal="true" aria-labelledby="change-plan-title">
        <h5 id="change-plan-title" className="pr-12 text-xl font-bold text-gray-800 dark:text-white/90">Change plan</h5>
        <p className="text-sm text-gray-500 dark:text-gray-400">{details?.organisation.name}</p>

        {organisation.isLoading || tiersQuery.isLoading ? (
          <p className="py-8 text-sm text-gray-500 dark:text-gray-400" aria-busy="true">Loading plans…</p>
        ) : organisation.isError || tiersQuery.isError ? (
          <p role="alert" className="py-8 text-sm text-error-600">Couldn't load the plans. Please try again.</p>
        ) : billedByStripe ? (
          <p className="py-8 text-sm text-gray-600 dark:text-gray-300">
            Stripe bills this organisation, so its owner changes the plan under Billing.
          </p>
        ) : (
          <>
            <div role="radiogroup" aria-label="Plans" className="mt-6 space-y-3">
              {tiersQuery.data?.map((tier) => {
                const active = tier.name === selected?.name;
                return (
                  <label
                    key={tier.id}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors ${
                      active
                        ? "border-brand-500 bg-brand-50/50 ring-1 ring-brand-500 dark:bg-brand-500/10"
                        : "border-gray-200 hover:border-gray-300 dark:border-gray-800"
                    }`}
                  >
                    <input
                      type="radio"
                      name="plan"
                      value={tier.name}
                      checked={active}
                      onChange={() => setPicked(tier.name)}
                      className="h-4 w-4 accent-brand-500"
                    />
                    <span>
                      <span className="block text-sm font-semibold text-gray-800 dark:text-white/90">
                        {tier.displayName}
                        {tier.name === subscription?.tierName && (
                          <span className="ml-2 text-xs font-normal text-gray-500 dark:text-gray-400">Current plan</span>
                        )}
                      </span>
                      <span className="block text-xs text-gray-500 dark:text-gray-400">
                        {limit(tier.maxLocations, "gym", "gyms")}, {limit(tier.maxMembers, "member", "members")},{" "}
                        {limit(tier.maxStaff, "staff", "staff")}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>

            <label htmlFor="plan-end-date" className="mt-6 block text-sm font-medium text-gray-700 dark:text-gray-300">
              Plan ends on
            </label>
            <input
              id="plan-end-date"
              type="date"
              min={minDate}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:border-gray-700 dark:bg-gray-900 dark:text-white dark:[color-scheme:dark]"
            />
            <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">
              The organisation loses access after this date unless the plan is renewed.
            </p>

            {tooManyGyms && (
              <p role="status" className="mt-4 text-sm text-warning-600 dark:text-warning-400">
                They have {details.gymCount} gyms. They'll keep them, but can't add more on this plan.
              </p>
            )}

            <div className="mt-8 flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={save}
                disabled={!selected || !endDate || endDate < minDate || changePlan.isPending}
                className="flex items-center gap-2 rounded-lg bg-brand-500 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {changePlan.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Save plan
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
