/**
 * Team API — the organisation's managers, staff and trainers, and their invites.
 * Maps to backend UserController (/api/users), InviteController (/api/gyms/{gymId}/invites)
 * and the public invite endpoints of AuthController (/api/auth/invite/*).
 */

import apiClient from "@/api/axios";
import type { ApiResponse } from "@/api/axios";
import { AUTH, INVITES, TRAINERS, USERS } from "@/api/endpoints";
import type { LoginResponse } from "@/auth/auth.types";

/** Roles a Gym Owner can invite (backend RolePermissions.INVITABLE_ROLES). */
export type InvitableRole = "MANAGER" | "STAFF" | "TRAINER";
export const INVITABLE_ROLES: InvitableRole[] = ["MANAGER", "STAFF", "TRAINER"];

export interface TeamMember {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  status: string;
  active: boolean;
  lastLoginAt: string | null;
}

export interface Invite {
  id: string;
  email: string;
  role: string;
  firstName: string | null;
  lastName: string | null;
  status: string;
  expiresAt: string;
  createdAt: string;
}

export interface InviteRequest {
  email: string;
  role: InvitableRole;
  firstName?: string;
  lastName?: string;
}

export interface ValidatedInvite {
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: string;
  gymName: string | null;
  invitedBy: string | null;
  expiresAt: string;
  expired: boolean;
}

export interface AcceptInviteRequest {
  inviteToken: string;
  password: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
}

/** What members see of a trainer. Mirrors backend TeamTrainerResponse. */
export interface TrainerProfile {
  id: string;
  firstName: string | null;
  lastName: string | null;
  profilePhotoUrl: string | null;
  bio: string | null;
  specializations: string[];
  certifications: string[];
  acceptingClients: boolean;
}

/** Mirrors backend TrainerProfileUpdateRequest: every field is replaced. */
export type TrainerProfileUpdate = Pick<
  TrainerProfile,
  "profilePhotoUrl" | "bio" | "specializations" | "certifications"
>;

/** Limits enforced by the backend's TrainerProfile. */
export const TRAINER_PROFILE_LIMITS = {
  bio: 1000,
  specializations: { count: 10, length: 50 },
  certifications: { count: 20, length: 100 },
} as const;

export const teamAPI = {
  getTrainerProfile: async (userId: string): Promise<ApiResponse<TrainerProfile>> =>
    (await apiClient.get(TRAINERS.PROFILE(userId))).data,
  updateTrainerProfile: async (userId: string, data: TrainerProfileUpdate): Promise<ApiResponse<TrainerProfile>> =>
    (await apiClient.put(TRAINERS.PROFILE(userId), data)).data,

  getUsers: async (): Promise<ApiResponse<TeamMember[]>> => (await apiClient.get(USERS.BASE)).data,
  activate: async (id: string): Promise<ApiResponse<TeamMember>> => (await apiClient.patch(USERS.ACTIVATE(id))).data,
  deactivate: async (id: string): Promise<ApiResponse<TeamMember>> => (await apiClient.patch(USERS.DEACTIVATE(id))).data,

  getInvites: async (gymId: string): Promise<ApiResponse<Invite[]>> => (await apiClient.get(INVITES.BASE(gymId))).data,
  invite: async (gymId: string, data: InviteRequest): Promise<ApiResponse<Invite>> =>
    (await apiClient.post(INVITES.BASE(gymId), data)).data,
  resend: async (gymId: string, inviteId: string): Promise<ApiResponse<Invite>> =>
    (await apiClient.post(INVITES.RESEND(gymId, inviteId))).data,
  revoke: async (gymId: string, inviteId: string): Promise<ApiResponse<void>> =>
    (await apiClient.delete(INVITES.BY_ID(gymId, inviteId))).data,

  validateInvite: async (token: string): Promise<ApiResponse<ValidatedInvite>> =>
    (await apiClient.get(AUTH.INVITE_VALIDATE, { params: { token } })).data,
  acceptInvite: async (data: AcceptInviteRequest): Promise<ApiResponse<LoginResponse>> =>
    (await apiClient.post(AUTH.INVITE_ACCEPT, data)).data,
};
