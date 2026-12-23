import moment from "moment"

export const DateConverter = {
    YYYYMMDD: date => {
        return moment(date).format("YYYY-MM-DD")
    },
    MMMDDYYYY: date => {
        return moment(date).format("MMM DD, YYYY")
    },
    MMMDDHHSS: date => {
        return moment(date).format("MMM DD, HH:mm")
    },
    DATEANDTIME: date => {
        return moment(date).format('D MMMM YYYY, h:mm a');
    }
}