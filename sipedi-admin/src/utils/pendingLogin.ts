// Hanya di memori: hilang saat halaman di-refresh, tidak pernah ke storage atau history
type PendingLogin = { email: string; password: string }

let pending: PendingLogin | null = null

export const setPendingLogin = (value: PendingLogin) => { pending = value }
export const getPendingLogin = () => pending
export const clearPendingLogin = () => { pending = null }