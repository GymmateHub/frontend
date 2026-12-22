import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
import { Download, Loader2, Printer, QrCode } from "lucide-react";
import { useAuth } from "../../auth/auth.store";
import { canEditBranding } from "../../auth/permissions";
import { useCurrentOrganisation } from "../../features/organisation/organisation.hooks";
import { isJoinCode, joinLink } from "../../features/organisation/joinCode";
import { useOrganisationWhitelabel } from "../../features/whitelabel/whitelabel.hooks";
import { safeLogoUrl } from "../../features/whitelabel/validateBranding";
import { MEMBER_APP_NAME } from "../../config/memberApp";
import { SITE } from "../../config/site";
import { useToast } from "../../hooks/use-toast";
import { downloadSvgAsPng } from "../../utils/svgImage";
import CopyButton from "../common/CopyButton";
import { Modal } from "../ui/modal";
import { cardClass, secondaryButtonClass } from "./styles";

/** Set on <body> while the poster prints; index.css then prints only the poster. */
export const PRINT_POSTER_CLASS = "print-join-poster";

const smallButtonClass = `${secondaryButtonClass} !px-3 !py-1.5 shrink-0`;

const TITLE = "Member app join code";
const SUBTITLE = `New members join your gym in the ${MEMBER_APP_NAME} app with this code.`;

interface JoinCodeProps {
  /** Cache key for the organisation (a platform admin's acting organisation, or the user's own). */
  orgKey: string;
}

/**
 * The code members enter in the member app to join this organisation (its slug), as text,
 * a link and a QR code, with a printable poster for the front desk.
 * Render only for users inside an organisation with `org:view`.
 */
export default function JoinCodeCard({ orgKey }: JoinCodeProps) {
  return (
    <section className={cardClass} aria-labelledby="join-code-heading">
      <JoinCodeHeading id="join-code-heading" />
      <JoinCodePanel orgKey={orgKey} />
    </section>
  );
}

/**
 * The same as a dialog, for the Members page, where front desk staff (who can't open
 * Settings) are asked how to get the app. Render only for users who pass `canSeeJoinCode`.
 */
export function JoinCodeModal({ isOpen, onClose, orgKey }: JoinCodeProps & { isOpen: boolean; onClose: () => void }) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-2xl w-full p-6 sm:p-8">
      <section aria-labelledby="join-code-dialog-heading">
        {/* Room on the right for the dialog's close button. */}
        <div className="pr-12">
          <JoinCodeHeading id="join-code-dialog-heading" />
        </div>
        <JoinCodePanel orgKey={orgKey} />
      </section>
    </Modal>
  );
}

function JoinCodeHeading({ id }: { id: string }) {
  return (
    <div className="flex items-center gap-3 mb-5">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-100 dark:bg-brand-500/20">
        <QrCode className="h-5 w-5 text-brand-600 dark:text-brand-400" />
      </div>
      <div>
        <h2 id={id} className="text-base font-semibold text-gray-800 dark:text-white/90">
          {TITLE}
        </h2>
        <p className="text-xs text-gray-500 dark:text-gray-400">{SUBTITLE}</p>
      </div>
    </div>
  );
}

/** The code, link, QR code and actions, or the loading, error and unusable-code states. */
function JoinCodePanel({ orgKey }: JoinCodeProps) {
  const { data, isLoading, isError, refetch } = useCurrentOrganisation(orgKey);

  return isLoading ? (
    <div className="animate-pulse flex gap-5" aria-busy="true">
      <div className="h-36 w-36 shrink-0 rounded-xl bg-gray-100 dark:bg-gray-800" />
      <div className="flex-1 space-y-3">
        <div className="h-10 rounded bg-gray-100 dark:bg-gray-800" />
        <div className="h-10 rounded bg-gray-100 dark:bg-gray-800" />
      </div>
    </div>
  ) : isError || !data ? (
    <div
      role="alert"
      className="rounded-xl border border-error-200 bg-error-50 p-4 text-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400"
    >
      Couldn't load your join code.{" "}
      <button type="button" onClick={() => refetch()} className="font-medium underline">
        Try again
      </button>
    </div>
  ) : isJoinCode(data.slug) ? (
    <JoinCodeDetails code={data.slug} organisationName={data.name} orgKey={orgKey} />
  ) : (
    <div
      role="alert"
      className="rounded-xl border border-warning-200 bg-warning-50 p-4 text-sm text-warning-700 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-400"
    >
      Your organisation's code{data.slug ? <> (<code className="break-all">{data.slug}</code>)</> : null} has
      characters the member app doesn't accept, so members can't join with it yet. Email{" "}
      <a href={`mailto:${SITE.email}`} className="font-medium underline">
        {SITE.email}
      </a>{" "}
      and we'll fix it.
    </div>
  );
}

