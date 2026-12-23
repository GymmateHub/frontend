/**
 * Bookings Hooks
 * React Query hooks for members' places in class sessions
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { analyticsKeys } from "@/features/analytics/analytics.hooks";
import { classKeys } from "@/features/classes/classes.hooks";
import { useToast } from "@/hooks/use-toast";
import { bookingsAPI, type BookingCreateRequest } from "./bookings.api";

export const bookingKeys = {
  all: ["bookings"] as const,
  bySchedule: (scheduleId: string) => [...bookingKeys.all, "schedule", scheduleId] as const,
};

export const useSessionBookings = (scheduleId: string) =>
  useQuery({
    queryKey: bookingKeys.bySchedule(scheduleId),
    queryFn: async () => (await bookingsAPI.getBySchedule(scheduleId)).data,
    enabled: !!scheduleId,
    // Members book from their phones while this is open.
    staleTime: 0,
  });

const useBookingMutation = <T>(run: (input: T) => Promise<unknown>, done: string, failed: string) => {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: run,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: analyticsKeys.all }); // dashboard figures derive from this
      toast({ title: done });
    },
    onError: (error: Error) => {
      toast({ title: failed, description: error.message, variant: "destructive" });
    },
    // After a refusal too: it usually means someone else changed the session.
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: bookingKeys.all });
      queryClient.invalidateQueries({ queryKey: classKeys.schedules() }); // booked counts
    },
  });
};

export const useCreateBooking = () =>
  useBookingMutation((data: BookingCreateRequest) => bookingsAPI.create(data), "Member booked", "Couldn't book the member");

export const useCancelBooking = () =>
  useBookingMutation((id: string) => bookingsAPI.cancel(id), "Booking cancelled", "Couldn't cancel the booking");

export const useCheckInBooking = () =>
  useBookingMutation((id: string) => bookingsAPI.checkIn(id), "Checked in", "Couldn't check the member in");

export const useCheckOutBooking = () =>
  useBookingMutation((id: string) => bookingsAPI.checkOut(id), "Checked out", "Couldn't check the member out");
