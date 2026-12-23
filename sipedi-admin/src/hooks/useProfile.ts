import { useQuery } from "@tanstack/react-query"
import { useAppSelector } from "@/hooks/useAppDispatch"
import { AuthRepository, type ApiError, type Profile } from "@/repository/AuthRepository"

const authRepo = new AuthRepository()

export function useProfile() {
  const userId = useAppSelector((state) => state.auth.user?.id)

  return useQuery<Profile, ApiError>({
    // Dikunci per user: login dengan akun lain tidak menampilkan cache akun sebelumnya
    queryKey: ["profile", userId],
    queryFn: () => authRepo.GetProfile(),
    enabled: !!userId,
    staleTime: 5 * 60 * 1000,
  })
}