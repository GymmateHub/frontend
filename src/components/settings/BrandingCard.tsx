import { useState, type FormEvent } from "react";
import { ImageIcon, Info, Loader2, Palette, Save } from "lucide-react";
import { useOrganisationWhitelabel, useSaveOrganisationBranding } from "../../features/whitelabel/whitelabel.hooks";
import {
  BRANDING_MAX_LENGTH,
  brandingFrom,
  type BrandingValues,
  type WhitelabelSettingsResponse,
} from "../../features/whitelabel/whitelabel.api";
import { DEFAULT_BRAND_COLOR, fillVisibility, isHexColor, normalizeHexColor } from "../../features/whitelabel/brandColor";
import { safeLogoUrl, validateBranding } from "../../features/whitelabel/validateBranding";
import MemberAppPreview from "./MemberAppPreview";
import { cardClass, inputClass, labelClass, primaryButtonClass } from "./styles";

const hintClass = "mt-1.5 text-xs text-gray-500 dark:text-gray-400";
const errorClass = "mt-1.5 text-xs text-error-600 dark:text-error-400";

interface BrandingCardProps {
  /** Cache key for the organisation being edited (a platform admin's acting organisation, or the user's own). */
  orgKey: string;
  /** Shown in the preview when no brand name is set, as the app does. */
  fallbackName?: string;
}

/** Organisation branding for the member app. Render only for users who pass `canEditBranding`. */
export default function BrandingCard({ orgKey, fallbackName }: BrandingCardProps) {
  const { data, isLoading, isError, refetch } = useOrganisationWhitelabel(orgKey);

  return (
    <section className={cardClass} aria-labelledby="branding-heading">
      <div className="flex items-center gap-3 mb-5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-100 dark:bg-brand-500/20">
          <Palette className="h-5 w-5 text-brand-600 dark:text-brand-400" />
        </div>
        <div>
          <h2 id="branding-heading" className="text-base font-semibold text-gray-800 dark:text-white/90">
            Branding
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            How your gym looks in the member app. It applies to every gym in your organisation.
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="animate-pulse space-y-3" aria-busy="true">
          <div className="h-10 rounded bg-gray-100 dark:bg-gray-800" />
          <div className="h-10 rounded bg-gray-100 dark:bg-gray-800" />
          <div className="h-10 w-2/3 rounded bg-gray-100 dark:bg-gray-800" />
        </div>
      ) : isError || !data ? (
        <div
          role="alert"
          className="rounded-xl border border-error-200 bg-error-50 p-4 text-sm text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-400"
        >
          Couldn't load your branding.{" "}
          <button type="button" onClick={() => refetch()} className="font-medium underline">
            Try again
          </button>
        </div>
      ) : (
        <BrandingForm key={orgKey} settings={data} orgKey={orgKey} fallbackName={fallbackName} />
      )}
    </section>
  );
}

type Field = keyof BrandingValues;

