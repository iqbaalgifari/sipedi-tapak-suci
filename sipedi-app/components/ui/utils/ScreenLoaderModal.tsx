import { Text, useColorScheme, View } from "react-native";
import LoaderKitView from "react-native-loader-kit";
import Modal from "react-native-modal";

export default function ScreenLoaderModal({screenLoading}: {screenLoading: any}) {

    const colorScheme = useColorScheme()

    return (
        <Modal
            isVisible={screenLoading}
            style={{ margin: 0 }}
            hasBackdrop={false}
        >
            <View className="flex-1 justify-center items-center">
                <View style={{ backgroundColor: colorScheme == "dark" ? "#0f0d0d" : "#ffffffe0", paddingHorizontal: 28, paddingVertical: 18, borderRadius: 8, overflow: "hidden"}}>
                    <LoaderKitView
                        style={{ width: 50, height: 50 }}
                        name={'BallPulse'}
                        animationSpeedMultiplier={1.0} // speed up/slow down animation, default: 1.0, larger is faster
                        color={'blue'} // Optional: color can be: 'red', 'green',... or '#ddd', '#ffffff',...
                    />
                    <Text style={{fontFamily: "Jost-Medium", fontSize: 16, color: colorScheme == "dark" ? "white" : "black"}}>Loading...</Text>
                </View>
            </View>
        </Modal>
    )
}