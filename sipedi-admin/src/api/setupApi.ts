import { setApiAuthHandlers } from "@/api/api"
import { queryClient } from "@/api/queryClient"
import { store } from "@/context/store"
import { logout, setAccessToken } from "@/context/features/AuthSlice"
import { AuthRepository } from "@/repository/AuthRepository"

setApiAuthHandlers({
  getAccessToken: () => store.getState().auth.user?.accessToken,

  refreshAccessToken: async () => {
    const response = await new AuthRepository().Token()
    const accessToken: string = response.data.accessToken
    store.dispatch(setAccessToken(accessToken))
    return accessToken
  },

  logoutLocal: () => {
    queryClient.clear()
    store.dispatch(logout())
  },
})