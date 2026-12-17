"use client";

import { useEffect, useMemo, useState } from "react";

export const LIST_PAGE_SIZE_OPTIONS = [25, 50, 100, 200] as const;

export type ListPageSize = (typeof LIST_PAGE_SIZE_OPTIONS)[number];

export interface ListPaginationResult<T> {
  pagedItems: T[];
  page: number;
  setPage: (page: number) => void;
  pageSize: ListPageSize;
  setPageSize: (size: ListPageSize) => void;
  totalItems: number;
  totalPages: number;
  rangeStart: number;
  rangeEnd: number;
  hydrated: boolean;
}

const STORAGE_KEY = "genipet-list-page-size";

function readStoredPageSize(): ListPageSize {
  if (typeof window === "undefined") return 50;
  try {
    const v = Number(localStorage.getItem(STORAGE_KEY));
    if (LIST_PAGE_SIZE_OPTIONS.includes(v as ListPageSize)) {
      return v as ListPageSize;
    }
  } catch {
    /* ignore */
  }
  return 50;
}

export function useListPagination<T>(
  items: T[],
  options?: { defaultPageSize?: ListPageSize },
) {
  const [pageSize, setPageSizeState] = useState<ListPageSize>(
    options?.defaultPageSize ?? 50,
  );
  const [page, setPage] = useState(1);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setPageSizeState(readStoredPageSize());
    setHydrated(true);
  }, []);

  function setPageSize(size: ListPageSize) {
    setPageSizeState(size);
    try {
      localStorage.setItem(STORAGE_KEY, String(size));
    } catch {
      /* ignore */
    }
    setPage(1);
  }

  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  useEffect(() => {
    setPage((p) => Math.min(p, totalPages));
  }, [totalPages]);

  useEffect(() => {
    setPage(1);
  }, [totalItems, pageSize]);

  const safePage = Math.min(page, totalPages);

  const pagedItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, safePage, pageSize]);

  const rangeStart = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const rangeEnd = Math.min(safePage * pageSize, totalItems);

  return {
    pagedItems,
    page: safePage,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    rangeStart,
    rangeEnd,
    hydrated,
  };
}