function BrandingForm({
  settings,
  orgKey,
  fallbackName,
}: {
  settings: WhitelabelSettingsResponse;
  orgKey: string;
  fallbackName?: string;
}) {
  const save = useSaveOrganisationBranding(orgKey);
  const [values, setValues] = useState<BrandingValues>(() => brandingFrom(settings));
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [failedLogo, setFailedLogo] = useState<string | null>(null);

  const errors = validateBranding(values);
  const errorFor = (field: Field) => (submitted || touched[field] ? errors[field] : undefined);
  const update = (field: Field, value: string) => setValues((current) => ({ ...current, [field]: value }));
  const touch = (field: Field) => () => setTouched((current) => ({ ...current, [field]: true }));

  const primary = isHexColor(values.primaryColor) ? normalizeHexColor(values.primaryColor) : DEFAULT_BRAND_COLOR;
  const secondary = isHexColor(values.secondaryColor) ? normalizeHexColor(values.secondaryColor) : primary;
  const logo = safeLogoUrl(values.logoUrl);
  const logoFailed = !!logo && failedLogo === logo;
  const visibility = fillVisibility(primary);
  const previewName = values.brandName.trim() || fallbackName?.trim() || "Your gym";

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length > 0) return;
    try {
      await save.mutateAsync({ ...values, logoUrl: logo ?? "" });
    } catch {
      // error toast is shown by the hook
    }
  };

  const logoError = errorFor("logoUrl");
  const emailError = errorFor("supportEmail");

  return (
    <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_17rem] lg:grid-rows-[auto_1fr]">
      <div className="space-y-4">
        <div>
          <label htmlFor="brand-name" className={labelClass}>Brand Name</label>
          <input
            id="brand-name"
            type="text"
            value={values.brandName}
            onChange={(e) => update("brandName", e.target.value)}
            maxLength={BRANDING_MAX_LENGTH.brandName}
            className={inputClass}
            placeholder={fallbackName || "Iron Temple"}
            aria-describedby="brand-name-hint"
          />
          <p id="brand-name-hint" className={hintClass}>
            Members see this instead of your gym's name. Leave it empty to use the gym's name.
          </p>
        </div>

        <div>
          <label htmlFor="brand-logo-url" className={labelClass}>Logo URL</label>
          <div className="flex items-center gap-3">
            <div className="flex h-[2.625rem] w-[2.625rem] shrink-0 items-center justify-center overflow-hidden rounded-lg border border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-800">
              {logo && !logoFailed ? (
                <img src={logo} alt="Logo preview" onError={() => setFailedLogo(logo)} className="h-full w-full object-cover" />
              ) : (
                <ImageIcon className="h-5 w-5 text-gray-300 dark:text-gray-600" />
              )}
            </div>
            <input
              id="brand-logo-url"
              type="url"
              inputMode="url"
              value={values.logoUrl}
              onChange={(e) => update("logoUrl", e.target.value)}
              onBlur={touch("logoUrl")}
              maxLength={BRANDING_MAX_LENGTH.logoUrl}
              className={`${inputClass} min-w-0`}
              placeholder="https://yourgym.com/logo.png"
              aria-invalid={!!logoError}
              aria-describedby="brand-logo-url-hint"
            />
          </div>
          <p id="brand-logo-url-hint" className={logoError ? errorClass : hintClass}>
            {logoError ??
              (logoFailed
                ? "Couldn't load an image from this link. Check that it opens in your browser."
                : "A link to a square image works best. Without one, members see your initials.")}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ColorField
            id="brand-primary-color"
            label="Primary Colour"
            value={values.primaryColor}
            pickerFallback={DEFAULT_BRAND_COLOR}
            error={errorFor("primaryColor")}
            hint="Fills the header, buttons and membership card. Leave it empty for GymMateHub blue."
            onChange={(value) => update("primaryColor", value)}
            onBlur={touch("primaryColor")}
          />
          <ColorField
            id="brand-secondary-color"
            label="Secondary Colour"
            value={values.secondaryColor}
            pickerFallback={primary}
            error={errorFor("secondaryColor")}
            hint="Used for small accents. Leave it empty to match the primary colour."
            onChange={(value) => update("secondaryColor", value)}
            onBlur={touch("secondaryColor")}
          />
        </div>

        {visibility !== "ok" && (
          <div
            role="status"
            className="flex gap-2 rounded-lg border border-warning-200 bg-warning-50 p-3 text-xs text-warning-700 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-400"
          >
            <Info className="h-4 w-4 shrink-0" />
            <p>
              {visibility === "too-light"
                ? "This colour is very light, so it can blend into a light screen. The app makes it slightly darker there."
                : "This colour is very dark, so it can blend into a dark screen. The app makes it slightly lighter in dark mode."}
            </p>
          </div>
        )}

        <div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="brand-support-email" className={labelClass}>Support Email</label>
              <input
                id="brand-support-email"
                type="email"
                value={values.supportEmail}
                onChange={(e) => update("supportEmail", e.target.value)}
                onBlur={touch("supportEmail")}
                maxLength={BRANDING_MAX_LENGTH.supportEmail}
                className={inputClass}
                placeholder="help@yourgym.com"
                aria-invalid={!!emailError}
                aria-describedby={emailError ? "brand-support-email-error" : "brand-support-hint"}
              />
              {emailError && (
                <p id="brand-support-email-error" className={errorClass}>{emailError}</p>
              )}
            </div>
            <div>
              <label htmlFor="brand-support-phone" className={labelClass}>Support Phone</label>
              <input
                id="brand-support-phone"
                type="tel"
                value={values.supportPhone}
                onChange={(e) => update("supportPhone", e.target.value)}
                maxLength={BRANDING_MAX_LENGTH.supportPhone}
                className={inputClass}
                placeholder="+234 800 000 0000"
                aria-describedby="brand-support-hint"
              />
            </div>
          </div>
          <p id="brand-support-hint" className={hintClass}>Members see these under “Contact your gym”.</p>
        </div>
      </div>

      <div className="flex items-start justify-end lg:col-start-1">
        <button type="submit" disabled={save.isPending} className={primaryButtonClass}>
          {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Branding
        </button>
      </div>

      <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <div className="lg:sticky lg:top-24">
          <p className="mb-3 text-sm font-medium text-gray-700 dark:text-gray-300">Member app preview</p>
          <MemberAppPreview
            brandName={previewName}
            logoUrl={logo}
            primaryColor={primary}
            secondaryColor={secondary}
            supportEmail={values.supportEmail.trim()}
            supportPhone={values.supportPhone.trim()}
          />
        </div>
      </div>
    </form>
  );
}

function ColorField({
  id,
  label,
  value,
  pickerFallback,
  error,
  hint,
  onChange,
  onBlur,
}: {
  id: string;
  label: string;
  value: string;
  /** What the colour picker shows while the text field is empty or mid-edit. */
  pickerFallback: string;
  error?: string;
  hint: string;
  onChange: (value: string) => void;
  onBlur: () => void;
}) {
  const pickerValue = (isHexColor(value) ? value.trim() : pickerFallback).toLowerCase();
  return (
    <div>
      <label htmlFor={id} className={labelClass}>{label}</label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label} picker`}
          value={pickerValue}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="h-[2.625rem] w-12 shrink-0 cursor-pointer rounded-lg border border-gray-200 bg-white p-1 dark:border-gray-700 dark:bg-gray-900"
        />
        <input
          id={id}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          maxLength={7}
          spellCheck={false}
          autoComplete="off"
          className={`${inputClass} min-w-0 tabular-nums`}
          placeholder={pickerFallback}
          aria-invalid={!!error}
          aria-describedby={`${id}-hint`}
        />
      </div>
      <p id={`${id}-hint`} className={error ? errorClass : hintClass}>{error ?? hint}</p>
    </div>
  );
}
