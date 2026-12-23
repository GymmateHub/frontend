/**
 * Bookings API
 * Members' places in class sessions
 */

import apiClient from "@/api/axios";
import { BOOKINGS } from "@/api/endpoints";
import type { ApiResponse } from "@/api/axios";

// Mirrors backend BookingStatus. WAITLISTED only appears on old, closed rows.
export type BookingStatus = "CONFIRMED" | "CANCELLED" | "COMPLETED" | "NO_SHOW" | "WAITLISTED";

// Mirrors backend BookingResponse
export interface BookingResponse {
  id: string;
  memberId: string;
  classScheduleId: string;
  bookingDate: string;
  status: BookingStatus;
  creditsUsed: number | null;
  memberNotes: string | null;
  /** ISO local date-times; undefined on backends that don't send them yet. */
  checkedInAt?: string | null;
  checkedOutAt?: string | null;
}

// Mirrors backend CreateBookingRequest
export interface BookingCreateRequest {
  gymId: string;
  memberId: string;
  scheduleId: string;
}

export const bookingsAPI = {
  getBySchedule: async (scheduleId: string): Promise<ApiResponse<BookingResponse[]>> => {
    const response = await apiClient.get(BOOKINGS.BY_SCHEDULE(scheduleId));
    return response.data;
  },

  create: async (data: BookingCreateRequest): Promise<ApiResponse<BookingResponse>> => {
    const response = await apiClient.post(BOOKINGS.BASE, data);
    return response.data;
  },

  cancel: async (id: string): Promise<ApiResponse<BookingResponse>> => {
    const response = await apiClient.put(BOOKINGS.CANCEL(id), null, {
      params: { reason: "Cancelled by the gym" },
    });
    return response.data;
  },

  checkIn: async (id: string): Promise<ApiResponse<BookingResponse>> => {
    const response = await apiClient.put(BOOKINGS.CHECK_IN(id));
    return response.data;
  },

  checkOut: async (id: string): Promise<ApiResponse<BookingResponse>> => {
    const response = await apiClient.put(BOOKINGS.CHECK_OUT(id));
    return response.data;
  },
};
