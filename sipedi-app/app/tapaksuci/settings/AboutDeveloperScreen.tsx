import { View } from 'react-native'
import React, { useRef, useState } from 'react'
import { useRoute } from '@react-navigation/native'
import { WebView } from "react-native-webview"
import ScreenLoaderModal from '@/components/ui/utils/ScreenLoaderModal'
import { useFocusEffect } from '@react-navigation/native'
import { BackHandler } from 'react-native'

type AboutDevelopersParams = {
    uri: string
}

const AboutDevelopers = () => {

    const route = useRoute()
    const { uri } = route.params as AboutDevelopersParams
    const [loading, setLoading] = useState<boolean>(true)
    const webViewRef = useRef<WebView>(null)       // ✅ ref ke WebView
    const canGoBack = useRef<boolean>(false)        // ✅ simpan status canGoBack

    // ✅ Handle tombol back hardware Android
    useFocusEffect(() => {
        const onBackPress = () => {
            if (canGoBack.current && webViewRef.current) {
                webViewRef.current.goBack()  // ✅ kembali ke halaman web sebelumnya
                return true                  // cegah keluar dari screen
            }
            return false                     // biarkan navigasi normal (keluar screen)
        }

        const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress)
        return () => subscription.remove()
    })

    return (
        <View style={{ flex: 1 }}>
            <WebView 
                ref={webViewRef}
                source={{ uri }} 
                style={{ flex: 1 }}
                onLoadStart={() => setLoading(true)}
                onLoadEnd={() => setLoading(false)}
                onNavigationStateChange={(navState) => {
                    canGoBack.current = navState.canGoBack  // ✅ simpan status, jangan mutate
                    if (!navState.loading) {
                        setLoading(false)
                    }
                }}
            />
            {loading && <ScreenLoaderModal screenLoading={loading} />}
        </View>
    )
}

export default AboutDevelopers