import { useQuery } from "@tanstack/react-query";
import { useAppSelector } from "@/hooks/useAppDispatch";
import type { ApiError } from "@/repository/AuthRepository";
import { DashboardRepository, type DashboardData } from "@/repository/DashboardRepository";

export const useDashboard = () => {
  const adminId = useAppSelector((state) => state.auth.user?.id);

  return useQuery<DashboardData, ApiError>({
    queryKey: ["dashboard", adminId],
    queryFn: () => DashboardRepository.get(),
    enabled: !!adminId,
    staleTime: 60 * 1000,
  });
};