import {convert} from "convert"

export const convertToCountdown = (seconds: number) => {
    const totalMinutes = convert(seconds, "seconds").to("minutes"); // this is a float like 3
    const minutes = Math.floor(totalMinutes); // e.g. 3
    const remainingSeconds = seconds % 60;   // e.g. 0 for 180

    const paddedMinutes = String(minutes).padStart(2, "0");
    const paddedSeconds = String(remainingSeconds).padStart(2, "0");

    return `${paddedMinutes}:${paddedSeconds}`;
}