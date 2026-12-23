import Toast from "react-native-toast-message"

export const ShowToast = (type: string, text1: string, text2: string) => {
    return Toast.show({
        type: type,
        text1,
        text2,
        position: "top",
        avoidKeyboard: true,
        swipeable: true,
        visibilityTime: 3000,
        text1Style: {fontFamily: "Jost-Bold", fontSize: 16, color: type === "success" ? "green" : type === "error" ? "red" : "blue"},
        text2Style: {fontFamily: "Jost-Medium", fontSize: 14, color: "gray"}
    })
}