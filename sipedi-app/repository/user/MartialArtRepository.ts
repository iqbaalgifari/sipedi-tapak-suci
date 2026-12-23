import axios from "axios";
import api from "@/api/api";

const extractMessage = (error: any, fallback: string) => {
  if (axios.isAxiosError(error)) {
    return error.response?.data?.message ?? error.message ?? fallback;
  }
  if (typeof error === "string") return error;
  return error?.message ?? fallback;
};

export class MartialArtRepository {
  async GetMeProfile(): Promise<any> {
    try {
      const response = await api.get(`me/profile`);
      return response.data;
    } catch (error: any) {
      throw extractMessage(error, "Gagal mengambil data diri.");
    }
  }

  async GetMyPrograms(): Promise<any> {
    try {
      const response = await api.get(`me/programs`);
      return response.data;
    } catch (error: any) {
      throw extractMessage(error, "Gagal mengambil daftar program pelatihan.");
    }
  }

  async GetPublicPrograms(search?: string): Promise<any> {
    try {
      const response = await api.get(`me/public-programs`, {
        params: search ? { search } : undefined,
      });
      return response.data;
    } catch (error: any) {
      throw extractMessage(error, "Gagal mengambil daftar jurnal umum.");
    }
  }

  async EnrollPublicProgram(programId: string): Promise<any> {
    try {
      const response = await api.post(`me/programs/${programId}/enroll`, {});
      return response.data;
    } catch (error: any) {
      throw extractMessage(error, "Gagal mendaftar ke jurnal umum.");
    }
  }

  async GetMyProgramSchedules(programId: string): Promise<any> {
    try {
      const response = await api.get(`me/programs/${programId}/schedules`);
      return response.data;
    } catch (error: any) {
      throw extractMessage(error, "Gagal mengambil jadwal program.");
    }
  }

  async GetMyTodaySchedules(): Promise<any> {
    try {
      const response = await api.get(`me/schedules/today`);
      return response.data;
    } catch (error: any) {
      throw extractMessage(error, "Gagal mengambil jadwal hari ini.");
    }
  }

  async StartTraining(
    trainingId: string,
    extra?: { program_id?: string | null; program_schedule_id?: string | null }
  ): Promise<any> {
    try {
      const response = await api.post(`api/start-training/${trainingId}`, extra ?? {});
      if (response.status === 201) {
        return response.data;
      }
      return response.data;
    } catch (error: any) {
      throw extractMessage(error, "Gagal memulai latihan.");
    }
  }

  async RestartTraining(): Promise<any> {
    try {
      const response = await api.put(`api/restart-training`, {});
      return response.status === 200 ? response.data : null;
    } catch (error: unknown) {
      throw extractMessage(error, "Gagal mengulang latihan.");
    }
  }

  async FinishExercise(exerciseId: string): Promise<any> {
    try {
      const response = await api.put(`api/finish-exercise/${exerciseId}`, {});
      if (response.status === 201) {
        return response.data;
      }
      return [];
    } catch (error: any) {
      throw extractMessage(error, "Gagal menyelesaikan gerakan.");
    }
  }

  async CompleteTraining(trainingId: string, payload?: FormData | { athlete_notes?: string }): Promise<any> {
    try {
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
    } catch (error: any) {
      throw extractMessage(error, "Gagal menyelesaikan latihan.");
    }
  }

  async CheckCompletionStatus(trainingId: string): Promise<any> {
    try {
      const response = await api.get(`api/check-completion-status/${trainingId}`);
      if (response.status === 200 || response.status === 201) {
        return response.data;
      }
      return [];
    } catch (error: any) {
      throw extractMessage(error, "Gagal memeriksa status latihan.");
    }
  }

  async GetAllFinishedTraining(): Promise<any> {
    try {
      const response = await api.get(`api/get-all-completed-training`);
      return response.status === 200 ? response.data : [];
    } catch (error: unknown) {
      throw extractMessage(error, "Gagal mengambil riwayat latihan.");
    }
  }

  async GetAllFinishedTrainingByDate(date: string): Promise<any> {
    try {
      const response = await api.get(`api/get-all-completed-training-by-date/${date}`);
      return response.status === 200 ? response.data : [];
    } catch (error: unknown) {
      throw extractMessage(error, "Gagal mengambil riwayat latihan.");
    }
  }

  async GetInProgressTraining(): Promise<any> {
    try {
      const response = await api.get(`api/get-in-progress-training`);
      return response.status === 200 ? response.data : null;
    } catch (error: unknown) {
      throw extractMessage(error, "Gagal mengambil latihan yang sedang berjalan.");
    }
  }

  async GetHomeStats(): Promise<any> {
    try {
      const response = await api.get(`api/stats`);
      return response.status === 200 ? response.data : null;
    } catch (error: unknown) {
      throw extractMessage(error, "Gagal mengambil statistik beranda.");
    }
  }

  async GetInProgressExercise(): Promise<any> {
    try {
      const response = await api.get(`api/get-in-progress-exercise`);
      return response.status === 200 ? response.data : [];
    } catch (error: unknown) {
      throw extractMessage(error, "Gagal mengambil progres gerakan.");
    }
  }

  async SaveTrainingTime(trainingId: string, seconds: number): Promise<any> {
    const response = await api.put(`api/training-time/${trainingId}`, { seconds });
    return response.data;
  }

  async GetReportOverview(month: string): Promise<any> {
    try {
      const response = await api.get(`api/report/overview`, { params: { month } });
      return response.status === 200 ? response.data : null;
    } catch (error: unknown) {
      throw extractMessage(error, "Gagal mengambil ringkasan laporan.");
    }
  }
}
