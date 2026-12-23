import axios from "axios";
import api, { apiUrl } from "@/lib/api";
import { tokenStore } from "@/lib/tokenStore";

const messageOf = (error: unknown, fallback: string) => {
  if (axios.isAxiosError(error)) {
    return error.response?.data?.message ?? error.message ?? fallback;
  }
  if (typeof error === "string") return error;
  return (error as { message?: string })?.message ?? fallback;
};

export class AuthRepository {
  async GoogleAuth(idToken: string) {
    try {
      const response = await axios.post(
        `${apiUrl}auth/google`,
        { id_token: idToken },
        { headers: { "x-client-platform": "app" } }
      );
      if (response.status === 200 || response.status === 201) {
        tokenStore.set(response.data.data.refresh_token);
        return response.data;
      }
      return [];
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        throw {
          message: error.response?.data?.message || "Gagal masuk dengan Google.",
          errors: error.response?.data?.errors || null,
          status: error.response?.status || 500,
        };
      }
      throw { message: "Terjadi kesalahan tak terduga.", errors: null, status: 500 };
    }
  }

  async Logout() {
    try {
      const response = await api.delete(`auth/logout`);
      tokenStore.clear();
      return response.data;
    } catch (error: unknown) {
      tokenStore.clear();
      throw messageOf(error, "Gagal keluar dari akun.");
    }
  }

  async Token() {
    const token = tokenStore.get();
    try {
      const response = await axios.post(
        `${apiUrl}auth/refresh-token`,
        { refreshToken: token },
        { headers: { "x-client-platform": "app" } }
      );
      if (response.status === 200) return response.data;
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        throw {
          message: error.response?.data?.message || "Sesi berakhir. Silakan masuk lagi.",
          errors: error.response?.data?.errors || null,
          status: error.response?.status || 500,
        };
      }
      throw { message: "Terjadi kesalahan tak terduga.", errors: null, status: 500 };
    }
  }

  async GetProfile() {
    const response = await api.get(`profile`);
    return response.data;
  }

  async UpdateImage(formData: FormData) {
    const response = await api.put(`profile/image`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
  }

  async DeleteImage() {
    const response = await api.delete(`profile/image`);
    return response.data;
  }

  async UpdateUserProfile(formData: FormData) {
    const response = await api.put(`profile`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
  }
}

export class MartialArtRepository {
  async GetMyPrograms() {
    const response = await api.get(`me/programs`);
    return response.data;
  }
  async GetPublicPrograms(search?: string) {
    const response = await api.get(`me/public-programs`, {
      params: search ? { search } : undefined,
    });
    return response.data;
  }
  async EnrollPublicProgram(programId: string) {
    const response = await api.post(`me/programs/${programId}/enroll`, {});
    return response.data;
  }
  async GetMyProgramSchedules(programId: string) {
    const response = await api.get(`me/programs/${programId}/schedules`);
    return response.data;
  }
  async GetMyTodaySchedules() {
    const response = await api.get(`me/schedules/today`);
    return response.data;
  }
  async StartTraining(
    trainingId: string,
    extra?: { program_id?: string | null; program_schedule_id?: string | null }
  ) {
    const response = await api.post(`api/start-training/${trainingId}`, extra ?? {});
    return response.data;
  }
  async RestartTraining() {
    const response = await api.put(`api/restart-training`, {});
    return response.data;
  }
  async FinishExercise(exerciseId: string) {
    const response = await api.put(`api/finish-exercise/${exerciseId}`, {});
    return response.data;
  }
  async CompleteTraining(trainingId: string, payload?: FormData | { athlete_notes?: string }) {
    const isFormData = typeof FormData !== "undefined" && payload instanceof FormData;
    const response = await api.post(
      `api/complete-training/${trainingId}`,
      payload ?? {},
      {
        ...(isFormData ? { headers: { "Content-Type": "multipart/form-data" } } : {}),
        timeout: 120000,
      }
    );
    return response.data;
  }
  async CheckCompletionStatus(trainingId: string) {
    const response = await api.get(`api/check-completion-status/${trainingId}`);
    return response.data;
  }
  async GetAllFinishedTrainingByDate(date: string) {
    const response = await api.get(`api/get-all-completed-training-by-date/${date}`);
    return response.data;
  }
  async GetInProgressTraining() {
    const response = await api.get(`api/get-in-progress-training`);
    return response.data;
  }
  async GetHomeStats() {
    const response = await api.get(`api/stats`);
    return response.data;
  }
  async GetInProgressExercise() {
    const response = await api.get(`api/get-in-progress-exercise`);
    return response.data;
  }
  async SaveTrainingTime(trainingId: string, seconds: number) {
    const response = await api.put(`api/training-time/${trainingId}`, { seconds });
    return response.data;
  }
  async GetReportOverview(month: string) {
    const response = await api.get(`api/report/overview`, { params: { month } });
    return response.data;
  }
}

export class NotificationRepository {
  async GetNotifications(page = 1, limit = 20, lang = "id") {
    const response = await api.get(`api/notifications`, { params: { page, limit, lang } });
    return response.data;
  }
  async GetUnreadCount() {
    const response = await api.get(`api/notifications/unread-count`);
    return response.data;
  }
  async MarkAsRead(notificationId: string) {
    const response = await api.put(`api/notifications/${notificationId}/read`, {});
    return response.data;
  }
  async MarkAllAsRead() {
    const response = await api.put(`api/notifications/read-all`, {});
    return response.data;
  }
  async GetPreferences() {
    const response = await api.get(`api/notifications/preferences`);
    return response.data;
  }
  async UpdatePreferences(preferences: { achievements?: boolean; reminders?: boolean }) {
    const response = await api.put(`api/notifications/preferences`, preferences);
    return response.data;
  }
}

export class PublicRepository {
  async GetAllTrainings(page = 1, limit = 12, search?: string) {
    const response = await api.get(`api/trainings`, { params: { page, limit, search } });
    return response.data;
  }
  async SearchTrainings(limit = 20, search?: string) {
    const response = await api.get(`api/search-trainings`, { params: { limit, search } });
    return response.data;
  }
  async GetTrainingDetailByTrainingId(trainingId: string) {
    const response = await api.get(`api/training-detail/${trainingId}`);
    return response.data;
  }
  async GetExercisesByTraining(trainingId: string) {
    const response = await api.get(`api/exercises/${trainingId}`);
    return response.data;
  }
}

export const authRepository = new AuthRepository();
export const martialArtRepository = new MartialArtRepository();
export const notificationRepository = new NotificationRepository();
export const publicRepository = new PublicRepository();
