import { useState } from "react"

type AvatarProps = {
  image?: string | null
  name: string
  className?: string   // ukuran, rounded, dan ukuran huruf
  inverted?: boolean   // dipakai saat berada di atas chip/tombol aktif
}

export default function Avatar({ image, name, className = "size-11 rounded-xl text-base", inverted = false }: AvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const initial = name.trim().charAt(0).toUpperCase() || "?"

  if (image && failedSrc !== image) {
    return (
      <img
        src={image}
        alt={name}
        onError={() => setFailedSrc(image)}
        className={`shrink-0 object-cover ${className}`}
      />
    )
  }

  return (
    <div
      aria-label={name}
      className={`flex shrink-0 items-center justify-center font-semibold ${className}`}
      style={
        inverted
          ? {
              backgroundColor: "color-mix(in srgb, var(--admin-btn-text) 16%, transparent)",
              color: "var(--admin-btn-text)",
            }
          : { backgroundColor: "var(--admin-btn-bg)", color: "var(--admin-btn-text)" }
      }
    >
      {initial}
    </div>
  )
}