import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Inbox,
  Plus,
  Printer,
  Search,
  X,
} from 'lucide-react';
import { AuditTrailEntry } from '../../../data/principalRichData';

export function exportToCsv(
  filename: string,
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][]
): void {
  const esc = (v: string | number | boolean | null | undefined) => {
    const s = String(v ?? '');
    return s.includes(',') || s.includes('"') || s.includes('\n')
      ? `"${s.replace(/"/g, '""')}"`
      : s;
  };
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function KpiCard({
  label,
  value,
  sub,
  tone = 'text-white',
  icon: Icon,
  onClick,
}: {
  label: string;
  value: string | number;
  sub?: string;
  tone?: string;
  icon?: React.FC<{ className?: string }>;
  onClick?: () => void;
}) {
  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp
      onClick={onClick}
      className={`campus-card p-4 text-left transition ${
        onClick ? 'hover:border-[#A855F7]/60 cursor-pointer' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-medium text-[var(--text-muted)]">{label}</span>
        {Icon && (
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#7C3AED]/15 text-[#C084FC]">
            <Icon className="h-3.5 w-3.5" />
          </span>
        )}
      </div>
      <div className={`mt-2 text-2xl font-extrabold font-mono-num ${tone}`}>{value}</div>
      {sub && <div className="mt-1 text-[11px] text-[var(--text-muted)]">{sub}</div>}
    </Comp>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const lower = status.toLowerCase();
  let cls = 'bg-slate-500/15 text-slate-300 border-slate-500/30';
  if (
    ['active', 'approved', 'paid', 'pass', 'passed', 'resolved', 'completed', 'available', 'open', 'present'].includes(lower)
  ) {
    cls = 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
  } else if (
    ['pending', 'under review', 'in progress', 'partial', 'upcoming', 'scheduled', 'late', 'referred', 'medium'].includes(lower)
  ) {
    cls = 'bg-amber-500/15 text-amber-300 border-amber-500/30';
  } else if (
    ['rejected', 'deactivated', 'failed', 'absent', 'overdue', 'critical', 'high', 'maintenance', 'withdrawn', 'suspended'].includes(lower)
  ) {
    cls = 'bg-rose-500/15 text-rose-300 border-rose-500/30';
  } else if (['archived', 'graduated', 'replaced', 'on_leave', 'full'].includes(lower)) {
    cls = 'bg-purple-500/15 text-purple-200 border-purple-500/30';
  }
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold capitalize ${cls}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
}

export function ChartCard({
  title,
  subtitle,
  caption,
  children,
  className = '',
}: {
  title: string;
  subtitle?: string;
  caption?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`campus-card p-5 flex flex-col ${className}`}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-[var(--text-primary)]">{title}</h3>
          {subtitle && <p className="text-[11px] text-[var(--text-muted)]">{subtitle}</p>}
        </div>
        {caption && (
          <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] text-[var(--text-muted)]">
            {caption}
          </span>
        )}
      </div>
      <div className="flex-1 min-h-[220px]">{children}</div>
    </div>
  );
}

export function SubpageTabs({
  tabs,
  activeTab,
  onSelect,
}: {
  tabs: string[];
  activeTab: string;
  onSelect: (tab: string) => void;
}) {
  return (
    <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
      {tabs.map((tab) => (
        <button
          key={tab}
          onClick={() => onSelect(tab)}
          className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
            activeTab === tab
              ? 'bg-gradient-to-r from-[#7C3AED] to-[#2563EB] text-white shadow'
              : 'border border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[#A855F7]/50 hover:text-[var(--text-primary)]'
          }`}
        >
          {tab}
        </button>
      ))}
    </div>
  );
}

