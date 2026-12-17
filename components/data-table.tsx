import { useId, useState, type ReactNode } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import styles from "./data-table.module.css";

export type DataTableColumn<Row> = {
  id: string;
  header: string;
  cell: (row: Row, index: number) => ReactNode;
  align?: "start" | "center" | "end";
  rowHeader?: boolean;
};

type TableFilter<Row> = {
  id: string;
  label: string;
  options: readonly { value: string; label: string }[];
  getValue: (row: Row) => string;
};

type DataTableProps<Row> = {
  label: string;
  title?: string;
  rows: readonly Row[];
  columns: readonly DataTableColumn<Row>[];
  getRowId: (row: Row) => string;
  getRowLabel?: (row: Row) => string;
  search?: { placeholder: string; getText: (row: Row) => string };
  filters?: readonly TableFilter<Row>[];
  rowAction?: (row: Row) => ReactNode;
  headerAction?: ReactNode;
  toolbarStart?: ReactNode;
  toolbarAction?: ReactNode;
  selectable?: boolean;
  pageSize?: number;
  emptyMessage?: string;
};

function normalizeSearch(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("id");
}

export function DataTable<Row>({
  label,
  title,
  rows,
  columns,
  getRowId,
  getRowLabel = getRowId,
  search,
  filters = [],
  rowAction,
  headerAction,
  toolbarStart,
  toolbarAction,
  selectable = false,
  pageSize,
  emptyMessage = "Belum ada data.",
}: DataTableProps<Row>) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const [requestedPage, setRequestedPage] = useState(1);
  const [selection, setSelection] = useState<Set<string>>(() => new Set());

  const searchQuery = normalizeSearch(query.trim());
  const activeFilters = filters.filter((filter) => filterValues[filter.id]);
  const filtered = rows.filter((row) => (
    (!searchQuery || !search || normalizeSearch(search.getText(row)).includes(searchQuery)) &&
    activeFilters.every((filter) => filter.getValue(row) === filterValues[filter.id])
  ));
  const totalPages = pageSize ? Math.max(1, Math.ceil(filtered.length / pageSize)) : 1;
  const page = Math.min(requestedPage, totalPages);
  const offset = pageSize ? (page - 1) * pageSize : 0;
  const visible = pageSize ? filtered.slice(offset, offset + pageSize) : filtered;
  const visibleIds = visible.map(getRowId);
  const selectedVisible = visibleIds.filter((rowId) => selection.has(rowId)).length;
  const selectedCount = selectable ? rows.filter((row) => selection.has(getRowId(row))).length : 0;
  const allChecked = visibleIds.length > 0 && selectedVisible === visibleIds.length;
  const hasFilters = Boolean(searchQuery) || activeFilters.length > 0;

  function selectRows(ids: string[], checked: boolean) {
    setSelection((previous) => {
      const next = new Set(previous);
      for (const rowId of ids) {
        if (checked) next.add(rowId);
        else next.delete(rowId);
      }
      return next;
    });
  }

  function clearFilters() {
    setQuery("");
    setFilterValues({});
    setRequestedPage(1);
  }

  return (
    <div className={styles.root} data-framed={Boolean(title || headerAction || toolbarAction)}>
      {(title || headerAction) && (
        <div className={styles.header}>
          {title && <h2>{title}</h2>}
          {headerAction}
        </div>
      )}
      {(search || filters.length > 0 || toolbarStart || toolbarAction) && (
        <div className={styles.toolbar}>
          {toolbarStart && <div className={styles.toolbarStart}>{toolbarStart}</div>}
          {search && (
            <div className={styles.search}>
              <Search aria-hidden="true" />
              <input
                type="search"
                aria-label={search.placeholder}
                placeholder={search.placeholder}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setRequestedPage(1);
                }}
              />
            </div>
          )}
          {filters.map((filter) => (
            <div className={styles.filter} key={filter.id}>
              <label htmlFor={`${id}-${filter.id}`}>{filter.label}</label>
              <div className={styles.select}>
                <select
                  id={`${id}-${filter.id}`}
                  value={filterValues[filter.id] ?? ""}
                  onChange={(event) => {
                    setFilterValues({ ...filterValues, [filter.id]: event.target.value });
                    setRequestedPage(1);
                  }}
                >
                  <option value="">Semua</option>
                  {filter.options.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                </select>
                <ChevronDown aria-hidden="true" />
              </div>
            </div>
          ))}
          {hasFilters && <button type="button" className={styles.clearFilters} onClick={clearFilters}><X aria-hidden="true" /> Reset filter</button>}
          {toolbarAction && <div className={styles.toolbarAction}>{toolbarAction}</div>}
        </div>
      )}
      <div className={styles.scroller} role="region" aria-label={label} tabIndex={0}>
        <table className={styles.table}>
          <caption className={styles.srOnly}>{label}</caption>
          <thead>
            <tr>
              {selectable && (
                <th className={styles.checkCell} scope="col">
                  <input
                    type="checkbox"
                    aria-label="Pilih semua baris di halaman ini"
                    checked={allChecked}
                    disabled={visibleIds.length === 0}
                    ref={(element) => {
                      if (element) element.indeterminate = selectedVisible > 0 && !allChecked;
                    }}
                    onChange={(event) => selectRows(visibleIds, event.target.checked)}
                  />
                </th>
              )}
              {columns.map((column) => (
                <th key={column.id} scope="col" data-align={column.align}>{column.header}</th>
              ))}
              {rowAction && <th className={styles.actionCell} scope="col">Aksi</th>}
            </tr>
          </thead>
          <tbody>
            {visible.map((row, index) => {
              const rowId = visibleIds[index];
              const selected = selectable && selection.has(rowId);
              return (
                <tr key={rowId} data-selected={selected}>
                  {selectable && (
                    <td className={styles.checkCell}>
                      <input
                        type="checkbox"
                        aria-label={`Pilih ${getRowLabel(row)}`}
                        checked={selected}
                        onChange={(event) => selectRows([rowId], event.target.checked)}
                      />
                    </td>
                  )}
                  {columns.map((column) => {
                    const Cell = column.rowHeader ? "th" : "td";
                    return (
                      <Cell key={column.id} scope={column.rowHeader ? "row" : undefined} data-align={column.align}>
                        {column.cell(row, offset + index)}
                      </Cell>
                    );
                  })}
                  {rowAction && <td className={styles.actionCell}>{rowAction(row)}</td>}
                </tr>
              );
            })}
            {visible.length === 0 && (
              <tr><td className={styles.empty} colSpan={columns.length + Number(selectable) + Number(Boolean(rowAction))}>
                {hasFilters ? "Tidak ada data yang cocok dengan pencarian atau filter." : emptyMessage}
              </td></tr>
            )}
          </tbody>
        </table>
      </div>
      {(pageSize || selectable) && (
        <div className={styles.footer}>
          <div className={styles.footerStats} aria-live="polite">
            <span>{filtered.length ? `${offset + 1}–${offset + visible.length} dari ${filtered.length} baris` : "0 baris"}</span>
            {selectedCount > 0 && (
              <span className={styles.selection}>
                {selectedCount} dipilih <button type="button" onClick={() => setSelection(new Set())}>Bersihkan pilihan</button>
              </span>
            )}
          </div>
          {pageSize && (
            <nav aria-label={`Paginasi ${label}`} className={styles.pagination}>
              <button type="button" aria-label="Halaman sebelumnya" disabled={page === 1} onClick={() => setRequestedPage(page - 1)}>
                <ChevronLeft aria-hidden="true" />
              </button>
              <span>{page} / {totalPages}</span>
              <button type="button" aria-label="Halaman berikutnya" disabled={page === totalPages} onClick={() => setRequestedPage(page + 1)}>
                <ChevronRight aria-hidden="true" />
              </button>
            </nav>
          )}
        </div>
      )}
    </div>
  );
}
