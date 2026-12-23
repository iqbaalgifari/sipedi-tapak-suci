import api from "@/api/api";
import { toApiError } from "@/repository/AuthRepository";
import type { Pagination } from "@/repository/CoachingRepository";

export type UserSort = "newest" | "oldest" | "name" | "active";
export type CompletedSort = "newest" | "oldest";

export interface UserClassMembership {
  id?: string;
  class_id: string;
  class_name: string | null;
  class_type: "Tanding" | "Seni" | null;
  age_group_id: string;
  age_group_name: string | null;
  weight_class_id?: string | null;
  weight_class_name?: string | null;
  min_weight_kg?: number | null;
  max_weight_kg?: number | null;
  seni_category_id?: string | null;
  seni_category_name?: string | null;
}

export interface UserListItem {
  id: string;
  username: string;
  image: string | null;
  email: string | null;
  activation_status: "Active" | "Inactive";
  sharedWithOtherCoach?: boolean;
  classes: UserClassMembership[];
  completedCount: number;
  createdAt: string;
}

export interface UserListResponse {
  status: number;
  message: string;
  data: UserListItem[];
  pagination: Pagination;
}

export interface WeeklyStat {
  weekStart: string;
  minutes: number;
  sessions: number;
}

export interface WeekDay {
  date: string;
  trained: boolean;
  isToday: boolean;
  isFuture: boolean;
}

export interface DailyStat {
  date: string;
  minutes: number;
  sessions: number;
}

export interface HourlyStat {
  hour: number;
  label: string;
  minutes: number;
  sessions: number;
}

export interface StatsRange {
  mode: "day" | "range";
  startDate: string;
  endDate: string;
  daysCount: number;
  activeDays: number;
}

export interface UserStats {
  streak: number;
  longestStreak: number;
  totalSessions: number;
  totalMinutes: number;
  thisWeekMinutes: number;
  lastActiveAt: string | null;
  weekly: WeeklyStat[];
  weekDays: WeekDay[];
  trainedDates?: string[];
  range?: StatsRange | null;
  daily?: DailyStat[];
  hourly?: HourlyStat[];
}

export interface DateRangeParams {
  startDate?: string;
  endDate?: string;
  programId?: string;
}

export interface UserProgramSummary {
  id: string;
  program_id: string;
  status: string;
  program_name: string | null;
  period_type: string | null;
  program_status: string | null;
  start_date: string | null;
  end_date: string | null;
}

export interface UserProfile {
  user: {
    id: string;
    username: string;
    image: string | null;
    email: string | null;
    activation_status: "Active" | "Inactive";
    sharedWithOtherCoach?: boolean;
    createdAt: string;
  };
  classes: UserClassMembership[];
  programs: UserProgramSummary[];
  stats: UserStats;
}

export type ReviewStatus = "Pending" | "Approved" | "NeedsRevision";

export interface CompletedItem {
  id: number;
  trainingId: string;
  trainingName: string;
  image: string | null;
  programId: string | null;
  programName: string | null;
  minutes: number;
  estimated: boolean;
  estimatedMinutes: number | null;
  proofImageUrl: string | null;
  proofVideoUrl: string | null;
  reviewStatus?: ReviewStatus;
  coachFeedback?: string | null;
  athleteNotes?: string | null;
  reviewedAt?: string | null;
  completedAt: string;
}

export interface JournalSubmissionItem extends CompletedItem {
  userId: string;
  username: string;
  userImage: string | null;
}

export interface JournalSubmissionsParams {
  page?: number;
  limit?: number;
  status?: ReviewStatus;
  search?: string;
  withProofOnly?: boolean;
}

export interface JournalSubmissionsResponse {
  status: number;
  message: string;
  data: JournalSubmissionItem[];
  summary: {
    pending: number;
    approved: number;
    needsRevision: number;
  };
  pagination: Pagination;
}

export interface CompletedListResponse {
  status: number;
  message: string;
  data: CompletedItem[];
  pagination: Pagination;
}

export interface UserListParams {
  page?: number;
  limit?: number;
  search?: string;
  sort?: UserSort;
  status?: "Active" | "Inactive";
}

export interface CompletedListParams {
  page?: number;
  limit?: number;
  search?: string;
  sort?: CompletedSort;
  startDate?: string;
  endDate?: string;
  programId?: string;
}

