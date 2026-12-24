import PageMeta from "../../components/common/PageMeta";
import MemberAppLinks from "../../components/common/MemberAppLinks";
import { BrandLockup } from "../../components/brand/BrandLogo";
import { MEMBER_APP_NAME } from "../../config/memberApp";

/**
 * /check-in/<session>: where a phone's own camera lands when it scans a class's check-in code.
 * Only the app can check a member in, so it says how. Public, signed in or not.
 */
export default function CheckInLink() {
  return (
    <>
      <PageMeta
        title={`Check in to your class | ${MEMBER_APP_NAME}`}
        description={`Scan the code from the ${MEMBER_APP_NAME} app to check in to your class.`}
        noindex
      />
      <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50 px-4 py-10 dark:bg-gray-900">
        <main className="w-full max-w-md rounded-2xl bg-white p-8 shadow-theme-sm dark:bg-gray-800">
          <BrandLockup className="h-8" />
          <h1 className="mt-6 text-xl font-semibold text-gray-800 dark:text-white/90">Scan this code from the app</h1>
          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
            You aren't checked in yet. Open the {MEMBER_APP_NAME} app, open your class, tap{" "}
            <strong className="font-medium text-gray-700 dark:text-gray-300">Check in</strong> and scan the code on the
            gym's screen again.
          </p>
          <div className="mt-6 border-t border-gray-100 pt-5 dark:border-gray-700">
            <p className="text-sm font-medium text-gray-800 dark:text-white/90">Don't have the app?</p>
            <MemberAppLinks />
          </div>
        </main>
      </div>
    </>
  );
}
