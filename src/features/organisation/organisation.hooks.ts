import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { organisationAPI } from "./organisation.api";

export const organisationKeys = {
  all: ["organisation"] as const,
  /** `orgKey` keeps a platform admin's acting organisation apart from their own. */
  current: (orgKey: string) => [...organisationKeys.all, "current", orgKey] as const,
};

/** The signed-in user's organisation (`org:view`). */
export const useCurrentOrganisation = (orgKey: string, enabled = true) => {
  return useQuery({
    queryKey: organisationKeys.current(orgKey),
    enabled,
    queryFn: async () => {
      const response = await organisationAPI.getCurrent();
      return response.data;
    },
  });
};

/** Lists the organisation's gyms in the public directory, or takes them out (`org:billing`). The card shows errors. */
export const useSetDirectoryListed = (orgKey: string) => {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (listed: boolean) => {
      const response = await organisationAPI.setDirectoryListed(listed);
      return response.data;
    },
    onSuccess: (saved, listed) => {
      queryClient.setQueryData(organisationKeys.current(orgKey), saved);
      toast(
        listed
          ? { title: "You're in the directory", description: "Anyone with the app can now find your gym." }
          : { title: "You're out of the directory", description: "Your gym no longer shows to people who aren't members." }
      );
    },
  });
};
