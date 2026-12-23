import { useCallback, useEffect, useState } from "react"

export function useCountdown(seconds: number) {
  const [left, setLeft] = useState(seconds)

  useEffect(() => {
    if (left <= 0) return
    const id = setTimeout(() => setLeft((s) => s - 1), 1000)
    return () => clearTimeout(id)
  }, [left])

  const restart = useCallback(() => setLeft(seconds), [seconds])

  return { left, restart }
}