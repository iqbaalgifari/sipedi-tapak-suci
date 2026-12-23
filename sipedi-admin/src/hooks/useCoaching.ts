import { keepPreviousData, useQuery, type QueryClient } from "@tanstack/react-query";
import { useAppSelector } from "@/hooks/useAppDispatch";
import type { ApiError } from "@/repository/AuthRepository";
import {
  AgeGroupRepository,
  ClassRepository,
  ExerciseRepository,
  ProgramRepository,
  SeniCategoryRepository,
  TrainingRepository,
  WeightClassRepository,
  type AgeGroup,
  type CoachingClass,
  type Exercise,
  type Pagination,
  type SeniCategory,
  type Training,
  type TrainingProgram,
  type WeightClass,
} from "@/repository/CoachingRepository";

export const NOT_FOUND: ApiError = { message: "Tidak ditemukan", code: null, status: 404 };
const retry = (failureCount: number, error: ApiError) => error.status !== 404 && failureCount < 2;

export const useClasses = (params: { page?: number; limit?: number; search?: string; class_type?: string } = {}) => {
  const adminId = useAppSelector((state) => state.auth.user?.id);
  return useQuery<{ status: number; message: string; data: CoachingClass[]; pagination: Pagination }, ApiError>({
    queryKey: ["classes", adminId, params],
    queryFn: () => ClassRepository.getAll(params),
    enabled: !!adminId,
    placeholderData: keepPreviousData,
  });
};

export const useClassDetail = (classId?: string) => {
  const adminId = useAppSelector((state) => state.auth.user?.id);
  return useQuery<CoachingClass, ApiError>({
    queryKey: ["class-detail", adminId, classId],
    queryFn: () => ClassRepository.getById(classId as string),
    enabled: !!adminId && !!classId,
    retry,
  });
};

export const useAgeGroups = (params: { class_id?: string; class_type?: string; search?: string } = {}) => {
  const adminId = useAppSelector((state) => state.auth.user?.id);
  return useQuery<AgeGroup[], ApiError>({
    queryKey: ["age-groups", adminId, params],
    queryFn: () => AgeGroupRepository.getAll(params),
    enabled: !!adminId,
  });
};

export const useAgeGroupDetail = (ageGroupId?: string) => {
  const adminId = useAppSelector((state) => state.auth.user?.id);
  return useQuery<AgeGroup, ApiError>({
    queryKey: ["age-group-detail", adminId, ageGroupId],
    queryFn: () => AgeGroupRepository.getById(ageGroupId as string),
    enabled: !!adminId && !!ageGroupId,
    retry,
  });
};

export const useWeightClasses = (params: { age_group_id?: string; class_id?: string } = {}) => {
  const adminId = useAppSelector((state) => state.auth.user?.id);
  return useQuery<WeightClass[], ApiError>({
    queryKey: ["weight-classes", adminId, params],
    queryFn: () => WeightClassRepository.getAll(params),
    enabled: !!adminId,
  });
};

export const useSeniCategories = (params: { age_group_id?: string; class_id?: string } = {}) => {
  const adminId = useAppSelector((state) => state.auth.user?.id);
  return useQuery<SeniCategory[], ApiError>({
    queryKey: ["seni-categories", adminId, params],
    queryFn: () => SeniCategoryRepository.getAll(params),
    enabled: !!adminId,
  });
};

export const usePrograms = (params: { page?: number; limit?: number; search?: string; class_id?: string; period_type?: string; status?: string; is_public?: string } = {}) => {
  const adminId = useAppSelector((state) => state.auth.user?.id);
  return useQuery<{ status: number; message: string; data: TrainingProgram[]; pagination: Pagination }, ApiError>({
    queryKey: ["programs", adminId, params],
    queryFn: () => ProgramRepository.getAll(params),
    enabled: !!adminId,
    placeholderData: keepPreviousData,
  });
};

export const useProgramDetail = (programId?: string) => {
  const adminId = useAppSelector((state) => state.auth.user?.id);
  return useQuery<TrainingProgram, ApiError>({
    queryKey: ["program-detail", adminId, programId],
    queryFn: () => ProgramRepository.getById(programId as string),
    enabled: !!adminId && !!programId,
    retry,
  });
};

export const useTrainings = (params: { page?: number; limit?: number; search?: string } = {}) => {
  const adminId = useAppSelector((state) => state.auth.user?.id);
  return useQuery<{ status: number; message: string; data: Training[]; pagination: Pagination }, ApiError>({
    queryKey: ["trainings", adminId, params],
    queryFn: () => TrainingRepository.getAll(params),
    enabled: !!adminId,
    placeholderData: keepPreviousData,
  });
};

export const useTrainingDetail = (trainingId?: string) => {
  const adminId = useAppSelector((state) => state.auth.user?.id);
  return useQuery<Training, ApiError>({
    queryKey: ["training-detail", adminId, trainingId],
    queryFn: () => TrainingRepository.getById(trainingId as string),
    enabled: !!adminId && !!trainingId,
    retry,
  });
};

export const useExercises = (params: { page?: number; limit?: number; search?: string; trainingId?: string } = {}) => {
  const adminId = useAppSelector((state) => state.auth.user?.id);
  return useQuery<{ status: number; message: string; data: Exercise[]; pagination: Pagination }, ApiError>({
    queryKey: ["exercises", adminId, params],
    queryFn: () => ExerciseRepository.getAll(params),
    enabled: !!adminId,
    placeholderData: keepPreviousData,
  });
};

export const invalidateCoaching = (queryClient: QueryClient) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
    queryClient.invalidateQueries({ queryKey: ["classes"] }),
    queryClient.invalidateQueries({ queryKey: ["class-detail"] }),
    queryClient.invalidateQueries({ queryKey: ["age-groups"] }),
    queryClient.invalidateQueries({ queryKey: ["age-group-detail"] }),
    queryClient.invalidateQueries({ queryKey: ["weight-classes"] }),
    queryClient.invalidateQueries({ queryKey: ["seni-categories"] }),
    queryClient.invalidateQueries({ queryKey: ["programs"] }),
    queryClient.invalidateQueries({ queryKey: ["program-detail"] }),
    queryClient.invalidateQueries({ queryKey: ["trainings"] }),
    queryClient.invalidateQueries({ queryKey: ["training-detail"] }),
    queryClient.invalidateQueries({ queryKey: ["exercises"] }),
    queryClient.invalidateQueries({ queryKey: ["users"] }),
    queryClient.invalidateQueries({ queryKey: ["user"] }),
  ]);
