import { useState } from "react";
import { Building2, ChevronDown, Loader2 } from "lucide-react";
import { useAuth } from "../../auth/auth.store";
import { useActiveGym } from "../../features/gyms/useActiveGym";
import { useToast } from "../../hooks/use-toast";

/**
 * Which of the organisation's locations the dashboard works on. Every gym-scoped page (members,
 * classes, plans, settings…) follows it. Hidden while the organisation has a single location.
 */
export default function GymLocationSwitcher() {
  const { switchGym } = useAuth();
  const { gyms, gym } = useActiveGym();
  const { toast } = useToast();
  const [switching, setSwitching] = useState(false);

  if (!gym || gyms.length < 2) return null;

  const handleChange = async (id: string) => {
    if (id === gym.id) return;
    setSwitching(true);
    try {
      await switchGym(id);
    } catch (error) {
      toast({
        title: "Couldn't switch location",
        description: error instanceof Error ? error.message : undefined,
        variant: "destructive",
      });
    } finally {
      setSwitching(false);
    }
  };

  return (
    <div className="relative flex items-center">
      <Building2 className="pointer-events-none absolute left-3 h-4 w-4 text-gray-400" aria-hidden="true" />
      <label htmlFor="gym-location-switcher" className="sr-only">
        Gym location
      </label>
      <select
        id="gym-location-switcher"
        value={gym.id}
        disabled={switching}
        onChange={(e) => handleChange(e.target.value)}
        className="h-11 max-w-[15rem] appearance-none truncate rounded-lg border border-gray-200 bg-white pl-9 pr-9 text-sm font-medium text-gray-700 hover:border-brand-300 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:opacity-60 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300 dark:hover:border-brand-700"
      >
        {gyms.map((g) => (
          <option key={g.id} value={g.id}>
            {g.active === false ? `${g.name} (inactive)` : g.name}
          </option>
        ))}
      </select>
      {switching ? (
        <Loader2 className="pointer-events-none absolute right-3 h-4 w-4 animate-spin text-gray-400" aria-hidden="true" />
      ) : (
        <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-gray-400" aria-hidden="true" />
      )}
    </div>
  );
}
