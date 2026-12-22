/**
 * Client-side mirror of the backend PasswordPolicyService, so people see every rule they must
 * meet while typing instead of discovering them one rejected submit at a time. The server
 * stays the source of truth (it also rejects common and previously used passwords).
 */

export const MIN_PASSWORD_LENGTH = 12;

export interface PasswordRule {
  id: string;
  label: string;
  test: (password: string) => boolean;
}

const hasRun = (password: string, step: (a: number, b: number, c: number) => boolean) => {
  const lower = password.toLowerCase();
  for (let i = 0; i < lower.length - 2; i++) {
    if (step(lower.charCodeAt(i), lower.charCodeAt(i + 1), lower.charCodeAt(i + 2))) return true;
  }
  return false;
};

export const PASSWORD_RULES: PasswordRule[] = [
  { id: "length", label: `At least ${MIN_PASSWORD_LENGTH} characters`, test: (p) => p.length >= MIN_PASSWORD_LENGTH },
  { id: "upper", label: "An uppercase letter", test: (p) => /[A-Z]/.test(p) },
  { id: "lower", label: "A lowercase letter", test: (p) => /[a-z]/.test(p) },
  { id: "digit", label: "A number", test: (p) => /\d/.test(p) },
  { id: "special", label: "A special character (e.g. ! @ # $)", test: (p) => /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(p) },
  {
    id: "sequential",
    label: "No sequences like abc or 123",
    test: (p) => !hasRun(p, (a, b, c) => b === a + 1 && c === b + 1),
  },
  {
    id: "repeated",
    label: "No repeated characters like aaa or 111",
    test: (p) => !/(.)\1\1/.test(p),
  },
];

/** The rules a password breaks, in display order. Empty means it satisfies the client-side policy. */
export function failedPasswordRules(password: string): PasswordRule[] {
  return PASSWORD_RULES.filter((rule) => !rule.test(password));
}

/** First problem as a sentence for inline form errors, or null when the password is acceptable. */
export function passwordPolicyError(password: string): string | null {
  const failed = failedPasswordRules(password);
  if (failed.length === 0) return null;
  return `Password needs: ${failed.map((r) => r.label.charAt(0).toLowerCase() + r.label.slice(1)).join("; ")}.`;
}