export function DataToolbar({
  search,
  onSearchChange,
  searchPlaceholder = 'Search records...',
  deptFilter,
  onDeptFilterChange,
  departments,
  statusFilter,
  onStatusFilterChange,
  statuses,
  academicYear,
  onAcademicYearChange,
  semesterFilter,
  onSemesterFilterChange,
  onExportCsv,
  onPrint,
  createLabel,
  onCreate,
  extra,
}: {
  search: string;
  onSearchChange: (val: string) => void;
  searchPlaceholder?: string;
  deptFilter?: string;
  onDeptFilterChange?: (val: string) => void;
  departments?: string[];
  statusFilter?: string;
  onStatusFilterChange?: (val: string) => void;
  statuses?: string[];
  academicYear?: string;
  onAcademicYearChange?: (val: string) => void;
  semesterFilter?: string;
  onSemesterFilterChange?: (val: string) => void;
  onExportCsv?: () => void;
  onPrint?: () => void;
  createLabel?: string;
  onCreate?: () => void;
  extra?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[var(--border-card)] bg-[var(--bg-surface)]/80 p-3">
      <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="campus-input w-full pl-9 pr-3 py-1.5 text-xs"
          />
        </div>

        {onAcademicYearChange && (
          <select
            value={academicYear || '2026-27'}
            onChange={(e) => onAcademicYearChange(e.target.value)}
            className="campus-input px-2.5 py-1.5 text-xs"
            aria-label="Academic year"
          >
            <option value="2026-27">AY 2026-27</option>
            <option value="2025-26">AY 2025-26</option>
            <option value="2024-25">AY 2024-25</option>
          </select>
        )}

        {onSemesterFilterChange && (
          <select
            value={semesterFilter || 'All'}
            onChange={(e) => onSemesterFilterChange(e.target.value)}
            className="campus-input px-2.5 py-1.5 text-xs"
            aria-label="Semester"
          >
            <option value="All">All Semesters</option>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
              <option key={s} value={String(s)}>
                Sem {s}
              </option>
            ))}
          </select>
        )}

        {departments && onDeptFilterChange && (
          <select
            value={deptFilter || 'All'}
            onChange={(e) => onDeptFilterChange(e.target.value)}
            className="campus-input px-2.5 py-1.5 text-xs"
            aria-label="Department"
          >
            <option value="All">All Depts</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        )}

        {statuses && onStatusFilterChange && (
          <select
            value={statusFilter || 'All'}
            onChange={(e) => onStatusFilterChange(e.target.value)}
            className="campus-input px-2.5 py-1.5 text-xs"
            aria-label="Status"
          >
            <option value="All">All Statuses</option>
            {statuses.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        )}

        {extra}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {onExportCsv && (
          <button
            onClick={onExportCsv}
            className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
        )}
        {onPrint && (
          <button
            onClick={onPrint}
            className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold"
          >
            <Printer className="h-3.5 w-3.5" /> Print
          </button>
        )}
        {createLabel && onCreate && (
          <button
            onClick={onCreate}
            className="campus-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold"
          >
            <Plus className="h-3.5 w-3.5" /> {createLabel}
          </button>
        )}
      </div>
    </div>
  );
}

export interface TableColumn<T> {
  key: string;
  label: string;
  sortValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
  className?: string;
}

