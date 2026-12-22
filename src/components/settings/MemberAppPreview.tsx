import { useState } from "react";
import { CalendarDays, Home, Mail, Phone, User, CreditCard } from "lucide-react";
import { brandInitials, darken, lighten, textColorOn } from "../../features/whitelabel/brandColor";

export interface MemberAppPreviewProps {
  /** What members see as the gym's name. */
  brandName: string;
  /** A safe (https) image URL, or null for the initials tile. */
  logoUrl: string | null;
  /** Valid `#RRGGBB` colours. */
  primaryColor: string;
  secondaryColor: string;
  supportEmail?: string;
  supportPhone?: string;
}

/**
 * A phone-sized sketch of the member app's home screen in the gym's brand. It follows the
 * app's rules: the exact brand colour fills the header, the membership card and the main
 * button, with white or near-black text, whichever contrasts more.
 */
export default function MemberAppPreview({
  brandName,
  logoUrl,
  primaryColor,
  secondaryColor,
  supportEmail,
  supportPhone,
}: MemberAppPreviewProps) {
  const onPrimary = textColorOn(primaryColor);
  const onSecondary = textColorOn(secondaryColor);
  const fill = { backgroundColor: primaryColor, color: onPrimary };
  const hasContact = !!(supportEmail || supportPhone);

  return (
    <figure className="mx-auto w-full max-w-[17rem]" aria-label={`Member app preview for ${brandName}`}>
      <div
        className="rounded-[2.5rem] bg-gray-900 p-2 shadow-theme-lg ring-1 ring-gray-200 dark:ring-gray-700"
        aria-hidden="true"
      >
        <div className="flex h-[35rem] flex-col overflow-hidden rounded-[2rem] bg-gray-50 font-outfit">
          <div className="relative shrink-0 overflow-hidden px-5 pb-6 pt-3" style={fill} data-testid="preview-header">
            <Ribbons color={primaryColor} />
            <div className="relative flex items-center justify-between text-[10px] font-semibold">
              <span>9:41</span>
              <span className="flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: onPrimary }} />
                <span className="h-2 w-4 rounded-[3px] border" style={{ borderColor: onPrimary }} />
              </span>
            </div>
            <div className="relative mt-5 flex items-center gap-2.5">
              <LogoTile name={brandName} logoUrl={logoUrl} primaryColor={primaryColor} onPrimary={onPrimary} />
              <span className="truncate text-sm font-semibold">{brandName}</span>
            </div>
            <p className="relative mt-6 text-[1.375rem] font-semibold leading-tight">Welcome back</p>
            <p className="relative mt-0.5 text-xs">Alex, ready for today?</p>
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden px-4 pt-4">
            <div className="relative overflow-hidden rounded-2xl p-4" style={fill} data-testid="preview-card">
              <div className="flex items-center justify-between text-[11px] font-medium">
                <span>Membership</span>
                <CreditCard className="h-4 w-4" />
              </div>
              <p className="mt-3 text-base font-semibold leading-tight">All-Access</p>
              <p className="mt-1 text-[11px]">Active until 31 Jan</p>
            </div>

            <div className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-3">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                style={{ backgroundColor: secondaryColor, color: onSecondary }}
              >
                <CalendarDays className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-[11px] text-gray-500">Next class</span>
                <span className="block truncate text-xs font-semibold text-gray-900">HIIT, today at 18:00</span>
              </span>
            </div>

            <span
              className="flex h-10 items-center justify-center rounded-xl text-sm font-semibold"
              style={fill}
              data-testid="preview-button"
            >
              Book a class
            </span>

            {hasContact && (
              <div className="mt-auto space-y-1 pb-1 text-[11px] text-gray-500">
                <p className="font-medium text-gray-700">Contact your gym</p>
                {supportEmail && (
                  <p className="flex items-center gap-1.5 truncate">
                    <Mail className="h-3 w-3 shrink-0" />
                    <span className="truncate">{supportEmail}</span>
                  </p>
                )}
                {supportPhone && (
                  <p className="flex items-center gap-1.5 truncate">
                    <Phone className="h-3 w-3 shrink-0" />
                    <span className="truncate">{supportPhone}</span>
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="mt-3 flex shrink-0 items-center justify-around border-t border-gray-200 bg-white px-4 pb-4 pt-2 text-gray-400">
            <span className="flex h-7 w-12 items-center justify-center rounded-full" style={fill}>
              <Home className="h-4 w-4" />
            </span>
            <CalendarDays className="h-4 w-4" />
            <CreditCard className="h-4 w-4" />
            <User className="h-4 w-4" />
          </div>
        </div>
      </div>
    </figure>
  );
}

/** Diagonal bands in lighter and darker shades of the brand colour, kept to the header's right side. */
function Ribbons({ color }: { color: string }) {
  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      data-testid="preview-ribbons"
    >
      <polygon points="58,0 84,0 62,100 36,100" fill={lighten(color, 0.12)} />
      <polygon points="84,0 100,0 100,30 85,100 62,100" fill={darken(color, 0.14)} />
      <polygon points="76,0 80,0 58,100 54,100" fill={lighten(color, 0.26)} />
      <polygon points="100,52 100,100 90,100" fill={lighten(color, 0.2)} />
    </svg>
  );
}

function LogoTile({
  name,
  logoUrl,
  primaryColor,
  onPrimary,
}: {
  name: string;
  logoUrl: string | null;
  primaryColor: string;
  onPrimary: string;
}) {
  // Remember which URL failed, so a new URL gets a fresh try without an effect.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = !!logoUrl && failedUrl !== logoUrl;
  const initials = brandInitials(name);

  if (showImage) {
    return (
      <img
        src={logoUrl}
        alt=""
        onError={() => setFailedUrl(logoUrl)}
        className="h-9 w-9 shrink-0 rounded-[0.6rem] bg-white object-cover"
        data-testid="preview-logo"
      />
    );
  }
  // The tile takes the header's text colour and the initials take the brand colour, so the
  // pair always contrasts (white or near-black, whichever is picked, is 4.3:1 or more).
  return (
    <span
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[0.6rem] text-sm font-bold"
      style={{ backgroundColor: onPrimary, color: primaryColor }}
      data-testid="preview-initials"
    >
      {initials}
    </span>
  );
}
