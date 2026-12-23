import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useAppSelector } from "@/hooks/useAppDispatch";
import type { ApiError } from "@/repository/AuthRepository";
import {
  DashboardRepository,
  type CompletedListParams,
  type CompletedListResponse,
  type DateRangeParams,
  type UserListParams,
  type UserListResponse,
  type UserProfile,
} from "@/repository/DashboardRepository";

const retry = (failureCount: number, error: ApiError) => error.status !== 404 && failureCount < 2;

export const useUsers = (params: UserListParams) => {
  const adminId = useAppSelector((state) => state.auth.user?.id);

  return useQuery<UserListResponse, ApiError>({
    queryKey: ["users", adminId, params],
    queryFn: () => DashboardRepository.getAll(params),
    enabled: !!adminId,
    placeholderData: keepPreviousData,
  });
};

export const useUserProfile = (userId?: string, dateRange?: DateRangeParams) => {
  const adminId = useAppSelector((state) => state.auth.user?.id);

  return useQuery<UserProfile, ApiError>({
    queryKey: ["user", adminId, userId, dateRange?.startDate ?? null, dateRange?.endDate ?? null, dateRange?.programId ?? null],
    queryFn: () => DashboardRepository.getById(userId as string, dateRange),
    enabled: !!adminId && !!userId,
    placeholderData: keepPreviousData,
    retry,
  });
};

export const useUserCompleted = (userId: string, params: CompletedListParams) => {
  const adminId = useAppSelector((state) => state.auth.user?.id);

  return useQuery<CompletedListResponse, ApiError>({
    queryKey: ["user-completed", adminId, userId, params],
    queryFn: () => DashboardRepository.getCompleted(userId, params),
    enabled: !!adminId && !!userId,
    placeholderData: keepPreviousData,
  });
};
