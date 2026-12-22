import { Link, useSearchParams } from "react-router";
import GridShape from "../../components/common/GridShape";
import PageMeta from "../../components/common/PageMeta";

/**
 * Only same-site paths go back to the sign-in form. "//host" and "/\host"
 * are other sites to a browser, so they are dropped, as are the auth pages.
 */
function returnPath(raw: string | null): string | undefined {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) {
    return undefined;
  }
  if (raw === "/session-expired" || raw === "/login" || raw === "/signin") {
    return undefined;
  }
  return raw;
}

/**
 * 401: the session has ended (the API rejected the token and could not renew
 * it). The API client sends people here with `?from=<path>`, and "Sign in"
 * hands that path to the sign-in form, which returns there afterwards.
 * A permission problem (403) is a different page: /unauthorized.
 */
export default function SessionExpired() {
  const [params] = useSearchParams();
  const from = returnPath(params.get("from"));

  return (
    <>
      <PageMeta
        title="Session Expired | GymMateHub"
        description="Your session has ended. Sign in again to continue."
        noindex
      />
      <div className="relative flex flex-col items-center justify-center min-h-screen p-6 overflow-hidden z-1">
        <GridShape />
        <div className="mx-auto w-full max-w-[242px] text-center sm:max-w-[472px]">
          <h1 className="mb-8 font-bold text-balance text-gray-800 text-title-sm dark:text-white/90 xl:text-title-md">
            You need to sign in
          </h1>

          <img src="/images/error/401.svg" alt="Error 401" className="mx-auto dark:hidden" />
          <img
            src="/images/error/401-dark.svg"
            alt="Error 401"
            className="mx-auto hidden dark:block"
          />

          <p className="mt-10 mb-6 text-base text-gray-700 dark:text-gray-400 sm:text-lg">
            Your session may have expired. Sign in again to{" "}
            {from ? "continue where you left off." : "continue."}
          </p>

          <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              to="/login"
              state={from ? { from: { pathname: from } } : undefined}
              className="inline-flex w-full items-center justify-center rounded-lg bg-brand-500 px-5 py-3.5 text-sm font-medium text-white shadow-theme-xs hover:bg-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 sm:w-auto"
            >
              Sign in
            </Link>
            <Link
              to="/"
              className="inline-flex w-full items-center justify-center rounded-lg border border-gray-300 bg-white px-5 py-3.5 text-sm font-medium text-gray-700 shadow-theme-xs hover:bg-gray-50 hover:text-gray-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-white/[0.03] dark:hover:text-gray-200 sm:w-auto"
            >
              Back to Home Page
            </Link>
          </div>
        </div>
        {/* <!-- Footer --> */}
        <p className="absolute text-sm text-center text-gray-500 -translate-x-1/2 bottom-6 left-1/2 dark:text-gray-400">
          &copy; {new Date().getFullYear()} GymMateHub
        </p>
      </div>
    </>
  );
}
