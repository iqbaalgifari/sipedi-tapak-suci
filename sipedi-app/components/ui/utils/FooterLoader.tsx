import { View } from "react-native";
import LoaderKitView from "react-native-loader-kit";

export default function FooterLoader() {
    return (
        <View className="flex-1 justify-center items-center">
            <LoaderKitView
                style={{ width: 30, height: 30 }}
                name={'BallPulse'}
                animationSpeedMultiplier={1.0} // speed up/slow down animation, default: 1.0, larger is faster
                color={'blue'} // Optional: color can be: 'red', 'green',... or '#ddd', '#ffffff',...
            />
          </View>
    )
}