export interface DashboardData {
  totals: {
    classes: number;
    tandingClasses: number;
    seniClasses: number;
    programs: number;
    publishedPrograms: number;
    trainings: number;
    exercises: number;
    users: number;
    activeUsers: number;
    pendingReviews?: number;
  };
  newUsersCount: number;
  classComposition: { Tanding: number; Seni: number };
  newUsers: {
    id: string;
    username: string;
    image: string | null;
    email: string | null;
    activation_status: "Active" | "Inactive";
    createdAt: string;
  }[];
  popularTrainings: {
    id: string;
    name: string;
    image: string | null;
    estimated_minutes: number | null;
    users: number;
  }[];
  recentSubmissions?: {
    id: number;
    userId: string;
    username: string;
    userImage: string | null;
    trainingId: string;
    trainingName: string;
    hasProof: boolean;
    reviewStatus: ReviewStatus;
    completedAt: string;
  }[];
}

export const DashboardRepository = {
  async get(): Promise<DashboardData> {
    try {
      const res = await api.get("api/dashboard");
      return res.data.data;
    } catch (error) {
      throw toApiError(error, "Gagal memuat data dashboard.");
    }
  },

  async getAll(params: UserListParams = {}): Promise<UserListResponse> {
    try {
      const { page = 1, limit = 10, search, sort = "newest", status } = params;
      const res = await api.get<UserListResponse>("api/users", {
        params: { page, limit, sort, ...(search ? { search } : {}), ...(status ? { status } : {}) },
      });
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal memuat daftar pengguna.");
    }
  },

  async createUsers(items: { name: string; email: string }[]) {
    try {
      const body = items.length === 1 ? items[0] : { items };
      const res = await api.post("api/users", body);
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal mendaftarkan pengguna.");
    }
  },

  async updateUser(userId: string, payload: { name: string; email: string }) {
    try {
      const res = await api.put(`api/users/${userId}`, payload);
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal memperbarui data pengguna.");
    }
  },

  async updateStatus(userId: string, activation_status: "Active" | "Inactive") {
    try {
      const res = await api.patch(`api/users/${userId}/status`, { activation_status });
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal mengubah status pengguna.");
    }
  },

  async removeUser(userId: string) {
    try {
      const res = await api.delete(`api/users/${userId}`);
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal menghapus pengguna.");
    }
  },

  async detachFromCoach(userId: string) {
    try {
      const res = await api.delete(`api/admin/users/${userId}/coach-links`);
      return res.data as {
        status: number;
        message: string;
        removedClasses: number;
        removedPrograms: number;
      };
    } catch (error) {
      throw toApiError(error, "Gagal mengeluarkan atlet dari binaan Anda.");
    }
  },

  async getById(id: string, params: DateRangeParams = {}): Promise<UserProfile> {
    try {
      const { startDate, endDate, programId } = params;
      const res = await api.get(`api/users/${id}`, {
        params: {
          ...(startDate ? { startDate } : {}),
          ...(endDate ? { endDate } : {}),
          ...(programId ? { programId } : {}),
        },
      });
      return res.data.data;
    } catch (error) {
      throw toApiError(error, "Gagal memuat data pengguna.");
    }
  },

  async getCompleted(id: string, params: CompletedListParams = {}): Promise<CompletedListResponse> {
    try {
      const { page = 1, limit = 10, search, sort = "newest", startDate, endDate, programId } = params;
      const res = await api.get<CompletedListResponse>(`api/users/${id}/completed`, {
        params: {
          page,
          limit,
          sort,
          ...(search ? { search } : {}),
          ...(startDate ? { startDate } : {}),
          ...(endDate ? { endDate } : {}),
          ...(programId ? { programId } : {}),
        },
      });
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal memuat riwayat latihan.");
    }
  },

  async getJournalSubmissions(params: JournalSubmissionsParams = {}): Promise<JournalSubmissionsResponse> {
    try {
      const { page = 1, limit = 15, status, search, withProofOnly } = params;
      const res = await api.get<JournalSubmissionsResponse>("api/admin/journal-reviews", {
        params: {
          page,
          limit,
          ...(status ? { status } : {}),
          ...(search ? { search } : {}),
          ...(withProofOnly ? { withProofOnly: "true" } : {}),
        },
      });
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal memuat daftar setoran latihan.");
    }
  },

  async reviewCompletedTraining(
    completedId: number,
    payload: { review_status: ReviewStatus; coach_feedback?: string | null }
  ) {
    try {
      const res = await api.patch(`api/admin/completed/${completedId}/review`, payload);
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal menyimpan pemeriksaan latihan.");
    }
  },
};
