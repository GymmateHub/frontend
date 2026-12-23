/**
 * Challenges Hooks
 * React Query hooks for a gym's challenges
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { challengesAPI, type ChallengeRequest } from "./challenges.api";

export const challengeKeys = {
  all: ["challenges"] as const,
  byGym: (gymId: string) => [...challengeKeys.all, "gym", gymId] as const,
  participants: (id: string) => [...challengeKeys.all, "participants", id] as const,
};

export const useChallenges = (gymId: string) =>
  useQuery({
    queryKey: challengeKeys.byGym(gymId),
    queryFn: async () => (await challengesAPI.getByGym(gymId)).data,
    enabled: !!gymId,
  });

export const useChallengeParticipants = (id: string) =>
  useQuery({
    queryKey: challengeKeys.participants(id),
    queryFn: async () => (await challengesAPI.getParticipants(id)).data,
    // Members join and attend classes while this is open.
    staleTime: 0,
  });

/** The page shows a failure next to the form, so only success gets a toast. */
const useChallengeMutation = <T>(run: (input: T) => Promise<unknown>, done: string) => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: run,
    onSuccess: () => toast({ title: done }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: challengeKeys.all }),
  });
};

export const useCreateChallenge = () =>
  useChallengeMutation(
    ({ gymId, data }: { gymId: string; data: ChallengeRequest }) => challengesAPI.create(gymId, data),
    "Challenge created"
  );

export const useUpdateChallenge = () =>
  useChallengeMutation(
    ({ id, data }: { id: string; data: ChallengeRequest }) => challengesAPI.update(id, data),
    "Challenge updated"
  );

export const useDeleteChallenge = () =>
  useChallengeMutation((id: string) => challengesAPI.delete(id), "Challenge deleted");
