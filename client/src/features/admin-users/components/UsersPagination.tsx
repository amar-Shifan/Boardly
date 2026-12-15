import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
} from '@/components/ui/pagination';
import { getPageNumbers } from '../page-numbers';
import type { PageMeta } from '../types';

interface UsersPaginationProps {
  meta: PageMeta;
  onPageChange: (page: number) => void;
}

const pageButtonClass = 'size-10 rounded-[10px] border-[1.5px] border-[#E7E3F5] font-extrabold';

export function UsersPagination({ meta, onPageChange }: UsersPaginationProps) {
  const { page, limit, total, totalPages } = meta;
  const first = total === 0 ? 0 : (page - 1) * limit + 1;
  const last = Math.min(page * limit, total);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-3 pt-1">
      <p className="text-sm font-bold text-muted-foreground" aria-live="polite">
        Showing {first.toLocaleString()}–{last.toLocaleString()} of {total.toLocaleString()}
      </p>

      {totalPages > 1 && (
        <Pagination className="mx-0 w-auto">
          <PaginationContent className="gap-1.5">
            <PaginationItem>
              <Button
                variant="outline"
                size="icon"
                className={pageButtonClass}
                aria-label="Previous page"
                disabled={page <= 1}
                onClick={() => onPageChange(page - 1)}
              >
                <ChevronLeftIcon aria-hidden="true" />
              </Button>
            </PaginationItem>

            {getPageNumbers(page, totalPages).map((item, index) =>
              item === 'gap' ? (
                <PaginationItem key={`gap-${index}`}>
                  <PaginationEllipsis />
                </PaginationItem>
              ) : (
                <PaginationItem key={item}>
                  <Button
                    variant={item === page ? 'default' : 'outline'}
                    className={`${pageButtonClass} min-w-10 px-2 ${item === page ? 'border-0' : ''}`}
                    aria-current={item === page ? 'page' : undefined}
                    aria-label={`Page ${item}`}
                    onClick={() => onPageChange(item)}
                  >
                    {item}
                  </Button>
                </PaginationItem>
              ),
            )}

            <PaginationItem>
              <Button
                variant="outline"
                size="icon"
                className={pageButtonClass}
                aria-label="Next page"
                disabled={page >= totalPages}
                onClick={() => onPageChange(page + 1)}
              >
                <ChevronRightIcon aria-hidden="true" />
              </Button>
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      )}
    </div>
  );
}
