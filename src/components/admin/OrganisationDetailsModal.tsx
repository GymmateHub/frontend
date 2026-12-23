import { Modal } from "../ui/modal";
import { useAdminOrganisation } from "../../features/admin/admin.hooks";

const formatDate = (value: string | null | undefined) =>
  value ? new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—";

function Usage({ label, used, max }: { label: string; used: number; max: number }) {
  const full = used >= max;
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span className="text-gray-500 dark:text-gray-400">{label}</span>
        <span className="font-medium text-gray-800 dark:text-white/90">
          {used.toLocaleString()} of {max.toLocaleString()}
          {full && <span className="ml-1 text-warning-600 dark:text-warning-400">(full)</span>}
        </span>
      </div>
      <div className="mt-1.5 h-1.5 rounded-full bg-gray-100 dark:bg-gray-800" aria-hidden="true">
        <div
          className={`h-full rounded-full ${full ? "bg-warning-500" : "bg-brand-500"}`}
          style={{ width: `${Math.min(100, max > 0 ? (used / max) * 100 : 0)}%` }}
        />
      </div>
    </div>
  );
}

export default function OrganisationDetailsModal({
  organisationId,
  onClose,
  onChangePlan,
}: {
  organisationId: string;
  onClose: () => void;
  onChangePlan: () => void;
}) {
  const { data, isLoading, isError } = useAdminOrganisation(organisationId);
  const subscription = data?.subscription;

  const rows: [string, string][] = data
    ? [
        ["Contact email", data.details.organisation.contactEmail ?? "—"],
        ["Created", formatDate(data.details.organisation.createdAt)],
        ["Plan", subscription?.tierDisplayName ?? "No subscription"],
        ["Status", subscription ? subscription.status.replace("_", " ").toLowerCase() : "—"],
        [subscription?.hasStripeSubscription ? "Renews" : "Ends", formatDate(subscription?.currentPeriodEnd)],
        ["Billed by Stripe", subscription?.hasStripeSubscription ? "Yes" : "No"],
      ]
    : [];

  return (
    <Modal isOpen onClose={onClose} className="max-w-[520px] m-4 p-6 lg:p-8">
      <div role="dialog" aria-modal="true" aria-labelledby="organisation-details-title">
        <h5 id="organisation-details-title" className="pr-12 text-xl font-bold text-gray-800 dark:text-white/90">
          {data?.details.organisation.name ?? "Organisation"}
        </h5>
        <p className="text-sm text-gray-500 dark:text-gray-400">{data?.details.organisation.slug}</p>

        {isLoading ? (
          <p className="py-8 text-sm text-gray-500 dark:text-gray-400" aria-busy="true">Loading details…</p>
        ) : isError || !data ? (
          <p role="alert" className="py-8 text-sm text-error-600">Couldn't load this organisation. Please try again.</p>
        ) : (
          <>
            <dl className="mt-6 space-y-3">
              {rows.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 text-sm">
                  <dt className="text-gray-500 dark:text-gray-400">{label}</dt>
                  <dd className={`text-right font-medium text-gray-800 dark:text-white/90 ${label === "Status" ? "capitalize" : "break-all"}`}>
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="mt-6 space-y-4 border-t border-gray-100 pt-6 dark:border-gray-800">
              <Usage label="Gyms" used={data.details.gymCount} max={data.details.maxGyms} />
              <Usage label="Members" used={data.details.memberCount} max={data.details.maxMembers} />
              <Usage label="Staff" used={data.details.staffCount} max={data.details.maxStaff} />
            </div>
            <div className="mt-8 flex justify-end">
              <button
                type="button"
                onClick={onChangePlan}
                className="rounded-lg bg-brand-500 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-600"
              >
                Change plan
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
