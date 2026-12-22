import { useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import GridShape from "../../components/common/GridShape";
import PageMeta from "../../components/common/PageMeta";
import { useAuth } from "../../auth/auth.store";
import { homeFor } from "../../auth/permissions";

/** Longest path shown back to the visitor, in characters. */
const MAX_PATH_LENGTH = 50;

/**
 * The requested path as plain text, cut short. It stays percent-encoded as the
 * browser sent it, so a crafted link can't put a readable sentence on the page.
 */
function shownPath(pathname: string): string {
  const chars = Array.from(pathname);
  return chars.length > MAX_PATH_LENGTH ? `${chars.slice(0, MAX_PATH_LENGTH - 1).join("")}…` : pathname;
}

const primaryAction =
  "inline-flex w-full items-center justify-center rounded-lg bg-brand-500 px-5 py-3.5 text-sm font-medium text-white shadow-theme-xs hover:bg-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 sm:w-auto";
const secondaryAction =
  "inline-flex w-full items-center justify-center rounded-lg border border-gray-300 bg-white px-5 py-3.5 text-sm font-medium text-gray-700 shadow-theme-xs hover:bg-gray-50 hover:text-gray-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-white/[0.03] dark:hover:text-gray-200 sm:w-auto";

/**
 * 404: no route matches the URL. App.tsx renders this for every unknown path,
 * signed in or not, so it says nothing about which pages exist. Only the main
 * action depends on the session: the user's home screen, or sign-in.
 */
export default function NotFound() {
  const { pathname, key } = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, isLoading, user } = useAuth();
  const heading = useRef<HTMLHeadingElement>(null);

  // React Router gives the first page of a visit the key "default". Any other
  // key means the visitor came here from a page of this app, so back stays here.
  const canGoBack = key !== "default";

  // Move focus to the heading: screen readers announce it, and Tab starts at the actions.
  useEffect(() => {
    heading.current?.focus();
  }, [pathname]);

  return (
    <>
      <PageMeta
        title="Page Not Found | GymMateHub"
        description="The page you are looking for does not exist."
        noindex
      />
      <div className="relative flex flex-col items-center justify-center min-h-screen p-6 overflow-hidden z-1">
        <GridShape />
        <main className="mx-auto w-full max-w-[242px] text-center sm:max-w-[472px]">
          <h1
            ref={heading}
            tabIndex={-1}
            className="mb-8 font-bold text-balance text-gray-800 text-title-sm focus:outline-none dark:text-white/90 xl:text-title-md"
          >
            We couldn&apos;t find that page
          </h1>

          <img src="/images/error/404.svg" alt="Error 404" className="mx-auto dark:hidden" />
          <img
            src="/images/error/404-dark.svg"
            alt="Error 404"
            className="mx-auto hidden dark:block"
          />

          <p className="mt-10 mb-6 text-base text-gray-700 dark:text-gray-400 sm:text-lg">
            There&apos;s no page at{" "}
            <code className="rounded-md bg-gray-100 px-1.5 py-0.5 text-sm break-words text-gray-800 dark:bg-white/[0.06] dark:text-white/90">
              {shownPath(pathname)}
            </code>
            . The link may be old or mistyped.
          </p>

          <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
            {/* Until the stored session is read, show neither, rather than the wrong one. */}
            {!isLoading &&
              (isAuthenticated ? (
                <Link to={homeFor(user)} className={primaryAction}>
                  Go to dashboard
                </Link>
              ) : (
                <Link to="/login" className={primaryAction}>
                  Go to sign in
                </Link>
              ))}
            {canGoBack && (
              <button type="button" onClick={() => navigate(-1)} className={secondaryAction}>
                Go back
              </button>
            )}
            {!isLoading && !isAuthenticated && (
              <Link to="/" className={secondaryAction}>
                Go to home page
              </Link>
            )}
          </div>
        </main>
        {/* <!-- Footer --> */}
        <p className="absolute text-sm text-center text-gray-500 -translate-x-1/2 bottom-6 left-1/2 dark:text-gray-400">
          &copy; {new Date().getFullYear()} GymMateHub
        </p>
      </div>
    </>
  );
}
