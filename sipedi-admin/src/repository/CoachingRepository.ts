import api from "@/api/api";
import { toApiError } from "@/repository/AuthRepository";
import type { AxiosProgressEvent } from "axios";

export type ClassType = "Tanding" | "Seni";
export type PeriodType = "Daily" | "Weekly" | "Monthly";
export type ProgramStatus = "Draft" | "Published" | "Archived";
export type ScheduleSlot = "Pagi" | "Siang" | "Sore";

export const AGE_GROUPS = [
  "Pra Usia Dini",
  "Usia Dini",
  "Pra Remaja",
  "Remaja",
  "Dewasa",
  "Master",
] as const;

export const SENI_CATEGORIES = ["Tunggal", "Ganda", "Regu"] as const;
export type SeniCategoryName = (typeof SENI_CATEGORIES)[number];

export interface Pagination {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export interface SeniCategory {
  id: string;
  class_id: string;
  age_group_id: string;
  category_name: SeniCategoryName;
  memberCount?: number | string;
  age_group?: { id: string; age_group_name: string } | null;
  class?: { id: string; class_name: string; class_type: ClassType } | null;
}

export interface WeightClass {
  id: string;
  class_id: string;
  age_group_id: string;
  weight_class_name: string;
  min_weight_kg: number;
  max_weight_kg: number;
  memberCount?: number | string;
  age_group?: { id: string; age_group_name: string } | null;
  class?: { id: string; class_name: string; class_type: ClassType } | null;
}

export interface AgeGroup {
  id: string;
  class_id: string;
  age_group_name: string;
  age_group_image: string | null;
  age_group_image_id?: string | null;
  ageGroupCount?: number | string;
  weightClassCount?: number | string;
  seniCategoryCount?: number | string;
  memberCount?: number | string;
  programCount?: number | string;
  class?: { id: string; class_name: string; class_type: ClassType; class_image: string | null };
  weight_classes?: WeightClass[];
  seni_categories?: SeniCategory[];
  members?: ClassMemberItem[];
  createdAt?: string;
}

export interface ClassMemberItem {
  id: string;
  user_id: string;
  class_id?: string;
  age_group_id?: string;
  age_group_name?: string | null;
  weight_class_id?: string | null;
  weight_class_name?: string | null;
  min_weight_kg?: number | null;
  max_weight_kg?: number | null;
  seni_category_id?: string | null;
  seni_category_name?: string | null;
  username: string | null;
  email: string | null;
  image: string | null;
  activation_status: "Active" | "Inactive";
  joinedAt?: string;
}

export interface CoachingClass {
  id: string;
  class_name: string;
  class_type: ClassType;
  class_image: string | null;
  class_image_id?: string | null;
  ageGroupCount?: number | string;
  weightClassCount?: number | string;
  seniCategoryCount?: number | string;
  memberCount?: number | string;
  programCount?: number | string;
  age_groups?: AgeGroup[];
  members?: ClassMemberItem[];
  createdAt?: string;
}

export interface Training {
  id: string;
  training_name: string;
  training_description: string;
  training_image: string | null;
  training_image_id?: string | null;
  estimated_minutes?: number | null;
  exerciseCount?: number | string;
  exercises?: Exercise[];
  createdAt?: string;
}

export interface Exercise {
  id: string;
  exercise_name: string;
  exercise_description: string;
  exercise_image: string | null;
  exercise_video: string | null;
  repetition: number | null;
  countdown_seconds: number | null;
  distance: number | null;
  training_id: string;
  training?: { id: string; training_name: string };
  createdAt?: string;
}

export type AttendanceStatus = "Hadir" | "Izin" | "Sakit" | "Alfa";

export interface SessionAttendanceItem {
  id: string;
  user_id: string;
  status: AttendanceStatus;
  notes?: string | null;
  marked_at?: string;
}

export interface AttendanceSummary {
  Hadir: number;
  Izin: number;
  Sakit: number;
  Alfa: number;
}

export interface ProgramSchedule {
  id?: string;
  program_id?: string;
  schedule_date: string;
  slot: ScheduleSlot;
  start_time: string;
  end_time: string;
  training_id: string;
  notes?: string | null;
  session_focus?: string | null;
  coach_evaluation?: string | null;
  attendances?: SessionAttendanceItem[];
  attendanceSummary?: AttendanceSummary;
  training?: {
    id: string;
    training_name: string;
    training_image: string | null;
    estimated_minutes?: number | null;
  };
}

export interface ProgramEnrollmentItem {
  id: string;
  user_id: string;
  status: "Active" | "Completed" | "Cancelled";
  username: string | null;
  email: string | null;
  image: string | null;
  activation_status: "Active" | "Inactive";
  enrolledAt?: string;
}

export interface TrainingProgram {
  id: string;
  program_name: string;
  program_description: string | null;
  period_type: PeriodType;
  start_date: string;
  end_date: string;
  class_id: string | null;
  age_group_id: string | null;
  weight_class_id: string | null;
  seni_category_id: string | null;
  is_public?: boolean;
  status: ProgramStatus;
  class?: { id: string; class_name: string; class_type: ClassType; class_image: string | null } | null;
  age_group?: { id: string; age_group_name: string } | null;
  weight_class?: WeightClass | null;
  seni_category?: { id: string; category_name: string } | null;
  scheduleCount?: number | string;
  enrollmentCount?: number | string;
  schedules?: ProgramSchedule[];
  enrollments?: ProgramEnrollmentItem[];
  createdAt?: string;
}

const progressHandler = (onProgress?: (percent: number) => void) =>
  onProgress
    ? (e: AxiosProgressEvent) => onProgress(e.total ? Math.round((e.loaded * 100) / e.total) : 0)
    : undefined;

export const ClassRepository = {
  async getAll(params: { page?: number; limit?: number; search?: string; class_type?: string } = {}) {
    try {
      const res = await api.get<{ status: number; message: string; data: CoachingClass[]; pagination: Pagination }>(
        "api/admin/classes",
        { params }
      );
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal memuat daftar kelas.");
    }
  },

  async getById(classId: string): Promise<CoachingClass> {
    try {
      const res = await api.get(`api/admin/classes/${classId}`);
      return res.data.data;
    } catch (error) {
      throw toApiError(error, "Gagal memuat detail kelas.");
    }
  },

  async create(payload: { class_name: string; class_type: ClassType; image?: File | null }) {
    try {
      const formData = new FormData();
      formData.append("class_name", payload.class_name);
      formData.append("class_type", payload.class_type);
      if (payload.image) formData.append("image", payload.image);
      const res = await api.post("api/admin/classes", formData);
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal menambahkan kelas.");
    }
  },

  async update(classId: string, payload: { class_name: string; class_type: ClassType; image?: File | null }) {
    try {
      const formData = new FormData();
      formData.append("class_name", payload.class_name);
      formData.append("class_type", payload.class_type);
      if (payload.image) formData.append("image", payload.image);
      const res = await api.put(`api/admin/classes/${classId}`, formData);
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal memperbarui kelas.");
    }
  },

  async remove(classId: string) {
    try {
      const res = await api.delete(`api/admin/classes/${classId}`);
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal menghapus kelas.");
    }
  },

  async removeMember(classId: string, userId: string) {
    try {
      const res = await api.delete(`api/admin/classes/${classId}/members/${userId}`);
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal mengeluarkan anggota dari kelas.");
    }
  },
};

export const AgeGroupRepository = {
  async getAll(params: { class_id?: string; class_type?: string; search?: string } = {}) {
    try {
      const res = await api.get<{ status: number; message: string; data: AgeGroup[] }>("api/admin/age-groups", {
        params,
      });
      return res.data.data;
    } catch (error) {
      throw toApiError(error, "Gagal memuat daftar golongan umur.");
    }
  },

  async getById(ageGroupId: string): Promise<AgeGroup> {
    try {
      const res = await api.get(`api/admin/age-groups/${ageGroupId}`);
      return res.data.data;
    } catch (error) {
      throw toApiError(error, "Gagal memuat detail golongan umur.");
    }
  },

  async create(classId: string, payload: { age_group_name: string; image?: File | null }) {
    try {
      const formData = new FormData();
      formData.append("age_group_name", payload.age_group_name);
      if (payload.image) formData.append("image", payload.image);
      const res = await api.post(`api/admin/classes/${classId}/age-groups`, formData);
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal menambahkan golongan umur.");
    }
  },

  async update(ageGroupId: string, payload: { age_group_name: string; image?: File | null }) {
    try {
      const formData = new FormData();
      formData.append("age_group_name", payload.age_group_name);
      if (payload.image) formData.append("image", payload.image);
      const res = await api.put(`api/admin/age-groups/${ageGroupId}`, formData);
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal memperbarui golongan umur.");
    }
  },

  async remove(ageGroupId: string) {
    try {
      const res = await api.delete(`api/admin/age-groups/${ageGroupId}`);
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal menghapus golongan umur.");
    }
  },

  async assignMembers(
    classId: string,
    ageGroupId: string,
    userIds: string[],
    options: { weightClassId?: string | null; seniCategoryId?: string | null } = {}
  ) {
    try {
      const res = await api.post(`api/admin/classes/${classId}/age-groups/${ageGroupId}/members`, {
        user_ids: userIds,
        weight_class_id: options.weightClassId || null,
        seni_category_id: options.seniCategoryId || null,
      });
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal mendaftarkan pengguna ke golongan umur.");
    }
  },
};

export const WeightClassRepository = {
  async getAll(params: { age_group_id?: string; class_id?: string } = {}) {
    try {
      const res = await api.get<{ status: number; message: string; data: WeightClass[] }>("api/admin/weight-classes", {
        params,
      });
      return res.data.data;
    } catch (error) {
      throw toApiError(error, "Gagal memuat daftar kelas berat badan.");
    }
  },

  async create(
    ageGroupId: string,
    payload: { weight_class_name: string; min_weight_kg: number; max_weight_kg: number }
  ) {
    try {
      const res = await api.post(`api/admin/age-groups/${ageGroupId}/weight-classes`, payload);
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal menambahkan kelas berat badan.");
    }
  },

  async update(
    weightClassId: string,
    payload: { weight_class_name: string; min_weight_kg: number; max_weight_kg: number }
  ) {
    try {
      const res = await api.put(`api/admin/weight-classes/${weightClassId}`, payload);
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal memperbarui kelas berat badan.");
    }
  },

  async remove(weightClassId: string) {
    try {
      const res = await api.delete(`api/admin/weight-classes/${weightClassId}`);
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal menghapus kelas berat badan.");
    }
  },
};

export const SeniCategoryRepository = {
  async getAll(params: { age_group_id?: string; class_id?: string } = {}) {
    try {
      const res = await api.get<{ status: number; message: string; data: SeniCategory[] }>(
        "api/admin/seni-categories",
        { params }
      );
      return res.data.data;
    } catch (error) {
      throw toApiError(error, "Gagal memuat daftar kategori TGR.");
    }
  },

  async create(ageGroupId: string, categoryName: SeniCategoryName) {
    try {
      const res = await api.post(`api/admin/age-groups/${ageGroupId}/seni-categories`, {
        category_name: categoryName,
      });
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal menambahkan kategori TGR.");
    }
  },

  async remove(seniCategoryId: string) {
    try {
      const res = await api.delete(`api/admin/seni-categories/${seniCategoryId}`);
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal menghapus kategori TGR.");
    }
  },
};

export const ProgramRepository = {
  async getAll(params: { page?: number; limit?: number; search?: string; class_id?: string; period_type?: string; status?: string; is_public?: string } = {}) {
    try {
      const res = await api.get<{ status: number; message: string; data: TrainingProgram[]; pagination: Pagination }>(
        "api/admin/programs",
        { params }
      );
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal memuat daftar program pelatihan.");
    }
  },

  async getById(programId: string): Promise<TrainingProgram> {
    try {
      const res = await api.get(`api/admin/programs/${programId}`);
      return res.data.data;
    } catch (error) {
      throw toApiError(error, "Gagal memuat detail program pelatihan.");
    }
  },

  async create(payload: {
    program_name: string;
    program_description?: string;
    period_type: PeriodType;
    start_date: string;
    end_date?: string;
    class_id?: string | null;
    age_group_id?: string | null;
    weight_class_id?: string | null;
    seni_category_id?: string | null;
    is_public?: boolean;
  }) {
    try {
      const res = await api.post("api/admin/programs", payload);
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal membuat program pelatihan.");
    }
  },

  async update(
    programId: string,
    payload: {
      program_name: string;
      program_description?: string | null;
      period_type: PeriodType;
      start_date: string;
      end_date: string;
      class_id?: string | null;
      age_group_id?: string | null;
      weight_class_id?: string | null;
      seni_category_id?: string | null;
      is_public?: boolean;
    }
  ) {
    try {
      const res = await api.put(`api/admin/programs/${programId}`, payload);
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal memperbarui program pelatihan.");
    }
  },

  async updateStatus(programId: string, status: ProgramStatus) {
    try {
      const res = await api.patch(`api/admin/programs/${programId}/status`, { status });
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal memperbarui status program.");
    }
  },

  async remove(programId: string) {
    try {
      const res = await api.delete(`api/admin/programs/${programId}`);
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal menghapus program pelatihan.");
    }
  },

  async saveSchedules(programId: string, schedules: ProgramSchedule[]) {
    try {
      const res = await api.put(`api/admin/programs/${programId}/schedules`, { schedules });
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal menyimpan jadwal jurnal.");
    }
  },

  async enrollUsers(programId: string, userIds: string[]) {
    try {
      const res = await api.post(`api/admin/programs/${programId}/enrollments`, { user_ids: userIds });
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal mendaftarkan peserta ke program.");
    }
  },

  async removeEnrollment(programId: string, userId: string) {
    try {
      const res = await api.delete(`api/admin/programs/${programId}/enrollments/${userId}`);
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal membatalkan peserta program.");
    }
  },

  async saveAttendances(
    programId: string,
    scheduleId: string,
    items: { user_id: string; status: AttendanceStatus | ""; notes?: string | null }[]
  ) {
    try {
      const res = await api.put(`api/admin/programs/${programId}/schedules/${scheduleId}/attendances`, { items });
      return res.data as { status: number; message: string; data: SessionAttendanceItem[] };
    } catch (error) {
      throw toApiError(error, "Gagal menyimpan absensi sesi.");
    }
  },

  async duplicate(
    programId: string,
    payload: { program_name?: string; start_date?: string; copy_enrollments?: boolean } = {}
  ) {
    try {
      const res = await api.post(`api/admin/programs/${programId}/duplicate`, payload);
      return res.data as {
        status: number;
        message: string;
        data: TrainingProgram;
        schedulesCopied: number;
        enrollmentsCopied: number;
      };
    } catch (error) {
      throw toApiError(error, "Gagal menduplikasi jurnal kepelatihan.");
    }
  },

  async exportCsv(programId: string, fallbackName = "rekap-jurnal") {
    try {
      const res = await api.get(`api/admin/programs/${programId}/export`, {
        responseType: "blob",
      });
      const blob = new Blob([res.data], { type: "text/csv;charset=utf-8;" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const slug = fallbackName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 50) || "rekap-jurnal";
      a.download = `rekap-${slug}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      throw toApiError(error, "Gagal mengekspor rekap jurnal CSV.");
    }
  },
};

export interface TrainingInput {
  name: string;
  description: string;
  estimated_minutes: number;
  image: File;
}

export interface TrainingUpdate {
  name: string;
  description: string;
  estimated_minutes: number;
  image?: File | null;
}

export interface ExerciseInput {
  name: string;
  description: string;
  repetition?: number;
  countdown?: number;
  distance?: number;
  image?: File | null;
  video?: File | null;
}

export interface ExerciseUpdate {
  name: string;
  description: string;
  repetition?: number;
  countdown_seconds?: number;
  distance?: number;
  image?: File | null;
  video?: File | null;
  removeImage?: boolean;
  removeVideo?: boolean;
}

export const TrainingRepository = {
  async getAll(params: { page?: number; limit?: number; search?: string } = {}) {
    try {
      const res = await api.get<{ status: number; message: string; data: Training[]; pagination: Pagination }>(
        "api/admin/trainings",
        { params }
      );
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal memuat daftar latihan.");
    }
  },

  async getById(trainingId: string): Promise<Training> {
    try {
      const res = await api.get(`api/admin/trainings/${trainingId}`);
      return res.data.data;
    } catch (error) {
      throw toApiError(error, "Gagal memuat detail latihan.");
    }
  },

  async create(rows: TrainingInput[]) {
    try {
      const formData = new FormData();
      formData.append(
        "items",
        JSON.stringify(rows.map(({ name, description, estimated_minutes }) => ({ name, description, estimated_minutes })))
      );
      rows.forEach((r) => formData.append("image", r.image));
      const res = await api.post("api/admin/trainings", formData);
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal menambahkan latihan.");
    }
  },

  async update(trainingId: string, values: TrainingUpdate) {
    try {
      const formData = new FormData();
      formData.append("name", values.name);
      formData.append("description", values.description);
      formData.append("estimated_minutes", String(values.estimated_minutes));
      if (values.image) formData.append("image", values.image);
      const res = await api.put(`api/admin/trainings/${trainingId}`, formData);
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal memperbarui latihan.");
    }
  },

  async remove(trainingId: string) {
    try {
      const res = await api.delete(`api/admin/trainings/${trainingId}`);
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal menghapus latihan.");
    }
  },
};

export const ExerciseRepository = {
  async getAll(params: { page?: number; limit?: number; search?: string; trainingId?: string } = {}) {
    try {
      const res = await api.get<{ status: number; message: string; data: Exercise[]; pagination: Pagination }>(
        "api/admin/exercises",
        { params }
      );
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal memuat daftar gerakan.");
    }
  },

  async create(trainingId: string, rows: ExerciseInput[], onProgress?: (percent: number) => void) {
    try {
      const formData = new FormData();
      formData.append(
        "items",
        JSON.stringify(rows.map(({ name, description, repetition, countdown, distance }) => ({
          name,
          description,
          repetition,
          countdown,
          distance,
        })))
      );
      rows.forEach((r, i) => {
        if (r.image) formData.append(`image_${i}`, r.image);
        if (r.video) formData.append(`video_${i}`, r.video);
      });
      const res = await api.post(`api/admin/trainings/${trainingId}/exercises`, formData, {
        onUploadProgress: progressHandler(onProgress),
      });
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal menambahkan gerakan.");
    }
  },

  async update(exerciseId: string, values: ExerciseUpdate) {
    try {
      const formData = new FormData();
      formData.append("name", values.name);
      formData.append("description", values.description);
      if (values.repetition !== undefined) formData.append("repetition", String(values.repetition));
      if (values.countdown_seconds !== undefined) formData.append("countdown_seconds", String(values.countdown_seconds));
      if (values.distance !== undefined) formData.append("distance", String(values.distance));
      if (values.image) formData.append("image", values.image);
      if (values.video) formData.append("video", values.video);
      if (values.removeImage) formData.append("remove_image", "true");
      if (values.removeVideo) formData.append("remove_video", "true");
      const res = await api.put(`api/admin/exercises/${exerciseId}`, formData);
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal memperbarui gerakan.");
    }
  },

  async remove(exerciseId: string) {
    try {
      const res = await api.delete(`api/admin/exercises/${exerciseId}`);
      return res.data;
    } catch (error) {
      throw toApiError(error, "Gagal menghapus gerakan.");
    }
  },
};
