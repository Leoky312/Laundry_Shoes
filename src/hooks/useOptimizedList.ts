import { useCallback, useMemo, useState } from 'react';

export interface UseOptimizedListOptions<T> {
  items: T[];
  pageSize?: number;
  filterFn: (item: T, query: string, statusFilter: string) => boolean;
  sortFn?: (a: T, b: T) => number;
}

/**
 * Task 2: Reusable hook implementing useMemo (filtered/sorted/paginated data)
 * and useCallback (stable handlers & pagination) to prevent unnecessary re-renders.
 */
export function useOptimizedList<T>({
  items,
  pageSize = 10,
  filterFn,
  sortFn,
}: UseOptimizedListOptions<T>) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const filteredItems = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    const matched = items.filter((item) =>
      filterFn(item, normalizedQuery, statusFilter)
    );
    if (sortFn) {
      return [...matched].sort(sortFn);
    }
    return matched;
  }, [items, searchQuery, statusFilter, filterFn, sortFn]);

  const visibleItems = useMemo(() => {
    return filteredItems.slice(0, page * pageSize);
  }, [filteredItems, page, pageSize]);

  const hasMore = visibleItems.length < filteredItems.length;

  const loadMore = useCallback(() => {
    setPage((prev) => (prev * pageSize < filteredItems.length ? prev + 1 : prev));
  }, [filteredItems.length, pageSize]);

  const handleSearchChange = useCallback((text: string) => {
    setSearchQuery(text);
    setPage(1);
  }, []);

  const handleStatusChange = useCallback((nextStatus: string) => {
    setStatusFilter(nextStatus);
    setPage(1);
  }, []);

  const resetFilters = useCallback(() => {
    setSearchQuery('');
    setStatusFilter('ALL');
    setPage(1);
  }, []);

  return {
    searchQuery,
    statusFilter,
    page,
    filteredItems,
    visibleItems,
    totalCount: filteredItems.length,
    hasMore,
    loadMore,
    handleSearchChange,
    handleStatusChange,
    resetFilters,
  };
}

export default useOptimizedList;
