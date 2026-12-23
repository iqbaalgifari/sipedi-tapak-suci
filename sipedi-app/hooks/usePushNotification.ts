import { useEffect, useRef } from "react"
import { Platform } from "react-native"
import * as Notifications from "expo-notifications"
import * as SecureStore from "expo-secure-store"
import { useNavigation } from "@react-navigation/native"
import { NotificationRepository } from "@/repository/user/NotificationRepository"
import { refreshUnreadCount } from "@/hooks/useUnreadCount"

const notificationRepository = new NotificationRepository()

const TOKEN_KEY = "fcm_token"
const CHANNEL_ID = "default"
const APP_LANG = "id-ID"

Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowAlert: true,
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
    } as any),
})

let lastHandledResponseId: string | null = null

const ensurePermission = async () => {
    const current = await Notifications.getPermissionsAsync()
    if (current.granted) return true
    if (!current.canAskAgain) return false
    const requested = await Notifications.requestPermissionsAsync()
    return requested.granted
}

const registerToken = async (token: string) => {
    await notificationRepository.RegisterDeviceToken(token, "android", APP_LANG)
    await SecureStore.setItemAsync(TOKEN_KEY, token)
}

export const unregisterPushToken = async () => {
    try {
        const token = await SecureStore.getItemAsync(TOKEN_KEY)
        if (!token) return
        await notificationRepository.RemoveDeviceToken(token)
        await SecureStore.deleteItemAsync(TOKEN_KEY)
    } catch (error) {
        console.log("Error while removing device token :", error)
    }
}

export const usePushNotifications = () => {
    const navigation = useNavigation<any>()
    const lastSent = useRef("")
    const lastResponse = Notifications.useLastNotificationResponse()

    useEffect(() => {
        if (Platform.OS !== "android") return
        let cancelled = false

        const setup = async () => {
            try {
                await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
                    name: "default",
                    importance: Notifications.AndroidImportance.MAX,
                    lightColor: "#2563eb",
                })

                if (!(await ensurePermission())) return

                const { data } = await Notifications.getDevicePushTokenAsync()
                if (cancelled || typeof data !== "string") return

                const signature = `${data}|${APP_LANG}`
                if (signature === lastSent.current) return

                await registerToken(data)
                lastSent.current = signature
            } catch (error) {
                console.log("Error while registering push token :", error)
            }
        }

        setup()
        return () => { cancelled = true }
    }, [])

    useEffect(() => {
        if (Platform.OS !== "android") return

        const subscription = Notifications.addPushTokenListener(async ({ data }) => {
            try {
                if (typeof data !== "string") return
                await registerToken(data)
                lastSent.current = `${data}|${APP_LANG}`
            } catch (error) {
                console.log("Error while refreshing push token :", error)
            }
        })

        return () => subscription.remove()
    }, [])

    useEffect(() => {
        refreshUnreadCount()
        const subscription = Notifications.addNotificationReceivedListener(() => { refreshUnreadCount() })
        return () => subscription.remove()
    }, [])

    useEffect(() => {
        if (!lastResponse) return

        const id = lastResponse.notification.request.identifier
        if (lastHandledResponseId === id) return
        lastHandledResponseId = id

        const data = lastResponse.notification.request.content.data as {
            notification_id?: string
            route?: string
            program_id?: string
        }

        if (data?.notification_id) {
            notificationRepository.MarkAsRead(data.notification_id).catch(() => {}).finally(refreshUnreadCount)
        }
        if (data?.route) {
            try {
                if (data.route === "program-detail" || (data.route === "program-list" && data.program_id)) {
                    if (data.program_id) {
                        navigation.navigate("program-detail", { programId: data.program_id })
                    } else {
                        navigation.navigate("program-list")
                    }
                } else {
                    navigation.navigate(data.route)
                }
            } catch (error) {
                console.log("Error while opening notification route :", error)
            }
        }
    }, [lastResponse])
}
