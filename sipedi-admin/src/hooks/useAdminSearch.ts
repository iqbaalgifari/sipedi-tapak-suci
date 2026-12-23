import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useAppSelector } from "@/hooks/useAppDispatch";
import { SearchRepository, type AdminSearchResult } from "@/repository/SearchRepository";

export const MIN_SEARCH_LENGTH = 2;

export function useDebouncedValue<T>(value: T, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

export const useAdminSearch = (q: string) => {
  const adminId = useAppSelector((state) => state.auth.user?.id);

  return useQuery({
    queryKey: ["admin-search", adminId, q],
    queryFn: ({ signal }) => SearchRepository.search(q, { signal }),
    enabled: !!adminId && q.length >= MIN_SEARCH_LENGTH,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
};

export interface SearchHit {
  key: string;
  title: string;
  subtitle: string | null;
  image: string | null;
  round: boolean;
  path: string;
}

export interface SearchGroupView {
  label: string;
  total: number;
  hits: SearchHit[];
}

export const searchPaths = {
  cls: (id: string) => `/detail-kelas/${id}`,
  program: (id: string) => `/detail-jurnal/${id}`,
  training: (id: string) => `/detail-latihan/${id}`,
  user: (id: string) => `/detail-pengguna/${id}`,
};

export function toSearchGroups(data?: AdminSearchResult): SearchGroupView[] {
  if (!data) return [];

  const groups: SearchGroupView[] = [
    {
      label: "Kelas",
      total: data.classes.total,
      hits: data.classes.items.map((c) => ({
        key: `cl-${c.id}`,
        title: c.name,
        subtitle: `Kelas ${c.class_type}`,
        image: c.image,
        round: false,
        path: searchPaths.cls(c.id),
      })),
    },
    {
      label: "Jurnal Kepelatihan",
      total: data.programs.total,
      hits: data.programs.items.map((p) => ({
        key: `pr-${p.id}`,
        title: p.name,
        subtitle: `${p.period_type === "Daily" ? "Harian" : p.period_type === "Weekly" ? "Mingguan" : "Bulanan"} · ${p.status === "Published" ? "Terbit" : p.status === "Archived" ? "Arsip" : "Draf"}`,
        image: null,
        round: false,
        path: searchPaths.program(p.id),
      })),
    },
    {
      label: "Latihan",
      total: data.trainings.total,
      hits: data.trainings.items.map((t) => ({
        key: `tr-${t.id}`,
        title: t.name,
        subtitle: null,
        image: t.image,
        round: false,
        path: searchPaths.training(t.id),
      })),
    },
    {
      label: "Gerakan",
      total: data.exercises.total,
      hits: data.exercises.items.map((e) => ({
        key: `ex-${e.id}`,
        title: e.name,
        subtitle: e.trainingName,
        image: e.image,
        round: false,
        path: searchPaths.training(e.trainingId),
      })),
    },
    {
      label: "Pengguna",
      total: data.users.total,
      hits: data.users.items.map((u) => ({
        key: `us-${u.id}`,
        title: u.username,
        subtitle: u.email,
        image: u.image,
        round: true,
        path: searchPaths.user(u.id),
      })),
    },
  ];

  return groups.filter((g) => g.hits.length > 0);
}
