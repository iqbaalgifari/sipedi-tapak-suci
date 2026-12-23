import axios from "axios";
import api from "@/api/api";

const toError = (error: unknown, fallback = "Gagal mengambil data latihan.") => {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    return new Error(typeof message === "string" ? message : fallback);
  }
  const msg = (error as any)?.message;
  return new Error(typeof msg === "string" ? msg : fallback);
};

export class PublicRepository {
  async GetAllTrainings(page = 1, limit = 12, search?: string): Promise<any> {
    try {
      const response = await api.get(`api/trainings`, { params: { page, limit, search } });
      return response.data;
    } catch (error: unknown) {
      throw toError(error);
    }
  }

  async SearchTrainings(limit = 20, search?: string): Promise<any> {
    try {
      const response = await api.get(`api/search-trainings`, { params: { limit, search } });
      return response.data;
    } catch (error: unknown) {
      throw toError(error);
    }
  }

  async GetTrainingDetailByTrainingId(trainingId: string): Promise<any> {
    try {
      const response = await api.get(`api/training-detail/${trainingId}`);
      return response.data;
    } catch (error: unknown) {
      throw toError(error);
    }
  }

  async GetExercisesByTraining(trainingId: string): Promise<any> {
    try {
      const response = await api.get(`api/exercises/${trainingId}`);
      return response.data;
    } catch (error: unknown) {
      throw toError(error);
    }
  }
}
