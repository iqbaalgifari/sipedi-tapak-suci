import { useEffect, useId, useMemo, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Loader2, Search } from "lucide-react"
import { useTranslation } from "react-i18next"

import {
  MIN_SEARCH_LENGTH,
  toSearchGroups,
  useAdminSearch,
  useDebouncedValue,
} from "@/hooks/useAdminSearch"
import type { SearchHit } from "@/hooks/useAdminSearch"

function Thumb({ hit }: { hit: SearchHit }) {
  const shape = hit.round ? "rounded-full" : "rounded-lg"
  return hit.image ? (
    <img src={hit.image} alt="" className={`size-9 shrink-0 object-cover ${shape}`} />
  ) : (
    <span
      aria-hidden
      className={`flex size-9 shrink-0 items-center justify-center text-xs font-semibold ${shape}`}
      style={{ backgroundColor: "var(--admin-btn-bg)", color: "var(--admin-btn-text)" }}
    >
      {hit.title.charAt(0).toUpperCase()}
    </span>
  )
}

export default function GlobalSearch() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listId = useId()

  const [value, setValue] = useState("")
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)

  const trimmed = value.trim()
  const debounced = useDebouncedValue(trimmed, 300)
  const { data, isError, isFetching, refetch } = useAdminSearch(debounced)

  const groups = useMemo(() => toSearchGroups(data), [data])
  const hits = useMemo(() => groups.flatMap((g) => g.hits), [groups])

  const tooShort = trimmed.length < MIN_SEARCH_LENGTH
  const waiting = !tooShort && (trimmed !== debounced || isFetching) // menunggu debounce atau request
  const showPanel = open && trimmed.length > 0

  // Mulai dari hasil pertama setiap hasil berganti
  useEffect(() => setActive(0), [hits])

  // Jaga item aktif tetap terlihat saat navigasi dengan panah
  useEffect(() => {
    if (!open) return
    document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" })
  }, [active, open, listId])

  // Tutup saat klik di luar
  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener("pointerdown", onPointerDown)
    return () => document.removeEventListener("pointerdown", onPointerDown)
  }, [open])

  const go = (hit: SearchHit) => {
    setOpen(false)
    setValue("")
    inputRef.current?.blur()
    navigate(hit.path)
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      if (open) setOpen(false)
      else inputRef.current?.blur()
      return
    }
    if (!hits.length) return
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setOpen(true)
      setActive((i) => (i + 1) % hits.length)
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setActive((i) => (i - 1 + hits.length) % hits.length)
    } else if (e.key === "Enter" && showPanel && hits[active]) {
      e.preventDefault()
      go(hits[active])
    }
  }

  let offset = 0 // indeks global item di semua grup, dipakai untuk id dan status aktif

  return (
    <div ref={rootRef} className="relative min-w-0 flex-1">
      <div className="admin-navbar-surface flex h-11 items-center gap-2 rounded-xl px-4 shadow-sm focus-within:ring-2 focus-within:ring-brand/25">
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-label={t("search.label")}
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showPanel && hits.length ? `${listId}-${active}` : undefined}
          autoComplete="off"
          enterKeyHint="search"
          placeholder={t("search.placeholder")}
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
        />
        {waiting ? (
          <Loader2 size={18} className="shrink-0 animate-spin text-slate-300" aria-hidden />
        ) : (
          <Search size={18} className="shrink-0 text-slate-300" aria-hidden />
        )}
      </div>

      {showPanel && (
        <div className="absolute inset-x-0 top-full z-50 mt-2 max-h-[min(28rem,70vh)] overflow-y-auto rounded-2xl bg-white shadow-xl ring-1 ring-slate-200">
          {tooShort ? (
            <p className="px-4 py-6 text-center text-xs text-slate-500">
              {t("search.minChars", { min: MIN_SEARCH_LENGTH })}
            </p>
          ) : isError ? (
            <div className="px-4 py-8 text-center text-sm text-slate-600">
              <p>{t("search.failed")}</p>
              <button
                type="button"
                onClick={() => refetch()}
                className="mt-2 text-xs font-medium text-slate-900 underline underline-offset-2"
              >
                {t("common.tryAgain")}
              </button>
            </div>
          ) : hits.length === 0 ? (
            waiting ? (
              <p className="px-4 py-8 text-center text-xs text-slate-500">{t("search.searching")}</p>
            ) : (
              <div className="px-4 py-8 text-center">
                <p className="text-sm font-medium">{t("search.noResults", { q: debounced })}</p>
                <p className="mt-1 text-xs text-slate-500">{t("search.noResultsHint")}</p>
              </div>
            )
          ) : (
            <div id={listId} role="listbox" aria-label={t("search.results")} className="py-1">
              {groups.map((group) => {
                const headingId = `${listId}-${group.label.replace(/\s/g, "")}`
                return (
                  <div key={group.label} role="group" aria-labelledby={headingId}>
                    <div className="flex items-baseline justify-between px-4 pb-1 pt-3">
                      <h3 id={headingId} className="text-xs font-semibold text-slate-500">
                        {group.label}
                      </h3>
                      {group.total > group.hits.length && (
                        <span className="text-[11px] text-slate-400">
                          {t("search.showing", { shown: group.hits.length, total: group.total })}
                        </span>
                      )}
                    </div>
                    {group.hits.map((hit) => {
                      const index = offset++
                      const isActive = index === active
                      return (
                        <div
                          key={hit.key}
                          id={`${listId}-${index}`}
                          role="option"
                          aria-selected={isActive}
                          onMouseEnter={() => setActive(index)}
                          onMouseDown={(e) => e.preventDefault()} // fokus tetap di input
                          onClick={() => go(hit)}
                          className={`flex cursor-pointer items-center gap-3 px-4 py-2 ${isActive ? "bg-slate-100" : ""}`}
                        >
                          <Thumb hit={hit} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">{hit.title}</span>
                            {hit.subtitle && (
                              <span className="block truncate text-xs text-slate-500">{hit.subtitle}</span>
                            )}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}