import PageBreadcrumb from "../components/common/PageBreadCrumb";
import UserMetaCard from "../components/UserProfile/UserMetaCard";
import UserInfoCard from "../components/UserProfile/UserInfoCard";
import PageMeta from "../components/common/PageMeta";
import TrainerProfileForm from "../components/team/TrainerProfileForm";
import { useAuth } from "../auth/auth.store";

export default function UserProfiles() {
  const { user } = useAuth();
  return (
    <>
      <PageMeta
        title="My Profile | GymMateHub"
        description="View and manage your GymMateHub profile."
      />
      <PageBreadcrumb pageTitle="Profile" />
      <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03] lg:p-6">
        <h3 className="mb-5 text-lg font-semibold text-gray-800 dark:text-white/90 lg:mb-7">
          Profile
        </h3>
        <div className="space-y-6">
          <UserMetaCard />
          <UserInfoCard />
          {user?.role === "TRAINER" && (
            <section className="rounded-2xl border border-gray-200 p-5 dark:border-gray-800 lg:p-6">
              <h4 className="mb-5 text-lg font-semibold text-gray-800 dark:text-white/90 lg:mb-6">Trainer profile</h4>
              <TrainerProfileForm userId={user.userId} />
            </section>
          )}
        </div>
      </div>
    </>
  );
}
