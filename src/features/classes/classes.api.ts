/**
 * Classes API
 * API functions for class management
 */

import apiClient from "@/api/axios";
import { CLASSES, CLASS_SCHEDULES, CLASS_CATEGORIES, TRAINERS } from "@/api/endpoints";
import type { ApiResponse } from "@/api/axios";

// Class Types
export interface Class {
  id: string;
  name: string;
  instructor: string;
  date: string;
  time: string;
  duration: number;
  capacity: number;
  enrolled: number;
  price: number;
  description: string;
  category: string;
}

export interface ClassResponse {
  id: string;
  gymId: string;
  name: string;
  description: string;
  categoryId: string;
  categoryName: string;
  defaultDuration: number;
  defaultCapacity: number;
  /** What the backend sends today; null when the class has no limit. */
  capacity?: number | null;
  difficultyLevel: string;
  caloriesBurnedEstimate: number;
  equipmentNeeded: string[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

// Mirrors backend ScheduleResponse (classes/api/dto/ScheduleResponse.java)
export interface ClassScheduleResponse {
  id: string;
  /** Undefined on backends that don't send it yet. */
  gymId?: string;
  classId: string;
  trainerId: string | null;
  areaId: string | null;
  startTime: string; // ISO datetime
  endTime: string; // ISO datetime
  capacityOverride: number | null;
  /** Confirmed bookings. */
  bookedCount?: number | null;
  priceOverride: number | null;
  status: string;
  cancellationReason: string | null;
  /** When members can start checking in with a code. Undefined on backends without check-in codes. */
  checkInOpensAt?: string | null;
  instructorNotes: string | null;
  adminNotes: string | null;
}

// Mirrors backend TeamTrainerResponse: the trainers a session can be given to.
export interface TeamTrainer {
  id: string;
  firstName: string | null;
  lastName: string | null;
}

// Mirrors backend CategoryResponse (scheduling/internal/application/dto/CategoryResponse.java)
export interface ClassCategoryResponse {
  id: string;
  gymId: string;
  name: string;
  description: string | null;
  color: string | null;
  icon: string | null;
}

export interface ClassCreateRequest {
  gymId?: string;
  name: string;
  description?: string;
  categoryId?: string;
  defaultDuration?: number;
  defaultCapacity?: number;
  durationMinutes?: number;
  capacity?: number;
  /** An update replaces these too: send the class's current values to keep them. */
  price?: number | null;
  creditsRequired?: number | null;
  difficultyLevel?: string;
  caloriesBurnedEstimate?: number;
  equipmentNeeded?: string[];
}

// Mirrors backend CreateScheduleRequest (classes/api/dto/CreateScheduleRequest.java)
export interface ClassScheduleCreateRequest {
  gymId: string;
  classId: string;
  trainerId?: string;
  areaId?: string;
  startTime: string; // ISO datetime
  endTime: string; // ISO datetime
  capacityOverride?: number;
  priceOverride?: number;
}

// Mirrors backend CreateCategoryRequest; without gymId the category goes to the signed-in user's gym.
export interface ClassCategoryCreateRequest {
  gymId?: string;
  name: string;
  description?: string;
  color?: string;
}

/**
 * Classes API Functions
 */
export const classesAPI = {
  // Classes
  getAll: async (gymId: string): Promise<ApiResponse<ClassResponse[]>> => {
    const response = await apiClient.get(CLASSES.BY_GYM(gymId));
    return response.data;
  },

  getById: async (id: string): Promise<ApiResponse<ClassResponse>> => {
    const response = await apiClient.get(CLASSES.BY_ID(id));
    return response.data;
  },

  create: async (data: ClassCreateRequest): Promise<ApiResponse<ClassResponse>> => {
    const response = await apiClient.post(CLASSES.BASE, data);
    return response.data;
  },

  update: async (
    id: string,
    data: Partial<ClassCreateRequest>
  ): Promise<ApiResponse<ClassResponse>> => {
    const response = await apiClient.put(CLASSES.BY_ID(id), data);
    return response.data;
  },

  delete: async (id: string): Promise<ApiResponse<void>> => {
    const response = await apiClient.delete(CLASSES.BY_ID(id));
    return response.data;
  },

  // Schedules
  getSchedules: async (gymId: string): Promise<ApiResponse<ClassScheduleResponse[]>> => {
    const response = await apiClient.get(CLASS_SCHEDULES.BY_GYM(gymId));
    return response.data;
  },

  getScheduleById: async (id: string): Promise<ApiResponse<ClassScheduleResponse>> => {
    const response = await apiClient.get(CLASS_SCHEDULES.BY_ID(id));
    return response.data;
  },

  createSchedule: async (
    data: ClassScheduleCreateRequest
  ): Promise<ApiResponse<ClassScheduleResponse>> => {
    const response = await apiClient.post(CLASS_SCHEDULES.BASE, data);
    return response.data;
  },

  updateSchedule: async (
    id: string,
    data: Partial<ClassScheduleCreateRequest>
  ): Promise<ApiResponse<ClassScheduleResponse>> => {
    const response = await apiClient.put(CLASS_SCHEDULES.BY_ID(id), data);
    return response.data;
  },

  deleteSchedule: async (id: string): Promise<ApiResponse<void>> => {
    const response = await apiClient.delete(CLASS_SCHEDULES.BY_ID(id));
    return response.data;
  },

  /** The sessions the signed-in trainer teaches, at any gym, from a week ago on. */
  getMySchedules: async (): Promise<ApiResponse<ClassScheduleResponse[]>> => {
    const response = await apiClient.get(CLASS_SCHEDULES.MINE);
    return response.data;
  },

  claimSchedule: async (id: string): Promise<ApiResponse<ClassScheduleResponse>> => {
    const response = await apiClient.post(CLASS_SCHEDULES.CLAIM(id));
    return response.data;
  },

  handBackSchedule: async (id: string): Promise<ApiResponse<ClassScheduleResponse>> => {
    const response = await apiClient.delete(CLASS_SCHEDULES.CLAIM(id));
    return response.data;
  },

  getTeamTrainers: async (): Promise<ApiResponse<TeamTrainer[]>> => {
    const response = await apiClient.get(TRAINERS.TEAM);
    return response.data;
  },

  // Categories
  getCategories: async (gymId: string): Promise<ApiResponse<ClassCategoryResponse[]>> => {
    const response = await apiClient.get(CLASS_CATEGORIES.BY_GYM(gymId));
    return response.data;
  },

  getCategoryById: async (id: string): Promise<ApiResponse<ClassCategoryResponse>> => {
    const response = await apiClient.get(CLASS_CATEGORIES.BY_ID(id));
    return response.data;
  },

  createCategory: async (
    data: ClassCategoryCreateRequest
  ): Promise<ApiResponse<ClassCategoryResponse>> => {
    const response = await apiClient.post(CLASS_CATEGORIES.BASE, data);
    return response.data;
  },

  updateCategory: async (
    id: string,
    data: Partial<ClassCategoryCreateRequest>
  ): Promise<ApiResponse<ClassCategoryResponse>> => {
    const response = await apiClient.put(CLASS_CATEGORIES.BY_ID(id), data);
    return response.data;
  },

  deleteCategory: async (id: string): Promise<ApiResponse<void>> => {
    const response = await apiClient.delete(CLASS_CATEGORIES.BY_ID(id));
    return response.data;
  },
};

export default classesAPI;
