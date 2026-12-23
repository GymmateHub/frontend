/**
 * Reviews API
 * Members' ratings and reviews of the classes they attended
 */

import apiClient from "@/api/axios";
import { REVIEWS } from "@/api/endpoints";
import type { ApiResponse } from "@/api/axios";

// Mirrors backend RatingSummary
export interface RatingSummary {
  /** To one decimal; 0 when nobody has rated. */
  average: number;
  count: number;
}

// Mirrors backend RatingsResponse
export interface Ratings {
  gym: RatingSummary;
  trainers: (RatingSummary & { trainerId: string })[];
}

// Mirrors backend StaffReviewPage.Item
export interface StaffReview {
  id: string;
  memberId: string;
  memberName: string | null;
  className: string | null;
  classStartTime: string | null;
  trainerId: string | null;
  gymRating: number;
  gymComment: string | null;
  trainerRating: number | null;
  trainerComment: string | null;
  /** Members don't see the comments; the stars still count. */
  commentsHidden: boolean;
  createdAt: string;
}

// Mirrors backend StaffReviewPage
export interface StaffReviewPage {
  reviews: StaffReview[];
  hasMore: boolean;
}

export const reviewsAPI = {
  getRatings: async (gymId: string): Promise<ApiResponse<Ratings>> => (await apiClient.get(REVIEWS.RATINGS(gymId))).data,

  /** Newest first, 20 a page. */
  getForStaff: async (gymId: string, page: number): Promise<ApiResponse<StaffReviewPage>> =>
    (await apiClient.get(REVIEWS.FOR_STAFF(gymId), { params: { page } })).data,

  setCommentsHidden: async (id: string, commentsHidden: boolean): Promise<ApiResponse<void>> =>
    (await apiClient.put(REVIEWS.VISIBILITY(id), { commentsHidden })).data,
};
