import api from "@/api/api";
import { toApiError } from "@/repository/AuthRepository";

export interface SearchGroup<T> {
  total: number;
  items: T[];
}

export interface SearchClass {
  id: string;
  name: string;
  class_type: string;
  image: string | null;
}

export interface SearchProgram {
  id: string;
  name: string;
  period_type: string;
  status: string;
}

export interface SearchTraining {
  id: string;
  name: string;
  image: string | null;
}

export interface SearchExercise {
  id: string;
  name: string;
  image: string | null;
  trainingId: string;
  trainingName: string | null;
}

export interface SearchUser {
  id: string;
  username: string;
  image: string | null;
  email: string | null;
}

export interface AdminSearchResult {
  query: string;
  classes: SearchGroup<SearchClass>;
  programs: SearchGroup<SearchProgram>;
  trainings: SearchGroup<SearchTraining>;
  exercises: SearchGroup<SearchExercise>;
  users: SearchGroup<SearchUser>;
}

export const SearchRepository = {
  async search(q: string, options: { limit?: number; signal?: AbortSignal } = {}): Promise<AdminSearchResult> {
    const { limit = 5, signal } = options;
    try {
      const res = await api.get("api/admin/search", { params: { q, limit }, signal });
      return res.data.data;
    } catch (error) {
      throw toApiError(error, "Gagal melakukan pencarian.");
    }
  },
};
