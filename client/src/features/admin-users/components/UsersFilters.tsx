import { SearchIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import type { ListUsersParams } from '../types';

const SEARCH_DEBOUNCE_MS = 400;
// Radix Select can't use "" as a value, so "all" stands for "no filter".
const ALL = 'all';

interface UsersFiltersProps {
  params: ListUsersParams;
  setParams: (patch: Partial<ListUsersParams>, options?: { replace?: boolean }) => void;
}

const selectTriggerClass =
  'h-[46px] min-w-[150px] border-[1.5px] bg-white text-sm font-bold data-[size=default]:h-[46px]';

export function UsersFilters({ params, setParams }: UsersFiltersProps) {
  // The box keeps its own text so typing feels instant; the URL is updated 400 ms after
  // the last keystroke, which is what triggers the request.
  const [searchText, setSearchText] = useState(params.search);
  const debouncedSearch = useDebouncedValue(searchText, SEARCH_DEBOUNCE_MS);

  // If the URL's search changes some other way (Back button, "Clear filters"), show it in the box.
  // This is React's "adjust state while rendering" pattern: no effect, no extra render pass.
  const [urlSearch, setUrlSearch] = useState(params.search);
  if (params.search !== urlSearch) {
    setUrlSearch(params.search);
    setSearchText(params.search);
  }

  useEffect(() => {
    const trimmed = debouncedSearch.trim();
    if (trimmed !== params.search) {
      // replace: one history entry per search, not one per pause in typing.
      setParams({ search: trimmed }, { replace: true });
    }
    // Only a new debounced value should trigger this, not every URL change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  return (
    <div className="flex flex-wrap items-end gap-3">
      <label className="flex h-[46px] min-w-[240px] flex-[1_1_280px] items-center gap-2 rounded-lg border-[1.5px] border-border bg-white px-3.5 text-muted-foreground focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50">
        <SearchIcon className="size-[18px] flex-none" aria-hidden="true" />
        <span className="sr-only">Search users</span>
        <input
          type="search"
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
          placeholder="Search by name or email"
          maxLength={60}
          className="w-full bg-transparent text-sm text-ink outline-none placeholder:text-muted-foreground"
        />
      </label>

      <div className="flex flex-col gap-1">
        <Label htmlFor="filter-role" className="text-xs font-extrabold text-ink-soft">
          Role
        </Label>
        <Select
          value={params.role ?? ALL}
          onValueChange={(value) =>
            setParams({ role: value === ALL ? null : (value as ListUsersParams['role']) })
          }
        >
          <SelectTrigger id="filter-role" className={selectTriggerClass}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All roles</SelectItem>
            <SelectItem value="tutor">Tutors</SelectItem>
            <SelectItem value="student">Students</SelectItem>
            <SelectItem value="admin">Admins</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1">
        <Label htmlFor="filter-status" className="text-xs font-extrabold text-ink-soft">
          Status
        </Label>
        <Select
          value={params.status ?? ALL}
          onValueChange={(value) =>
            setParams({ status: value === ALL ? null : (value as ListUsersParams['status']) })
          }
        >
          <SelectTrigger id="filter-status" className={selectTriggerClass}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Any status</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="blocked">Blocked</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