export function SortableTable<T>({
  rows,
  columns,
  rowKey,
  pageSize = 8,
  emptyTitle = 'No matching records',
  emptyDescription = 'Try adjusting your search or filter selections.',
  renderActions,
}: {
  rows: T[];
  columns: TableColumn<T>[];
  rowKey: (row: T, idx: number) => string;
  pageSize?: number;
  emptyTitle?: string;
  emptyDescription?: string;
  renderActions?: (row: T) => React.ReactNode;
}) {
  const [sortKey, setSortKey] = useState<string>('');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);

  const sortedRows = useMemo(() => {
    const col = columns.find((c) => c.key === sortKey);
    if (!col || !col.sortValue) return rows;
    return [...rows].sort((a, b) => {
      const av = col.sortValue!(a);
      const bv = col.sortValue!(b);
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortDir === 'asc' ? av - bv : bv - av;
      }
      return sortDir === 'asc'
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });
  }, [rows, columns, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = sortedRows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
    setPage(1);
  };

  return (
    <div className="campus-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[var(--border-card)] bg-[#0A1022]/60 text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            <tr>
              {columns.map((col) => (
                <th key={col.key} className={`px-4 py-3 font-semibold whitespace-nowrap ${col.className || ''}`}>
                  {col.sortValue ? (
                    <button
                      onClick={() => toggleSort(col.key)}
                      className="inline-flex items-center gap-1 hover:text-[var(--text-primary)]"
                    >
                      {col.label}
                      {sortKey === col.key ? (
                        sortDir === 'asc' ? (
                          <ArrowUp className="h-3 w-3 text-[#C084FC]" />
                        ) : (
                          <ArrowDown className="h-3 w-3 text-[#C084FC]" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 opacity-40" />
                      )}
                    </button>
                  ) : (
                    col.label
                  )}
                </th>
              ))}
              {renderActions && <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-card)]/60">
            {pagedRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length + (renderActions ? 1 : 0)} className="px-6 py-10 text-center">
                  <div className="mx-auto flex max-w-xs flex-col items-center gap-2 text-[var(--text-muted)]">
                    <Inbox className="h-7 w-7 opacity-60" />
                    <div className="text-sm font-semibold text-[var(--text-primary)]">{emptyTitle}</div>
                    <p className="text-xs">{emptyDescription}</p>
                  </div>
                </td>
              </tr>
            ) : (
              pagedRows.map((row, idx) => (
                <tr key={rowKey(row, idx)} className="hover:bg-[#7C3AED]/[0.06] transition-colors">
                  {columns.map((col) => (
                    <td key={col.key} className={`px-4 py-3 ${col.className || ''}`}>
                      {col.render(row)}
                    </td>
                  ))}
                  {renderActions && (
                    <td className="px-4 py-3 text-right whitespace-nowrap">{renderActions(row)}</td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-card)] px-4 py-2.5 text-[11px] text-[var(--text-muted)]">
        <span>
          Showing {sortedRows.length === 0 ? 0 : (safePage - 1) * pageSize + 1}–
          {Math.min(safePage * pageSize, sortedRows.length)} of {sortedRows.length} records
        </span>
        <div className="flex items-center gap-1.5">
          <button
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-lg border border-[var(--border-card)] p-1 hover:bg-white/10 disabled:opacity-35"
            aria-label="Previous page"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <span className="px-2 font-mono-num">
            {safePage} / {totalPages}
          </span>
          <button
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="rounded-lg border border-[var(--border-card)] p-1 hover:bg-white/10 disabled:opacity-35"
            aria-label="Next page"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function DetailDrawer({
  open,
  title,
  subtitle,
  onClose,
  children,
  auditHistory,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  auditHistory?: AuditTrailEntry[];
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-lg flex-col border-l border-[var(--border-card)] bg-[#0C1225] shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-card)] px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-white">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-[var(--text-muted)]">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-white/10 p-1.5 text-[var(--text-muted)] hover:bg-white/10 hover:text-white"
            aria-label="Close drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {children}
          {auditHistory && auditHistory.length > 0 && (
            <div className="rounded-xl border border-white/10 bg-[#080D1C] p-4 space-y-2.5">
              <div className="text-xs font-bold text-purple-300">Audit Trail History</div>
              {auditHistory.map((h) => (
                <div key={h.id} className="border-l-2 border-purple-500/40 pl-3 text-[11px] space-y-0.5">
                  <div className="font-semibold text-white">
                    {h.action} <span className="text-slate-400">· {h.actor}</span>
                  </div>
                  {h.reason && <div className="text-slate-300">Reason: {h.reason}</div>}
                  {(h.previousValue || h.updatedValue) && (
                    <div className="text-slate-400 font-mono text-[10px]">
                      {h.previousValue} → {h.updatedValue}
                    </div>
                  )}
                  <div className="text-[10px] text-slate-500">
                    {new Date(h.timestamp).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function ConfirmActionModal({
  open,
  title,
  description,
  previousValue,
  updatedValue,
  confirmLabel = 'Confirm Action',
  confirmTone = 'primary',
  requireReason = true,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  previousValue?: string;
  updatedValue?: string;
  confirmLabel?: string;
  confirmTone?: 'primary' | 'danger' | 'success';
  requireReason?: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');
  if (!open) return null;

  const btnClass =
    confirmTone === 'danger'
      ? 'bg-rose-600 hover:bg-rose-500 text-white'
      : confirmTone === 'success'
        ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
        : 'campus-btn-primary';

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (requireReason && reason.trim().length < 5) {
      setErr('Please enter a clear justification reason (minimum 5 characters).');
      return;
    }
    const clean = reason.trim();
    setReason('');
    setErr('');
    onConfirm(clean || 'Authorized institutional action');
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <form
        onSubmit={submit}
        className="w-full max-w-md space-y-4 rounded-2xl border border-purple-500/35 bg-[#0E1326] p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-base font-bold text-white">{title}</h3>
          <button type="button" onClick={onCancel} className="text-slate-400 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="text-xs leading-relaxed text-slate-300">{description}</p>

        {(previousValue || updatedValue) && (
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-[#080D1C] p-3 text-[11px]">
            <div>
              <div className="text-[10px] uppercase text-slate-500">Previous Value</div>
              <div className="mt-0.5 font-mono text-slate-300">{previousValue || '—'}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-slate-500">Updated Value</div>
              <div className="mt-0.5 font-mono text-emerald-300">{updatedValue || '—'}</div>
            </div>
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-300">
            Justification / Audit Reason {requireReason && <span className="text-rose-400">*</span>}
          </label>
          <textarea
            rows={3}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              setErr('');
            }}
            placeholder="Record why this action is being performed for the immutable audit trail..."
            className="campus-input w-full p-2.5 text-xs"
          />
          {err && <p className="mt-1 text-[11px] text-rose-300">{err}</p>}
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="campus-btn-secondary rounded-xl px-4 py-2 text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${btnClass}`}
          >
            {confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
