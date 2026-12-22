import { PASSWORD_RULES } from "../../utils/passwordPolicy";

/** Live checklist of the password rules; each turns green as the typed password meets it. */
export default function PasswordRequirements({ password }: { password: string }) {
  return (
    <ul className="mt-2 grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2" aria-label="Password requirements">
      {PASSWORD_RULES.map((rule) => {
        const met = rule.test(password);
        const started = password.length > 0;
        return (
          <li
            key={rule.id}
            data-met={met}
            className={`flex items-center gap-1.5 text-xs ${
              !started ? "text-gray-500 dark:text-gray-400" : met ? "text-success-600 dark:text-success-400" : "text-error-500"
            }`}
          >
            <span aria-hidden="true">{started ? (met ? "\u2713" : "\u2717") : "\u2022"}</span>
            <span>{rule.label}</span>
          </li>
        );
      })}
    </ul>
  );
}
