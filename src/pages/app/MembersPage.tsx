import { formatJoinDate } from "../../utils/dates";
import { useAuth } from "../../auth/auth.store";
import { canSeeJoinCode, hasPermission, PERMISSIONS } from "../../auth/permissions";
import { useActiveGym } from "../../features/gyms/useActiveGym";
import { useId, useState } from "react";
import { Users, Search, Plus, MoreHorizontal, UserCheck, UserX, XCircle, Mail, Smartphone, QrCode } from "lucide-react";
import PageMeta from "../../components/common/PageMeta";
import {
  useMembers,
  useActivateMember,
  useSuspendMember,
  useCancelMember,
  useCreateMember,
  useInviteMember,
} from "../../features/members/members.hooks";
import type { MemberCreateRequest, MemberResponse } from "../../features/members/members.api";
import { Modal } from "../../components/ui/modal";
import { JoinCodeModal } from "../../components/settings/JoinCodeCard";

const statusColor: Record<string, string> = {
  active: "bg-success-100 text-success-700 dark:bg-success-500/15 dark:text-success-400",
  suspended: "bg-warning-100 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400",
  cancelled: "bg-error-100 text-error-700 dark:bg-error-500/15 dark:text-error-400",
  inactive: "bg-gray-100 text-gray-600 dark:bg-white/5 dark:text-gray-400",
};

/**
 * Login details can still help a member who hasn't signed in to the app, or who still has a
 * temporary password. Older backends send neither field: offer it and let the server decide.
 */
const canSendLoginDetails = (m: MemberResponse) =>
  m.lastLoginAt == null || m.passwordChangeRequired !== false;

/** A quiet note on where the member is with the app; nothing when all is well or it's unknown. */
function AppStatusHint({ member }: { member: MemberResponse }) {
  const hint =
    member.lastLoginAt === null
      ? "Not on the app yet"
      : member.lastLoginAt && member.passwordChangeRequired === true
        ? "Hasn't set a password yet"
        : null;
  if (!hint) return null;
  return (
    <p className="mt-0.5 flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
      <Smartphone className="h-3 w-3" aria-hidden="true" />
      {hint}
    </p>
  );
}

function AddMemberModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const createMember = useCreateMember();
  const { gymId } = useActiveGym();
  const [form, setForm] = useState<MemberCreateRequest>({ email: "", firstName: "", lastName: "", phone: "" });
  const [sendLoginDetails, setSendLoginDetails] = useState(true);
  const loginDetailsId = useId();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createMember.mutateAsync({
        ...form,
        email: form.email.trim(),
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phone: form.phone?.trim() || undefined,
        // Members are gym-scoped; without this the API rejects (or used to 500) the request.
        gymId: gymId || undefined,
        // The hook keeps the member even when this email fails, and says so.
        sendLoginDetails,
      });
      onClose();
      setForm({ email: "", firstName: "", lastName: "", phone: "" });
      setSendLoginDetails(true);
    } catch {
      // error handled in hook
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-lg w-full p-6">
      <h2 className="text-lg font-semibold text-gray-800 dark:text-white/90 mb-6">Add New Member</h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">First Name *</label>
            <input type="text" required value={form.firstName} onChange={(e) => setForm((p) => ({ ...p, firstName: e.target.value }))}
              className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 py-2.5 text-sm text-gray-800 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
              placeholder="First name"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Last Name *</label>
            <input type="text" required value={form.lastName} onChange={(e) => setForm((p) => ({ ...p, lastName: e.target.value }))}
              className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 py-2.5 text-sm text-gray-800 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
              placeholder="Last name"
            />
          </div>
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Email *</label>
          <input type="email" required value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
            className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 py-2.5 text-sm text-gray-800 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
            placeholder="member@email.com"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Phone</label>
          <input type="tel" value={form.phone} onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
            className="w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 py-2.5 text-sm text-gray-800 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
            placeholder="+234 000 0000"
          />
        </div>
        <div className="flex items-start gap-3 rounded-lg border border-gray-200 dark:border-gray-800 p-3">
          <input
            id={loginDetailsId}
            type="checkbox"
            checked={sendLoginDetails}
            onChange={(e) => setSendLoginDetails(e.target.checked)}
            aria-describedby={`${loginDetailsId}-help`}
            className="mt-0.5 h-4 w-4 flex-shrink-0 rounded border-gray-300 accent-brand-500 cursor-pointer"
          />
          <div>
            <label htmlFor={loginDetailsId} className="block text-sm font-medium text-gray-700 dark:text-gray-300 cursor-pointer">
              Email login details for the app
            </label>
            <p id={`${loginDetailsId}-help`} className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
              They&apos;ll get a temporary password and a link to download the GymMateHub app. The app asks them to
              choose their own password the first time they sign in.
            </p>
          </div>
        </div>
        <div className="flex gap-3 pt-2">
          <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-lg border border-gray-300 dark:border-gray-700 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors">
            Cancel
          </button>
          <button type="submit" disabled={createMember.isPending} className="flex-1 py-2.5 rounded-lg bg-brand-500 hover:bg-brand-600 text-sm font-medium text-white transition-colors disabled:opacity-60">
            {createMember.isPending ? "Adding..." : "Add Member"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function MembersPage() {
  const [search, setSearch] = useState("");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);

  const { data: members = [], isLoading } = useMembers();
  const { user } = useAuth();
  // Trainers see members but cannot add or change them.
  const canManage = hasPermission(user, PERMISSIONS.MEMBERS_MANAGE);
  // Anyone at the gym may be asked how to get the app; Settings, where the card lives, is managers only.
  const showJoinCode = canSeeJoinCode(user);
  const [isJoinCodeOpen, setIsJoinCodeOpen] = useState(false);
  const activate = useActivateMember();
  const suspend = useSuspendMember();
  const cancel = useCancelMember();
  const inviteMember = useInviteMember();
  // Members whose login details are on the way (one request at a time each).
  const [sendingTo, setSendingTo] = useState<ReadonlySet<string>>(new Set());

  const filtered = members.filter((m) => {
    const q = search.toLowerCase();
    return `${m.firstName} ${m.lastName} ${m.email}`.toLowerCase().includes(q);
  });

  const handleActivate = (id: string) => { activate.mutate(id); setActiveMenu(null); };
  const handleSuspend = (id: string) => { suspend.mutate(id); setActiveMenu(null); };
  const handleCancel = (id: string) => { cancel.mutate(id); setActiveMenu(null); };
  const handleSendLoginDetails = (id: string) => {
    setActiveMenu(null);
    if (sendingTo.has(id)) return;
    setSendingTo((s) => new Set(s).add(id));
    inviteMember
      .mutateAsync(id)
      .catch(() => {
        // toasted by the hook
      })
      .finally(() =>
        setSendingTo((s) => {
          const next = new Set(s);
          next.delete(id);
          return next;
        })
      );
  };

  return (
    <>
      <PageMeta title="Members | GymMateHub" description="Manage your gym members" />

      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-800 dark:text-white/90">Members</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{members.length} total members</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {showJoinCode && (
              <button type="button" onClick={() => setIsJoinCodeOpen(true)}
                className="flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
              >
                <QrCode className="h-4 w-4" />
                Join code
              </button>
            )}
            {canManage && (
              <button onClick={() => setIsAddOpen(true)}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-brand-500 hover:bg-brand-600 text-white text-sm font-medium transition-colors"
              >
                <Plus className="h-4 w-4" />
                Add Member
              </button>
            )}
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search members..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm text-gray-800 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
          />
        </div>

        {/* Table */}
        <div className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-white/[0.03] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-gray-100 dark:border-gray-800">
                  <th className="px-6 py-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Member</th>
                  <th className="px-6 py-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Contact</th>
                  <th className="px-6 py-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Membership #</th>
                  <th className="px-6 py-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Joined</th>
                  <th className="px-6 py-4 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {isLoading ? (
                  [...Array(6)].map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      {[...Array(6)].map((_, j) => (
                        <td key={j} className="px-6 py-4">
                          <div className="h-4 rounded bg-gray-100 dark:bg-gray-800 w-24" />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center">
                      <Users className="h-10 w-10 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                      <p className="text-sm text-gray-500 dark:text-gray-400">{search ? "No members match your search" : "No members yet"}</p>
                    </td>
                  </tr>
                ) : (
                  filtered.map((member) => (
                    <tr key={member.id} className="hover:bg-gray-50 dark:hover:bg-white/[0.02] transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 dark:bg-brand-500/20 text-brand-600 dark:text-brand-400 font-semibold text-sm flex-shrink-0">
                            {member.firstName?.[0]}{member.lastName?.[0]}
                          </div>
                          <div>
                            <p className="text-sm font-medium text-gray-800 dark:text-white/90">{member.firstName} {member.lastName}</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400">{member.email}</p>
                            <AppStatusHint member={member} />
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-300">{member.phone || "—"}</td>
                      <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-300 font-mono">{member.membershipNumber || "—"}</td>
                      <td className="px-6 py-4">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-medium capitalize ${statusColor[member.status?.toLowerCase()] ?? statusColor.inactive}`}>
                          {member.status?.toLowerCase() || "inactive"}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-300">
                        {formatJoinDate(member.joinDate)}
                      </td>
                      <td className="px-6 py-4">
                        <div className="relative">
{canManage && (
                          <button onClick={() => setActiveMenu(activeMenu === member.id ? null : member.id)}
                            aria-label={`Actions for ${member.firstName} ${member.lastName}`}
                            aria-expanded={activeMenu === member.id}
                            className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 text-gray-500 dark:text-gray-400 transition-colors"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>)}
                          {activeMenu === member.id && (
                            <div className="absolute right-0 top-8 z-10 w-52 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-lg py-1">
                              {canSendLoginDetails(member) && (
                                <button
                                  onClick={() => handleSendLoginDetails(member.id)}
                                  disabled={sendingTo.has(member.id)}
                                  className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 disabled:opacity-60 disabled:cursor-not-allowed"
                                >
                                  <Mail className="h-4 w-4 text-brand-500" />
                                  {sendingTo.has(member.id) ? "Sending..." : "Send login details"}
                                </button>
                              )}
                              <button onClick={() => handleActivate(member.id)} className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5">
                                <UserCheck className="h-4 w-4 text-success-500" /> Activate
                              </button>
                              <button onClick={() => handleSuspend(member.id)} className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5">
                                <UserX className="h-4 w-4 text-warning-500" /> Suspend
                              </button>
                              <button onClick={() => handleCancel(member.id)} className="w-full flex items-center gap-2 px-4 py-2 text-sm text-error-600 hover:bg-error-50 dark:hover:bg-error-500/10">
                                <XCircle className="h-4 w-4" /> Cancel
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <AddMemberModal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} />
      {showJoinCode && (
        <JoinCodeModal
          isOpen={isJoinCodeOpen}
          onClose={() => setIsJoinCodeOpen(false)}
          orgKey={user?.actingOrg?.id ?? user?.organisationId ?? "current"}
        />
      )}
    </>
  );
}
