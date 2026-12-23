/**
 * Reviews Hooks
 * React Query hooks for a gym's reviews
 */

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { reviewsAPI } from "./reviews.api";

export const reviewKeys = {
  all: ["reviews"] as const,
  ratings: (gymId: string) => [...reviewKeys.all, "ratings", gymId] as const,
  byGym: (gymId: string) => [...reviewKeys.all, "gym", gymId] as const,
};

export const useRatings = (gymId: string) =>
  useQuery({
    queryKey: reviewKeys.ratings(gymId),
    queryFn: async () => (await reviewsAPI.getRatings(gymId)).data,
    enabled: !!gymId,
  });

export const useStaffReviews = (gymId: string) =>
  useInfiniteQuery({
    queryKey: reviewKeys.byGym(gymId),
    queryFn: async ({ pageParam }) => (await reviewsAPI.getForStaff(gymId, pageParam)).data,
    initialPageParam: 0,
    getNextPageParam: (last, pages) => (last.hasMore ? pages.length : undefined),
    enabled: !!gymId,
  });

export const useSetCommentsHidden = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: ({ id, hidden }: { id: string; hidden: boolean }) => reviewsAPI.setCommentsHidden(id, hidden),
    onSuccess: (_, { hidden }) => toast({ title: hidden ? "Comments hidden from members" : "Members can see the comments again" }),
    onError: (error: Error) => toast({ title: "Couldn't change the review", description: error.message, variant: "destructive" }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: reviewKeys.all }),
  });
};
