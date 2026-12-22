import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { whitelabelAPI, type BrandingValues } from "./whitelabel.api";

export const whitelabelKeys = {
  all: ["whitelabel"] as const,
  /** `orgKey` keeps a platform admin's acting organisation apart from their own. */
  organisation: (orgKey: string) => [...whitelabelKeys.all, "organisation", orgKey] as const,
};

/** Organisation-level white-label settings (`org:manage`). */
export const useOrganisationWhitelabel = (orgKey: string, enabled = true) => {
  return useQuery({
    queryKey: whitelabelKeys.organisation(orgKey),
    enabled,
    queryFn: async () => {
      const response = await whitelabelAPI.getOrganisationSettings();
      return response.data;
    },
  });
};

/** Saves branding only; SMTP, WhatsApp and newsletter settings are sent back unchanged. */
export const useSaveOrganisationBranding = (orgKey: string) => {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (branding: BrandingValues) => {
      const response = await whitelabelAPI.saveOrganisationBranding(branding);
      return response.data;
    },
    onSuccess: (saved) => {
      queryClient.setQueryData(whitelabelKeys.organisation(orgKey), saved);
      toast({ title: "Branding saved", description: "It applies to every gym in your organisation." });
    },
    onError: (error: Error) => {
      toast({ title: "Couldn't save branding", description: error.message, variant: "destructive" });
    },
  });
};
