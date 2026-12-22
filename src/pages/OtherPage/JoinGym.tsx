import type { ReactNode } from "react";
import { useParams } from "react-router";
import PageMeta from "../../components/common/PageMeta";
import CopyButton from "../../components/common/CopyButton";
import { BrandLockup } from "../../components/brand/BrandLogo";
import { isJoinCode } from "../../features/organisation/joinCode";
import { MEMBER_APP_NAME, memberAppLinks } from "../../config/memberApp";
import NotFound from "./NotFound";

const storeButton =
  "inline-flex items-center justify-center rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-theme-xs hover:bg-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500";

/**
 * /join/<code>: the page a gym's join QR code opens (Settings → Member app join code).
 * Public, signed in or not. It shows the code and where to get the app; it can't name the
 * gym, because nothing public resolves a code, and a link must not put words on the page.
 * Once the app answers these links itself (app links), phones open the app instead.
 */
export default function JoinGym() {
  const code = (useParams().code ?? "").toLowerCase();
  if (!isJoinCode(code)) return <NotFound />;

  return (
    <>
      <PageMeta
        title={`Join your gym | ${MEMBER_APP_NAME}`}
        description={`Get the ${MEMBER_APP_NAME} app and join your gym with its code.`}
        noindex
      />
      <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50 px-4 py-10 dark:bg-gray-900">
        <main className="w-full max-w-md rounded-2xl bg-white p-8 shadow-theme-sm dark:bg-gray-800">
          <BrandLockup className="h-8" />

          <h1 className="mt-6 text-xl font-semibold text-gray-800 dark:text-white/90">
            Join your gym on the {MEMBER_APP_NAME} app
          </h1>
          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
            Your gym uses {MEMBER_APP_NAME} for memberships, class bookings and check-ins.
          </p>

          <ol className="mt-6 space-y-6">
            <Step number={1} title="Get the app">
              <AppLinks />
            </Step>
            <Step
              number={2}
              title={
                <>
                  Open it, tap <strong>Join my gym</strong> and enter this code
                </>
              }
            >
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-700 dark:bg-white/[0.03]">
                <code className="select-all break-all text-2xl font-semibold text-gray-800 dark:text-white/90">
                  {code}
                </code>
                <CopyButton
                  text={code}
                  label="Copy code"
                  className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-white/[0.03]"
                />
              </div>
            </Step>
          </ol>

          <p className="mt-8 border-t border-gray-100 pt-5 text-xs text-gray-500 dark:border-gray-700 dark:text-gray-400">
            Already a member? Sign in to the app with your email instead.
          </p>
        </main>
      </div>
    </>
  );
}

function Step({ number, title, children }: { number: number; title: ReactNode; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span
        aria-hidden
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-600 dark:bg-brand-500/15 dark:text-brand-400"
      >
        {number}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-gray-800 dark:text-white/90">{title}</p>
        {children}
      </div>
    </li>
  );
}

function AppLinks() {
  const { downloadUrl, iosUrl, androidUrl } = memberAppLinks();

  if (downloadUrl) {
    return (
      <a href={downloadUrl} className={`${storeButton} mt-2`}>
        Get the {MEMBER_APP_NAME} app
      </a>
    );
  }
  if (iosUrl || androidUrl) {
    return (
      <div className="mt-2 flex flex-wrap gap-2">
        {iosUrl && (
          <a href={iosUrl} className={storeButton}>
            App Store
          </a>
        )}
        {androidUrl && (
          <a href={androidUrl} className={storeButton}>
            Google Play
          </a>
        )}
      </div>
    );
  }
  return (
    <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
      Find <strong className="font-medium text-gray-700 dark:text-gray-300">{MEMBER_APP_NAME}</strong> in the App Store or
      Google Play.
    </p>
  );
}
