import { v2 as cloudinary } from "cloudinary" // sesuaikan dengan import cloudinary di projectmu

export const deleteFromCloudinary = async ({ images = [], videos = [] }) => {
    const jobs = []

    for (const [type, ids] of [["image", images], ["video", videos]]) {
        const unique = [...new Set(ids.filter(Boolean))]
        for (let i = 0; i < unique.length; i += 100) {
            jobs.push(
                cloudinary.api.delete_resources(unique.slice(i, i + 100), {
                    resource_type: type,   // video wajib "video"
                    invalidate: true
                })
            )
        }
    }

    const results = await Promise.allSettled(jobs)
    results.forEach(r => {
        if (r.status === "rejected") console.error("Cloudinary delete failed:", r.reason)
    })
}