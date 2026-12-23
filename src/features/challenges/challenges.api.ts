/**
 * Challenges API
 * Challenges a gym sets and its members join; progress is counted from classes attended
 */

import apiClient from "@/api/axios";
import { CHALLENGES } from "@/api/endpoints";
import type { ApiResponse } from "@/api/axios";

// Mirrors backend ChallengeStatus, worked out from the gym's own date
export type ChallengeStatus = "UPCOMING" | "ACTIVE" | "ENDED";

// Mirrors backend ChallengeRequest
export interface ChallengeRequest {
  title: string;
  description?: string;
  category?: string;
  targetClasses: number;
  /** ISO dates, both included. */
  startDate: string;
  endDate: string;
  points: number;
}

// Mirrors backend ChallengeResponse
export interface ChallengeResponse {
  id: string;
  gymId: string;
  title: string;
  description: string | null;
  category: string | null;
  targetClasses: number;
  startDate: string;
  endDate: string;
  points: number;
  status: ChallengeStatus;
  participantCount: number;
}

// Mirrors backend ChallengeProgressResponse
export interface ChallengeParticipant {
  memberId: string;
  joinedAt: string;
  classesAttended: number;
  completed: boolean;
}

export const challengesAPI = {
  getByGym: async (gymId: string): Promise<ApiResponse<ChallengeResponse[]>> =>
    (await apiClient.get(CHALLENGES.BY_GYM(gymId))).data,

  /** Most classes attended first. */
  getParticipants: async (id: string): Promise<ApiResponse<ChallengeParticipant[]>> =>
    (await apiClient.get(CHALLENGES.PARTICIPANTS(id))).data,

  create: async (gymId: string, data: ChallengeRequest): Promise<ApiResponse<ChallengeResponse>> =>
    (await apiClient.post(CHALLENGES.BY_GYM(gymId), data)).data,

  update: async (id: string, data: ChallengeRequest): Promise<ApiResponse<ChallengeResponse>> =>
    (await apiClient.put(CHALLENGES.BY_ID(id), data)).data,

  delete: async (id: string): Promise<ApiResponse<void>> => (await apiClient.delete(CHALLENGES.BY_ID(id))).data,
};
