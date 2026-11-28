import { useMemo, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Button } from './Button';
import { Checkbox } from './Checkbox';
import { Select } from './Select';
import { Skeleton } from './Skeleton';

export interface ColumnDef<T> {
  id: string;
  header: string;
  accessor?: (row: T) => string | number;
  render?: (row: T) => ReactNode;
  sortable?: boolean;
  hideOnMobile?: boolean;
  width?: string;
  align?: 'left' | 'right';
}

export interface DataTableProps<T extends { id: string | number }> {
  data: T[];
  columns: Array<ColumnDef<T>>;
  loading?: boolean;
  toolbar?: ReactNode;
  emptyState?: ReactNode;
  selectable?: boolean;
  selectedIds?: Set<string | number>;
  onSelectionChange?: (next: Set<string | number>) => void;
  bulkActions?: ReactNode;
  renderMobileCard?: (row: T, selected: boolean, toggleSelect: () => void) => ReactNode;
  rowClassName?: (row: T) => string;
  initialSortId?: string;
  initialSortDir?: 'asc' | 'desc';
}

const PAGE_SIZE_OPTIONS = [
  { value: '10', label: '10 / page' },
  { value: '20', label: '20 / page' },
  { value: '50', label: '50 / page' },
];

/**
 * Generic typed data table with sorting, pagination (10/20/50), optional row selection,
 * bulk-action bar, loading skeletons, empty state, and responsive mobile cards.
 */