function JoinCodeDetails({ code, organisationName, orgKey }: { code: string; organisationName: string; orgKey: string }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const qr = useRef<SVGSVGElement>(null);
  const [downloading, setDownloading] = useState(false);
  const link = joinLink(code);

  // The poster uses the member app's brand name and logo when the user can read them
  // (on Settings, the Branding card loads the same query).
  const { data: branding } = useOrganisationWhitelabel(orgKey, canEditBranding(user));
  const displayName = branding?.brandName?.trim() || organisationName;
  const logoUrl = branding?.logoUrl ? safeLogoUrl(branding.logoUrl) : null;

  // Leaving the page mid-print must not leave the page printing only the poster.
  useEffect(() => () => document.body.classList.remove(PRINT_POSTER_CLASS), []);

  const printPoster = () => {
    const body = document.body;
    body.classList.add(PRINT_POSTER_CLASS);
    window.addEventListener("afterprint", () => body.classList.remove(PRINT_POSTER_CLASS), { once: true });
    window.print();
  };

  const downloadQr = async () => {
    if (!qr.current) return;
    setDownloading(true);
    try {
      await downloadSvgAsPng(qr.current, `${code}-join-qr.png`);
    } catch (error) {
      toast({
        title: "Couldn't download the QR code",
        description: error instanceof Error ? error.message : "Try again, or use Print poster.",
        variant: "destructive",
      });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        {/* Always dark on white, in dark mode too, so every camera can read it. */}
        <div className="self-center rounded-xl border border-gray-200 bg-white p-1 sm:self-start dark:border-gray-700">
          <QRCodeSVG
            ref={qr}
            value={link}
            size={144}
            level="M"
            marginSize={4}
            bgColor="#FFFFFF"
            fgColor="#101828"
            role="img"
            aria-label={`QR code that opens ${link}`}
          />
        </div>

        <div className="min-w-0 flex-1 space-y-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">Join code</p>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <code className="select-all break-all text-2xl font-semibold text-gray-800 dark:text-white/90">
                {code}
              </code>
              <CopyButton text={code} label="Copy code" className={smallButtonClass} />
            </div>
          </div>

          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">Join link</p>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <span className="select-all break-all text-sm text-gray-700 dark:text-gray-300">{link}</span>
              <CopyButton text={link} label="Copy link" className={smallButtonClass} />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={printPoster} className={`${secondaryButtonClass} inline-flex items-center gap-2`}>
              <Printer className="h-4 w-4" aria-hidden />
              Print poster
            </button>
            <button
              type="button"
              onClick={downloadQr}
              disabled={downloading}
              className={`${secondaryButtonClass} inline-flex items-center gap-2`}
            >
              {downloading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Download className="h-4 w-4" aria-hidden />}
              Download QR code
            </button>
          </div>

          <p className="text-xs text-gray-500 dark:text-gray-400">
            In the app, members tap <strong className="font-medium">Join my gym</strong> and enter the code. Scanning the
            QR code with a phone camera opens a page with the code and where to get the app.
          </p>
        </div>
      </div>

      <JoinPoster name={displayName} logoUrl={logoUrl} code={code} link={link} />
    </>
  );
}

/**
 * The front desk poster. Hidden on screen; index.css prints only this while <body> has
 * PRINT_POSTER_CLASS. A direct child of <body> (a portal) so the rule can hide everything else.
 * Plain black on white with no dark-mode styles, since printers ignore the theme.
 */
function JoinPoster({ name, logoUrl, code, link }: { name: string; logoUrl: string | null; code: string; link: string }) {
  return createPortal(
    <div className="join-poster" data-testid="join-poster" aria-hidden="true">
      {logoUrl && <img src={logoUrl} alt="" className="mb-6 max-h-28 max-w-[60%] object-contain" />}
      <p className="text-4xl font-bold text-gray-900">{name}</p>
      <p className="mt-3 text-2xl text-gray-700">Join us on the {MEMBER_APP_NAME} app</p>
      <QRCodeSVG value={link} size={400} level="M" marginSize={4} bgColor="#FFFFFF" fgColor="#000000" className="mt-10" />
      <p className="mt-4 text-xl text-gray-900">Scan with your phone camera</p>
      <p className="mt-12 text-lg text-gray-700">
        Or get the {MEMBER_APP_NAME} app, tap <strong>Join my gym</strong> and enter
      </p>
      <p className="mt-3 text-5xl font-bold tracking-wide text-gray-900">{code}</p>
    </div>,
    document.body
  );
}
