/**
 * Platform admin hooks (SUPER_ADMIN only endpoints)
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient, { ApiResponse } from "@/api/axios";
import { ADMIN } from "@/api/endpoints";
import type { SubscriptionResponse } from "@/features/billing";
import { useToast } from "@/hooks/use-toast";

export interface OrganisationSummary {
  id: string;
  name: string;
  slug: string;
  contactEmail: string | null;
  subscriptionPlan: string | null;
  subscriptionStatus: string | null;
  gymCount: number;
  createdAt: string;
}

export interface PlatformOverview {
  totalOrganisations: number;
  totalGyms: number;
  totalUsers: number;
  totalOwners: number;
  totalMembers: number;
  recentOrganisations: OrganisationSummary[];
}

export interface TenantSummary {
  id: string;
  name: string;
  slug: string;
  ownerName: string | null;
  contactEmail: string | null;
  gymCount: number;
  memberCount: number;
  plan: string | null;
  status: "active" | "suspended" | "pending";
  createdAt: string;
}

/** Mirrors backend AdminOrganisationResponse. */
export interface AdminOrganisation {
  details: {
    organisation: {
      id: string;
      name: string;
      slug: string;
      contactEmail: string | null;
      ownerUserId: string | null;
      subscriptionPlan: string | null;
      subscriptionStatus: string | null;
      active: boolean;
      createdAt: string;
    };
    gymCount: number;
    maxGyms: number;
    memberCount: number;
    maxMembers: number;
    staffCount: number;
    maxStaff: number;
  };
  /** Null when the organisation has no subscription. */
  subscription: SubscriptionResponse | null;
}

/** Mirrors backend AdminChangePlanRequest. */
export interface ChangePlanRequest {
  tierName: string;
  /** Local date-time, e.g. 2027-12-31T23:59:59. */
  expiresAt: string;
}

export function useAdminOrganisation(id: string) {
  return useQuery({
    queryKey: ["admin", "organisations", id],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<AdminOrganisation>>(ADMIN.ORGANISATION(id));
      return response.data.data;
    },
  });
}

export function useChangeOrganisationPlan(id: string) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (request: ChangePlanRequest) => {
      const response = await apiClient.put<ApiResponse<AdminOrganisation>>(ADMIN.ORGANISATION_PLAN(id), request);
      return response.data.data;
    },
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ["admin"] });
      toast({
        title: "Plan updated",
        description: `${updated.details.organisation.name} is now on ${updated.subscription?.tierDisplayName}.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Couldn't change the plan",
        description: error.message || "Please try again.",
        variant: "destructive",
      });
    },
  });
}

export function useTenants() {
  return useQuery({
    queryKey: ["admin", "organisations"],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<TenantSummary[]>>(
        ADMIN.ORGANISATIONS
      );
      return response.data.data;
    },
  });
}

export function usePlatformOverview() {
  return useQuery({
    queryKey: ["admin", "overview"],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<PlatformOverview>>(
        ADMIN.OVERVIEW
      );
      return response.data.data;
    },
  });
}
