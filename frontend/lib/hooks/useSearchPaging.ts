'use client';

import { useCallback, useState } from 'react';
import { useDebouncedValue } from './useDebouncedValue';

/**
 * Search text plus page number for a skip/take list. Typing resets to the
 * first page; `variables` holds the debounced values to query with.
 */
export function useSearchPaging(pageSize: number) {
  const [search, setSearchText] = useState('');
  const [page, setPage] = useState(0);
  const debounced = useDebouncedValue(search.trim());

  const setSearch = useCallback((value: string) => {
    setSearchText(value);
    setPage(0);
  }, []);

  return {
    search,
    setSearch,
    page,
    setPage,
    variables: { search: debounced || undefined, skip: page * pageSize, take: pageSize },
  };
}
