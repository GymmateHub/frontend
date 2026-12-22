import { useQuery } from "@tanstack/react-query";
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