export function DataTable<T extends { id: string | number }>({
  data,
  columns,
  loading = false,
  toolbar,
  emptyState,
  selectable = false,
  selectedIds,
  onSelectionChange,
  bulkActions,
  renderMobileCard,
  rowClassName,
  initialSortId,
  initialSortDir = 'asc',
}: DataTableProps<T>) {
  const [sortId, setSortId] = useState<string | null>(initialSortId ?? null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>(initialSortDir);
  const [pageSize, setPageSize] = useState<number>(10);
  const [page, setPage] = useState<number>(1);

  const sortedData = useMemo(() => {
    if (!sortId) return data;
    const col = columns.find((c) => c.id === sortId);
    if (!col?.accessor) return data;

    const accessor = col.accessor;
    return [...data].sort((a, b) => {
      const av = accessor(a);
      const bv = accessor(b);
      let cmp = 0;
      if (typeof av === 'number' && typeof bv === 'number') {
        cmp = av - bv;
      } else {
        cmp = String(av).localeCompare(String(bv));
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [data, columns, sortId, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedData.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const pageRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sortedData.slice(start, start + pageSize);
  }, [sortedData, safePage, pageSize]);

  const handleSort = (col: ColumnDef<T>) => {
    if (!col.sortable) return;
    if (sortId === col.id) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortId(col.id);
      setSortDir('asc');
    }
    setPage(1);
  };

  const allPageSelected =
    selectable &&
    pageRows.length > 0 &&
    pageRows.every((row) => selectedIds?.has(row.id));

  const toggleAllOnPage = () => {
    if (!onSelectionChange || !selectedIds) return;
    const next = new Set(selectedIds);
    if (allPageSelected) {
      for (const r of pageRows) next.delete(r.id);
    } else {
      for (const r of pageRows) next.add(r.id);
    }
    onSelectionChange(next);
  };

  const toggleRow = (id: string | number) => {
    if (!onSelectionChange || !selectedIds) return;
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSelectionChange(next);
  };

  const startNum = sortedData.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endNum = Math.min(safePage * pageSize, sortedData.length);

  return (
    <div className="space-y-4">
      {toolbar}

      {/* Bulk action bar */}
      {selectable && selectedIds && selectedIds.size > 0 && bulkActions && (
        <div
          role="region"
          aria-label="Bulk actions"
          className="glass flex flex-wrap items-center justify-between gap-3 rounded-2xl border-primary/40 bg-primary/10 px-4 py-3"
        >
          <span className="text-xs font-semibold text-primary">
            {selectedIds.size} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">{bulkActions}</div>
        </div>
      )}

      {loading ? (
        <div className="glass space-y-3 rounded-2xl p-5">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : sortedData.length === 0 ? (
        emptyState ?? null
      ) : (
        <div className="glass overflow-hidden rounded-2xl">
          {/* Desktop table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 bg-panel-light/40 text-xs uppercase tracking-wider text-muted">
                  {selectable && (
                    <th className="w-10 px-4 py-3">
                      <Checkbox
                        aria-label="Select all rows on page"
                        checked={allPageSelected}
                        onChange={toggleAllOnPage}
                      />
                    </th>
                  )}
                  {columns.map((col) => {
                    const isSorted = sortId === col.id;
                    const ariaSort: 'ascending' | 'descending' | 'none' | undefined =
                      col.sortable
                        ? isSorted
                          ? sortDir === 'asc'
                            ? 'ascending'
                            : 'descending'
                          : 'none'
                        : undefined;

                    return (
                      <th
                        key={col.id}
                        aria-sort={ariaSort}
                        style={col.width ? { width: col.width } : undefined}
                        className={cn(
                          'px-4 py-3 font-semibold',
                          col.align === 'right' && 'text-right',
                          col.hideOnMobile && 'hidden lg:table-cell'
                        )}
                      >
                        {col.sortable ? (
                          <button
                            type="button"
                            onClick={() => handleSort(col)}
                            className={cn(
                              'inline-flex items-center gap-1 hover:text-primary focus:outline-none focus:text-primary',
                              col.align === 'right' && 'flex-row-reverse'
                            )}
                          >
                            <span>{col.header}</span>
                            {isSorted ? (
                              sortDir === 'asc' ? (
                                <ArrowUp className="h-3.5 w-3.5 text-primary" />
                              ) : (
                                <ArrowDown className="h-3.5 w-3.5 text-primary" />
                              )
                            ) : (
                              <ArrowUpDown className="h-3.5 w-3.5 opacity-60" />
                            )}
                          </button>
                        ) : (
                          col.header
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {pageRows.map((row) => {
                  const isSelected = Boolean(selectedIds?.has(row.id));
                  return (
                    <tr
                      key={row.id}
                      className={cn(
                        'transition-colors hover:bg-white/[0.03]',
                        isSelected && 'bg-primary/[0.06]',
                        rowClassName?.(row)
                      )}
                    >
                      {selectable && (
                        <td className="px-4 py-3">
                          <Checkbox
                            aria-label={`Select row ${row.id}`}
                            checked={isSelected}
                            onChange={() => toggleRow(row.id)}
                          />
                        </td>
                      )}
                      {columns.map((col) => (
                        <td
                          key={col.id}
                          className={cn(
                            'px-4 py-3',
                            col.align === 'right' && 'text-right',
                            col.hideOnMobile && 'hidden lg:table-cell'
                          )}
                        >
                          {col.render
                            ? col.render(row)
                            : col.accessor
                              ? col.accessor(row)
                              : null}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile card view */}
          <div className="divide-y divide-white/10 md:hidden">
            {pageRows.map((row) => {
              const isSelected = Boolean(selectedIds?.has(row.id));
              if (renderMobileCard) {
                return (
                  <div key={row.id} className={cn('p-4', rowClassName?.(row))}>
                    {renderMobileCard(row, isSelected, () => toggleRow(row.id))}
                  </div>
                );
              }

              return (
                <div key={row.id} className={cn('space-y-2 p-4', rowClassName?.(row))}>
                  {selectable && (
                    <Checkbox
                      label="Select"
                      checked={isSelected}
                      onChange={() => toggleRow(row.id)}
                    />
                  )}
                  {columns.map((col) => (
                    <div key={col.id} className="flex items-start justify-between gap-3 text-xs">
                      <span className="font-medium text-muted">{col.header}</span>
                      <div className="text-right text-text">
                        {col.render
                          ? col.render(row)
                          : col.accessor
                            ? col.accessor(row)
                            : null}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>

          {/* Pagination bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-4 py-3 text-xs text-muted">
            <span aria-live="polite">
              Showing {startNum}&ndash;{endNum} of {sortedData.length}
            </span>

            <div className="flex items-center gap-3">
              <div className="w-28">
                <Select
                  aria-label="Rows per page"
                  value={String(pageSize)}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  options={PAGE_SIZE_OPTIONS}
                />
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Prev
                </Button>
                <span className="px-1.5">
                  {safePage} / {totalPages}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
