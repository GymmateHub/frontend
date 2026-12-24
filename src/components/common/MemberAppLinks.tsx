import { MEMBER_APP_NAME, memberAppLinks } from "../../config/memberApp";

const storeButton =
  "inline-flex items-center justify-center rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white shadow-theme-xs hover:bg-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500";

/** Where to get the member app: the links that are set, or what to look for in the store. */
export default function MemberAppLinks() {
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
