import type { ComponentProps, ReactNode } from "react"

type FieldProps = ComponentProps<"input"> & {
  icon: ReactNode
  trailing?: ReactNode
  error?: string
}

export default function Field({ icon, trailing, error, ...props }: FieldProps) {
  return (
    <div>
      <div
        className={`flex h-12 items-center gap-3 rounded-full border bg-white px-5 text-gray-400 focus-within:ring-2 ${
          error
            ? "border-red-400 focus-within:border-red-400 focus-within:ring-red-100"
            : "border-gray-200 focus-within:border-brand focus-within:ring-brand/20"
        }`}
      >
        {icon}
        <input
          {...props}
          aria-invalid={!!error}
          className="w-full bg-transparent text-sm text-gray-800 outline-none placeholder:text-gray-400"
        />
        {trailing}
      </div>
      {error && <p role="alert" className="mt-1 px-5 text-xs text-red-500">{error}</p>}
    </div>
  )
}