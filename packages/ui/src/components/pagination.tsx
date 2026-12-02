import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "../lib/cn";

export interface PaginationProps {
  page: number;
  totalPages: number;
  hrefFor: (page: number) => string;
  previousLabel: string;
  nextLabel: string;
  ariaLabel: string;
  className?: string;
}

type PageItem = number | "ellipsis";

function pageItems(page: number, totalPages: number): PageItem[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const items: PageItem[] = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(totalPages - 1, page + 1);

  if (start > 2) items.push("ellipsis");
  for (let number = start; number <= end; number += 1) items.push(number);
  if (end < totalPages - 1) items.push("ellipsis");
  items.push(totalPages);
  return items;
}

export function Pagination({
  page,
  totalPages,
  hrefFor,
  previousLabel,
  nextLabel,
  ariaLabel,
  className,
}: PaginationProps) {
  const safeTotal = Math.max(1, totalPages);
  const safePage = Math.min(Math.max(1, page), safeTotal);

  return (
    <nav aria-label={ariaLabel} className={cn("flex items-center justify-center", className)}>
      <ul className="flex flex-wrap items-center gap-1">
        <li>
          {safePage > 1 ? (
            <a
              href={hrefFor(safePage - 1)}
              rel="prev"
              aria-label={previousLabel}
              className="inline-flex size-9 items-center justify-center rounded-[var(--radius-sm)] text-[var(--text)] hover:bg-[var(--surface-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
            >
              <ChevronLeft aria-hidden="true" className="size-4" />
            </a>
          ) : (
            <span
              aria-disabled="true"
              aria-label={previousLabel}
              className="inline-flex size-9 items-center justify-center rounded-[var(--radius-sm)] text-[var(--text-muted)] opacity-40"
            >
              <ChevronLeft aria-hidden="true" className="size-4" />
            </span>
          )}
        </li>

        {pageItems(safePage, safeTotal).map((item, index) =>
          item === "ellipsis" ? (
            <li
              key={`ellipsis-${index}`}
              aria-hidden="true"
              className="px-1 text-[var(--text-muted)]"
            >
              …
            </li>
          ) : (
            <li key={item}>
              {item === safePage ? (
                <span
                  aria-current="page"
                  className="inline-flex size-9 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--primary)] text-sm font-semibold text-[var(--primary-contrast)]"
                >
                  {item}
                </span>
              ) : (
                <a
                  href={hrefFor(item)}
                  className="inline-flex size-9 items-center justify-center rounded-[var(--radius-sm)] text-sm text-[var(--text)] hover:bg-[var(--surface-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
                >
                  {item}
                </a>
              )}
            </li>
          ),
        )}

        <li>
          {safePage < safeTotal ? (
            <a
              href={hrefFor(safePage + 1)}
              rel="next"
              aria-label={nextLabel}
              className="inline-flex size-9 items-center justify-center rounded-[var(--radius-sm)] text-[var(--text)] hover:bg-[var(--surface-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
            >
              <ChevronRight aria-hidden="true" className="size-4" />
            </a>
          ) : (
            <span
              aria-disabled="true"
              aria-label={nextLabel}
              className="inline-flex size-9 items-center justify-center rounded-[var(--radius-sm)] text-[var(--text-muted)] opacity-40"
            >
              <ChevronRight aria-hidden="true" className="size-4" />
            </span>
          )}
        </li>
      </ul>
    </nav>
  );
}
