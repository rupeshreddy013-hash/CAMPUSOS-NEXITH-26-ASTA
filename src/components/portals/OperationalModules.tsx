import React, { useEffect, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  BookOpen,
  Briefcase,
  Building2,
  Bus,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  Home,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import {
  AuthMode,
  CollegeSummary,
  FacultyRecord,
  PortalRole,
  StudentRecord,
} from '../../types/campus';
import {
  calculateExamGrade,
  calculateLibraryFine,
  calculateSgpa,
  CertificateRequestRecord,
  CollegeErpBundle,
  computePlacementStats,
  createEmptyErpBundle,
  deleteErpRecord,
  ExamMarkRecord,
  ExamScheduleRecord,
  ExpenseRecord,
  exportRowsToCsv,
  FinanceReceiptRecord,
  HostelComplaintRecord,
  HostelRoomRecord,
  InventoryItemRecord,
  LeaveRequestRecord,
  LibraryBookRecord,
  LibraryLoanRecord,
  loadCollegeErpBundle,
  patchErpRecord,
  PlacementApplicationRecord,
  PlacementCompanyRecord,
  PlacementDriveRecord,
  RevaluationRecord,
  TransportAssignmentRecord,
  TransportRouteRecord,
  TransportVehicleRecord,
  upsertErpRecord,
} from '../../lib/erpModulesStore';

export type OperationalModuleKey =
  | 'library'
  | 'transport'
  | 'hostel'
  | 'exams'
  | 'placements'
  | 'finance'
  | 'leaves'
  | 'certificates'
  | 'inventory';

export function resolveOperationalModule(screen: string): OperationalModuleKey | null {
  const s = screen.toLowerCase();
  if (/book|catalog|issue|return|fine|library|digital resource/.test(s)) return 'library';
  if (/route|vehicle|fleet|driver|bus|transport|student allocation/.test(s)) return 'transport';
  if (/room|resident|mess|hostel|complaint|gate|outpass/.test(s)) return 'hostel';
  if (/exam|result|revaluation|hall ticket|marks entry/.test(s)) return 'exams';
  if (/compan|drive|eligible|placement|application|offer|resume/.test(s) && !/admission/.test(s)) return 'placements';
  if (/fee structure|collection|receipt|expense|payroll|financial report|reconcil|scholarship/.test(s)) return 'finance';
  if (/leave/.test(s)) return 'leaves';
  if (/certificate/.test(s)) return 'certificates';
  if (/inventory|administrative task|request/.test(s)) return 'inventory';
  return null;
}

interface OperationalModulesProps {
  moduleKey: OperationalModuleKey;
  activeRole: PortalRole;
  authMode: AuthMode;
  college: CollegeSummary;
  students: StudentRecord[];
  faculty: FacultyRecord[];
  userName: string;
}

const MANAGER_ROLES: Record<OperationalModuleKey, PortalRole[]> = {
  library: ['admin', 'principal', 'vice_principal', 'librarian'],
  transport: ['admin', 'principal', 'vice_principal', 'transport_manager'],
  hostel: ['admin', 'principal', 'vice_principal', 'hostel_warden'],
  exams: ['admin', 'principal', 'vice_principal', 'exam_controller', 'hod', 'faculty'],
  placements: ['admin', 'principal', 'vice_principal', 'placement_officer', 'hod'],
  finance: ['admin', 'principal', 'vice_principal', 'accountant', 'management'],
  leaves: ['admin', 'principal', 'vice_principal', 'hr_manager', 'hod'],
  certificates: ['admin', 'principal', 'vice_principal', 'staff', 'admission_officer'],
  inventory: ['admin', 'principal', 'vice_principal', 'staff'],
};

const MODULE_SUBCOLLECTIONS: Record<OperationalModuleKey, (keyof CollegeErpBundle)[]> = {
  library: ['libraryBooks', 'libraryLoans'],
  transport: ['transportVehicles', 'transportRoutes', 'transportAssignments'],
  hostel: ['hostelRooms', 'hostelComplaints'],
  exams: ['examSchedules', 'examMarks', 'revaluations'],
  placements: ['placementCompanies', 'placementDrives', 'placementApplications'],
  finance: ['financeReceipts', 'expenses'],
  leaves: ['leaveRequests'],
  certificates: ['certificateRequests'],
  inventory: ['inventory'],
};

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function futureIso(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

export function OperationalModules({
  moduleKey,
  activeRole,
  authMode,
  college,
  students,
  faculty,
  userName,
}: OperationalModulesProps) {
  const [bundle, setBundle] = useState<CollegeErpBundle>(() => createEmptyErpBundle());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [source, setSource] = useState<'firestore' | 'demo_sandbox'>('demo_sandbox');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const canManage = MANAGER_ROLES[moduleKey].includes(activeRole);
  const isDemo = Boolean(college.isDemo);

  const flashSuccess = (msg: string) => {
    setErrorMsg('');
    setSuccessMsg(msg);
    window.setTimeout(() => setSuccessMsg((m) => (m === msg ? '' : m)), 4000);
  };

  const refresh = async () => {
    setLoading(true);
    setErrorMsg('');
    const res = await loadCollegeErpBundle(
      college.collegeId,
      authMode,
      isDemo,
      MODULE_SUBCOLLECTIONS[moduleKey]
    );
    setBundle((prev) => ({ ...prev, ...res.bundle }));
    setSource(res.source);
    if (res.error) setErrorMsg(res.error);
    setLoading(false);
  };

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [college.collegeId, moduleKey, authMode, isDemo]);

  const upsert = async <T extends { id: string }>(
    col: keyof CollegeErpBundle,
    rec: T,
    msg: string
  ) => {
    setSaving(true);
    setErrorMsg('');
    try {
      await upsertErpRecord(college.collegeId, col, rec, authMode, isDemo);
      setBundle((prev) => {
        const current = (prev[col] as unknown as T[]) || [];
        return { ...prev, [col]: [rec, ...current.filter((x) => x.id !== rec.id)] };
      });
      flashSuccess(msg);
      return true;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : `Unable to save to ${col}.`);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const patch = async (
    col: keyof CollegeErpBundle,
    id: string,
    changes: Record<string, unknown>,
    msg: string
  ) => {
    setSaving(true);
    setErrorMsg('');
    try {
      await patchErpRecord(college.collegeId, col, id, changes, authMode, isDemo);
      setBundle((prev) => ({
        ...prev,
        [col]: ((prev[col] as unknown as Record<string, unknown>[]) || []).map((x) =>
          x.id === id ? { ...x, ...changes, updatedAt: new Date().toISOString() } : x
        ),
      }));
      flashSuccess(msg);
      return true;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : `Unable to update ${col}.`);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const remove = async (col: keyof CollegeErpBundle, id: string, msg: string) => {
    setSaving(true);
    setErrorMsg('');
    try {
      await deleteErpRecord(college.collegeId, col, id, authMode, isDemo);
      setBundle((prev) => ({
        ...prev,
        [col]: ((prev[col] as unknown as { id: string }[]) || []).filter((x) => x.id !== id),
      }));
      flashSuccess(msg);
      return true;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : `Unable to delete from ${col}.`);
      return false;
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] px-4 py-2 text-xs">
        <div className="flex items-center gap-2">
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              source === 'firestore' ? 'bg-emerald-400' : 'bg-purple-400'
            }`}
          />
          <span className="font-semibold text-[var(--text-primary)]">
            {source === 'firestore'
              ? `Live Firestore · colleges/${college.collegeId}`
              : 'Isolated Demo Sandbox · Persistent Local Storage'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          disabled={loading}
          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-card)] px-2.5 py-1 text-[11px] font-semibold hover:bg-white/5 disabled:opacity-50"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {loading ? (
        <div className="campus-card flex items-center justify-center gap-2 p-10 text-sm text-[var(--text-muted)]">
          <Loader2 className="h-4 w-4 animate-spin text-purple-400" />
          Loading module records...
        </div>
      ) : moduleKey === 'library' ? (
        <LibraryModule
          books={bundle.libraryBooks}
          loans={bundle.libraryLoans}
          students={students}
          faculty={faculty}
          canManage={canManage}
          saving={saving}
          onSaveBook={(b) => upsert('libraryBooks', b, `Saved "${b.title}" to library catalog.`)}
          onDeleteBook={(id) => remove('libraryBooks', id, 'Removed book from catalog.')}
          onIssueLoan={async (loan, book) => {
            const ok = await upsert('libraryLoans', loan, `Issued "${book.title}" to ${loan.borrowerName}.`);
            if (ok) {
              await patch('libraryBooks', book.id, { availableCopies: Math.max(0, book.availableCopies - 1) }, `Updated stock for "${book.title}".`);
            }
          }}
          onReturnLoan={async (loan, fine) => {
            const ok = await patch(
              'libraryLoans',
              loan.id,
              { status: 'returned', returnedDate: todayIso(), finePaid: fine },
              fine > 0 ? `Book returned. Overdue fine recorded: ₹${fine}.` : `Book "${loan.bookTitle}" returned on time.`
            );
            if (ok) {
              const bk = bundle.libraryBooks.find((b) => b.id === loan.bookId);
              if (bk) {
                await patch('libraryBooks', bk.id, { availableCopies: Math.min(bk.totalCopies, bk.availableCopies + 1) }, `Restocked "${bk.title}".`);
              }
            }
          }}
          onRenewLoan={(loan) => {
            const nextDue = new Date(Date.parse(loan.dueDate) + 14 * 86_400_000).toISOString().slice(0, 10);
            void patch('libraryLoans', loan.id, { dueDate: nextDue, renewals: loan.renewals + 1, status: 'renewed' }, `Renewed "${loan.bookTitle}" until ${nextDue}.`);
          }}
        />
      ) : moduleKey === 'transport' ? (
        <TransportModule
          vehicles={bundle.transportVehicles}
          routes={bundle.transportRoutes}
          assignments={bundle.transportAssignments}
          students={students}
          canManage={canManage}
          saving={saving}
          onSaveVehicle={(v) => upsert('transportVehicles', v, `Saved vehicle ${v.busNumber}.`)}
          onDeleteVehicle={(id) => remove('transportVehicles', id, 'Vehicle deleted.')}
          onSaveRoute={(r) => upsert('transportRoutes', r, `Saved route ${r.routeCode}.`)}
          onDeleteRoute={(id) => remove('transportRoutes', id, 'Route deleted.')}
          onSaveAssignment={(a) => upsert('transportAssignments', a, `Assigned ${a.studentName} to ${a.routeCode}.`)}
          onPatchAssignment={(id, ch, msg) => patch('transportAssignments', id, ch, msg)}
          onDeleteAssignment={(id) => remove('transportAssignments', id, 'Student transport assignment removed.')}
        />
      ) : moduleKey === 'hostel' ? (
        <HostelModule
          rooms={bundle.hostelRooms}
          complaints={bundle.hostelComplaints}
          students={students}
          canManage={canManage}
          saving={saving}
          userName={userName}
          onSaveRoom={(r) => upsert('hostelRooms', r, `Saved room ${r.roomNo}.`)}
          onDeleteRoom={(id) => remove('hostelRooms', id, 'Room removed.')}
          onSaveComplaint={(c) => upsert('hostelComplaints', c, `Complaint logged for ${c.roomNo}.`)}
          onPatchComplaint={(id, ch, msg) => patch('hostelComplaints', id, ch, msg)}
        />
      ) : moduleKey === 'exams' ? (
        <ExaminationsModule
          college={college}
          schedules={bundle.examSchedules}
          marks={bundle.examMarks}
          revaluations={bundle.revaluations}
          students={students}
          canManage={canManage}
          saving={saving}
          userName={userName}
          onSaveSchedule={(s) => upsert('examSchedules', s, `Scheduled ${s.subject} on ${s.date}.`)}
          onDeleteSchedule={(id) => remove('examSchedules', id, 'Exam schedule deleted.')}
          onSaveMark={(m) => upsert('examMarks', m, `Saved marks for ${m.studentName} (${m.subject}).`)}
          onDeleteMark={(id) => remove('examMarks', id, 'Mark entry deleted.')}
          onSaveReval={(r) => upsert('revaluations', r, `Submitted revaluation for ${r.subject}.`)}
          onPatchReval={(id, ch, msg) => patch('revaluations', id, ch, msg)}
        />
      ) : moduleKey === 'placements' ? (
        <PlacementModule
          companies={bundle.placementCompanies}
          drives={bundle.placementDrives}
          applications={bundle.placementApplications}
          students={students}
          canManage={canManage}
          saving={saving}
          userName={userName}
          onSaveCompany={(c) => upsert('placementCompanies', c, `Registered ${c.name}.`)}
          onDeleteCompany={(id) => remove('placementCompanies', id, 'Company deleted.')}
          onSaveDrive={(d) => upsert('placementDrives', d, `Published drive: ${d.companyName} — ${d.roleTitle}.`)}
          onDeleteDrive={(id) => remove('placementDrives', id, 'Drive removed.')}
          onSaveApp={(a) => upsert('placementApplications', a, `Application submitted for ${a.companyName}.`)}
          onPatchApp={(id, ch, msg) => patch('placementApplications', id, ch, msg)}
        />
      ) : moduleKey === 'finance' ? (
        <FinanceModule
          receipts={bundle.financeReceipts}
          expenses={bundle.expenses}
          students={students}
          canManage={canManage}
          saving={saving}
          onSaveReceipt={(r) => upsert('financeReceipts', r, `Issued receipt ${r.receiptNo}.`)}
          onSaveExpense={(e) => upsert('expenses', e, `Logged expense "${e.title}".`)}
          onPatchExpense={(id, ch, msg) => patch('expenses', id, ch, msg)}
          onDeleteExpense={(id) => remove('expenses', id, 'Expense removed.')}
        />
      ) : moduleKey === 'leaves' ? (
        <LeavesModule
          leaves={bundle.leaveRequests}
          canManage={canManage}
          saving={saving}
          userName={userName}
          activeRole={activeRole}
          onSaveLeave={(l) => upsert('leaveRequests', l, 'Leave request submitted.')}
          onPatchLeave={(id, ch, msg) => patch('leaveRequests', id, ch, msg)}
        />
      ) : moduleKey === 'certificates' ? (
        <CertificatesModule
          certs={bundle.certificateRequests}
          students={students}
          canManage={canManage}
          saving={saving}
          userName={userName}
          onSaveCert={(c) => upsert('certificateRequests', c, `${c.type} certificate request submitted.`)}
          onPatchCert={(id, ch, msg) => patch('certificateRequests', id, ch, msg)}
        />
      ) : (
        <InventoryModule
          items={bundle.inventory}
          canManage={canManage}
          saving={saving}
          onSaveItem={(i) => upsert('inventory', i, `Saved inventory item "${i.name}".`)}
          onDeleteItem={(id) => remove('inventory', id, 'Inventory item deleted.')}
        />
      )}
    </div>
  );
}

// ============================================================================
// 1. LIBRARY MANAGEMENT
// ============================================================================
function LibraryModule({
  books,
  loans,
  students,
  faculty,
  canManage,
  saving,
  onSaveBook,
  onDeleteBook,
  onIssueLoan,
  onReturnLoan,
  onRenewLoan,
}: {
  books: LibraryBookRecord[];
  loans: LibraryLoanRecord[];
  students: StudentRecord[];
  faculty: FacultyRecord[];
  canManage: boolean;
  saving: boolean;
  onSaveBook: (b: LibraryBookRecord) => Promise<boolean>;
  onDeleteBook: (id: string) => Promise<boolean>;
  onIssueLoan: (loan: LibraryLoanRecord, book: LibraryBookRecord) => Promise<void>;
  onReturnLoan: (loan: LibraryLoanRecord, fine: number) => Promise<void>;
  onRenewLoan: (loan: LibraryLoanRecord) => void;
}) {
  const [tab, setTab] = useState<'catalog' | 'loans' | 'overdue'>('catalog');
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [isbn, setIsbn] = useState('');
  const [category, setCategory] = useState('Computer Science');
  const [shelf, setShelf] = useState('A-01');
  const [copies, setCopies] = useState(10);

  const [borrowBookId, setBorrowBookId] = useState('');
  const [borrowerType, setBorrowerType] = useState<'student' | 'faculty'>('student');
  const [borrowerKey, setBorrowerKey] = useState('');
  const [dueDate, setDueDate] = useState(futureIso(14));

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(books.map((b) => b.category)))],
    [books]
  );

  const filteredBooks = useMemo(
    () =>
      books
        .filter((b) => categoryFilter === 'All' || b.category === categoryFilter)
        .filter((b) =>
          `${b.title} ${b.author} ${b.isbn} ${b.shelfLocation}`.toLowerCase().includes(query.toLowerCase())
        )
        .sort((a, b) => a.title.localeCompare(b.title)),
    [books, categoryFilter, query]
  );

  const activeLoans = loans.filter((l) => l.status !== 'returned');
  const overdueLoans = activeLoans.filter((l) => calculateLibraryFine(l.dueDate).overdueDays > 0);
  const totalOverdueFines = overdueLoans.reduce((s, l) => s + calculateLibraryFine(l.dueDate).fineAmount, 0);

  const handleAddBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !author.trim()) return;
    const total = Math.max(1, Number(copies) || 1);
    const ok = await onSaveBook({
      id: `bk_${Date.now()}`,
      isbn: isbn.trim() || `ISBN-${Date.now().toString().slice(-6)}`,
      title: title.trim(),
      author: author.trim(),
      category: category.trim() || 'General',
      shelfLocation: shelf.trim() || 'A-01',
      totalCopies: total,
      availableCopies: total,
      updatedAt: new Date().toISOString(),
    });
    if (ok) {
      setTitle('');
      setAuthor('');
      setIsbn('');
      setCopies(10);
    }
  };

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    const book = books.find((b) => b.id === borrowBookId && b.availableCopies > 0);
    if (!book) return;
    let borrowerId = borrowerKey;
    let borrowerName = borrowerKey;
    if (borrowerType === 'student') {
      const stu = students.find((s) => s.studentId === borrowerKey);
      if (!stu) return;
      borrowerId = stu.rollNo || stu.studentId;
      borrowerName = stu.fullName;
    } else {
      const fac = faculty.find((f) => f.facultyId === borrowerKey);
      if (!fac) return;
      borrowerId = fac.facultyId;
      borrowerName = fac.fullName;
    }
    await onIssueLoan(
      {
        id: `ln_${Date.now()}`,
        bookId: book.id,
        bookTitle: book.title,
        borrowerId,
        borrowerName,
        borrowerRole: borrowerType,
        issuedDate: todayIso(),
        dueDate,
        status: 'issued',
        renewals: 0,
        finePaid: 0,
        updatedAt: new Date().toISOString(),
      },
      book
    );
    setBorrowBookId('');
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <StatBox label="Catalog Titles" value={books.length} sub={`${books.reduce((s, b) => s + b.totalCopies, 0)} total copies`} />
        <StatBox label="Available Copies" value={books.reduce((s, b) => s + b.availableCopies, 0)} sub="Ready to issue" tone="text-emerald-300" />
        <StatBox label="Active Loans" value={activeLoans.length} sub={`${loans.filter((l) => l.status === 'returned').length} returned`} tone="text-sky-300" />
        <StatBox label="Overdue / Fines" value={`${overdueLoans.length} · ₹${totalOverdueFines}`} sub="₹5/day overdue rate" tone={overdueLoans.length > 0 ? 'text-rose-300' : 'text-emerald-300'} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          {(['catalog', 'loans', 'overdue'] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`rounded-xl px-3.5 py-2 text-xs font-semibold capitalize ${tab === t ? 'bg-[#7C3AED] text-white' : 'campus-btn-secondary'}`}>
              {t === 'loans' ? `Issue & History (${loans.length})` : t === 'overdue' ? `Overdue (${overdueLoans.length})` : 'Book Inventory'}
            </button>
          ))}
        </div>
        <button
          onClick={() =>
            exportRowsToCsv(
              tab === 'catalog' ? 'library-inventory.csv' : 'library-loans.csv',
              tab === 'catalog'
                ? ['ISBN', 'Title', 'Author', 'Category', 'Shelf', 'Total', 'Available']
                : ['Book', 'Borrower', 'Role', 'Issued', 'Due', 'Status', 'Fine'],
              tab === 'catalog'
                ? filteredBooks.map((b) => [b.isbn, b.title, b.author, b.category, b.shelfLocation, b.totalCopies, b.availableCopies])
                : loans.map((l) => [l.bookTitle, l.borrowerName, l.borrowerRole, l.issuedDate, l.dueDate, l.status, calculateLibraryFine(l.dueDate, l.returnedDate).fineAmount])
            )
          }
          className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
        >
          <Download className="h-3.5 w-3.5" /> Export CSV
        </button>
      </div>

      {tab === 'catalog' && (
        <div className="space-y-4">
          {canManage && (
            <form onSubmit={(e) => void handleAddBook(e)} className="campus-card grid gap-2.5 p-4 md:grid-cols-6">
              <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Book title *" className="campus-input px-3 py-2 text-xs md:col-span-2" />
              <input required value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="Author *" className="campus-input px-3 py-2 text-xs" />
              <input value={isbn} onChange={(e) => setIsbn(e.target.value)} placeholder="ISBN" className="campus-input px-3 py-2 text-xs" />
              <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Category" className="campus-input px-3 py-2 text-xs" />
              <div className="flex gap-2">
                <input type="number" min={1} value={copies} onChange={(e) => setCopies(Number(e.target.value))} className="campus-input w-20 px-2 py-2 text-xs" title="Copies" />
                <input value={shelf} onChange={(e) => setShelf(e.target.value)} placeholder="Shelf" className="campus-input w-20 px-2 py-2 text-xs" />
                <button disabled={saving} type="submit" className="campus-btn-primary inline-flex flex-1 items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-bold">
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </div>
            </form>
          )}
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search title, author, ISBN, shelf..." className="campus-input w-full pl-9 pr-3 py-2 text-xs" />
            </div>
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="campus-input px-3 py-2 text-xs">
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="campus-card overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-card)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3">Title &amp; Author</th>
                  <th className="px-4 py-3">ISBN</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Shelf</th>
                  <th className="px-4 py-3">Stock</th>
                  {canManage && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-card)]">
                {filteredBooks.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-[var(--text-muted)]">No matching books found.</td></tr>
                ) : filteredBooks.map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-3"><div className="font-semibold text-[var(--text-primary)]">{b.title}</div><div className="text-[11px] text-[var(--text-muted)]">{b.author}</div></td>
                    <td className="px-4 py-3 font-mono-num">{b.isbn}</td>
                    <td className="px-4 py-3">{b.category}</td>
                    <td className="px-4 py-3 font-mono-num">{b.shelfLocation}</td>
                    <td className="px-4 py-3 font-mono-num"><span className={b.availableCopies === 0 ? 'text-rose-300 font-bold' : 'text-emerald-300 font-bold'}>{b.availableCopies}</span> / {b.totalCopies}</td>
                    {canManage && (
                      <td className="px-4 py-3 text-right">
                        <button onClick={() => void onDeleteBook(b.id)} className="rounded-lg bg-rose-500/15 p-1.5 text-rose-300 hover:bg-rose-500/25" title="Delete book">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(tab === 'loans' || tab === 'overdue') && (
        <div className="space-y-4">
          {canManage && tab === 'loans' && (
            <form onSubmit={(e) => void handleIssue(e)} className="campus-card grid gap-2.5 p-4 md:grid-cols-5">
              <select required value={borrowBookId} onChange={(e) => setBorrowBookId(e.target.value)} className="campus-input px-3 py-2 text-xs">
                <option value="">Select available book *</option>
                {books.filter((b) => b.availableCopies > 0).map((b) => (
                  <option key={b.id} value={b.id}>{b.title} ({b.availableCopies} left)</option>
                ))}
              </select>
              <select value={borrowerType} onChange={(e) => { setBorrowerType(e.target.value as 'student' | 'faculty'); setBorrowerKey(''); }} className="campus-input px-3 py-2 text-xs">
                <option value="student">Student</option>
                <option value="faculty">Faculty</option>
              </select>
              <select required value={borrowerKey} onChange={(e) => setBorrowerKey(e.target.value)} className="campus-input px-3 py-2 text-xs">
                <option value="">Select {borrowerType} *</option>
                {borrowerType === 'student'
                  ? students.map((s) => <option key={s.studentId} value={s.studentId}>{s.fullName} ({s.rollNo})</option>)
                  : faculty.map((f) => <option key={f.facultyId} value={f.facultyId}>{f.fullName} ({f.department})</option>)}
              </select>
              <input type="date" required value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="campus-input px-3 py-2 text-xs" />
              <button disabled={saving} type="submit" className="campus-btn-primary rounded-xl px-4 py-2 text-xs font-bold">Issue Book</button>
            </form>
          )}
          <div className="campus-card overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-card)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3">Book</th>
                  <th className="px-4 py-3">Borrower</th>
                  <th className="px-4 py-3">Issued → Due</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Fine</th>
                  {canManage && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-card)]">
                {(tab === 'overdue' ? overdueLoans : loans).length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-[var(--text-muted)]">No {tab === 'overdue' ? 'overdue' : 'loan'} records yet.</td></tr>
                ) : (tab === 'overdue' ? overdueLoans : loans).map((l) => {
                  const fineInfo = calculateLibraryFine(l.dueDate, l.returnedDate);
                  return (
                    <tr key={l.id}>
                      <td className="px-4 py-3 font-semibold">{l.bookTitle}</td>
                      <td className="px-4 py-3">{l.borrowerName} <span className="uppercase text-[10px] text-[var(--text-muted)]">({l.borrowerRole})</span></td>
                      <td className="px-4 py-3 font-mono-num">{l.issuedDate} → {l.dueDate}</td>
                      <td className="px-4 py-3 uppercase font-semibold">{l.status}{l.renewals > 0 ? ` (${l.renewals}x)` : ''}</td>
                      <td className={`px-4 py-3 font-mono-num font-bold ${fineInfo.fineAmount > 0 ? 'text-rose-300' : 'text-emerald-300'}`}>
                        {fineInfo.fineAmount > 0 ? `₹${fineInfo.fineAmount} (${fineInfo.overdueDays}d)` : '₹0'}
                      </td>
                      {canManage && (
                        <td className="px-4 py-3 text-right">
                          {l.status !== 'returned' ? (
                            <div className="flex justify-end gap-1.5">
                              <button onClick={() => onRenewLoan(l)} className="campus-btn-secondary rounded-lg px-2.5 py-1 text-[11px] font-semibold">Renew +14d</button>
                              <button onClick={() => void onReturnLoan(l, fineInfo.fineAmount)} className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">Return</button>
                            </div>
                          ) : (
                            <span className="text-[var(--text-muted)]">Returned {l.returnedDate}</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 2. TRANSPORT MANAGEMENT
// ============================================================================
function TransportModule({
  vehicles,
  routes,
  assignments,
  students,
  canManage,
  saving,
  onSaveVehicle,
  onDeleteVehicle,
  onSaveRoute,
  onDeleteRoute,
  onSaveAssignment,
  onPatchAssignment,
  onDeleteAssignment,
}: {
  vehicles: TransportVehicleRecord[];
  routes: TransportRouteRecord[];
  assignments: TransportAssignmentRecord[];
  students: StudentRecord[];
  canManage: boolean;
  saving: boolean;
  onSaveVehicle: (v: TransportVehicleRecord) => Promise<boolean>;
  onDeleteVehicle: (id: string) => Promise<boolean>;
  onSaveRoute: (r: TransportRouteRecord) => Promise<boolean>;
  onDeleteRoute: (id: string) => Promise<boolean>;
  onSaveAssignment: (a: TransportAssignmentRecord) => Promise<boolean>;
  onPatchAssignment: (id: string, ch: Record<string, unknown>, msg: string) => Promise<boolean>;
  onDeleteAssignment: (id: string) => Promise<boolean>;
}) {
  const [tab, setTab] = useState<'routes' | 'vehicles' | 'assignments'>('routes');
  const [busNumber, setBusNumber] = useState('');
  const [regNo, setRegNo] = useState('');
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [capacity, setCapacity] = useState(50);

  const [routeCode, setRouteCode] = useState('');
  const [routeName, setRouteName] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [stopsRaw, setStopsRaw] = useState('');
  const [depTime, setDepTime] = useState('07:45 AM');
  const [fee, setFee] = useState(1800);

  const [assignRouteId, setAssignRouteId] = useState('');
  const [assignStudentId, setAssignStudentId] = useState('');
  const [assignStop, setAssignStop] = useState('');

  const activeVehicles = vehicles.filter((v) => v.status === 'active').length;
  const paidCount = assignments.filter((a) => a.feeStatus === 'paid').length;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <StatBox label="Fleet Vehicles" value={vehicles.length} sub={`${activeVehicles} active`} />
        <StatBox label="Active Routes" value={routes.filter((r) => r.status === 'active').length} sub={`${routes.reduce((s, r) => s + r.stops.length, 0)} stops`} tone="text-sky-300" />
        <StatBox label="Assigned Students" value={assignments.length} sub={`${vehicles.reduce((s, v) => s + v.capacity, 0)} total seats`} tone="text-purple-200" />
        <StatBox label="Fee Clearance" value={assignments.length > 0 ? `${Math.round((paidCount / assignments.length) * 100)}%` : '—'} sub={`${assignments.length - paidCount} pending`} tone="text-emerald-300" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          {(['routes', 'vehicles', 'assignments'] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`rounded-xl px-3.5 py-2 text-xs font-semibold capitalize ${tab === t ? 'bg-[#7C3AED] text-white' : 'campus-btn-secondary'}`}>
              {t === 'assignments' ? 'Students & Fees' : t}
            </button>
          ))}
        </div>
        <button
          onClick={() => exportRowsToCsv('transport-assignments.csv', ['Route', 'Roll No', 'Student', 'Stop', 'Fee Status', 'Attendance'], assignments.map((a) => [a.routeCode, a.rollNo, a.studentName, a.stopName, a.feeStatus, a.lastAttendanceStatus]))}
          className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
        >
          <Download className="h-3.5 w-3.5" /> Export CSV
        </button>
      </div>

      {tab === 'vehicles' && (
        <div className="space-y-4">
          {canManage && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!busNumber.trim() || !driverName.trim()) return;
                const ok = await onSaveVehicle({
                  id: `veh_${Date.now()}`,
                  busNumber: busNumber.trim().toUpperCase(),
                  registrationNo: regNo.trim() || 'PENDING',
                  driverName: driverName.trim(),
                  driverPhone: driverPhone.trim(),
                  capacity: Math.max(10, Number(capacity) || 40),
                  status: 'active',
                  updatedAt: new Date().toISOString(),
                });
                if (ok) { setBusNumber(''); setRegNo(''); setDriverName(''); setDriverPhone(''); }
              }}
              className="campus-card grid gap-2.5 p-4 md:grid-cols-6"
            >
              <input required value={busNumber} onChange={(e) => setBusNumber(e.target.value)} placeholder="Bus # *" className="campus-input px-3 py-2 text-xs" />
              <input value={regNo} onChange={(e) => setRegNo(e.target.value)} placeholder="Reg. No." className="campus-input px-3 py-2 text-xs" />
              <input required value={driverName} onChange={(e) => setDriverName(e.target.value)} placeholder="Driver name *" className="campus-input px-3 py-2 text-xs" />
              <input value={driverPhone} onChange={(e) => setDriverPhone(e.target.value)} placeholder="Phone" className="campus-input px-3 py-2 text-xs" />
              <input type="number" min={10} value={capacity} onChange={(e) => setCapacity(Number(e.target.value))} placeholder="Seats" className="campus-input px-3 py-2 text-xs" />
              <button disabled={saving} type="submit" className="campus-btn-primary rounded-xl px-3 py-2 text-xs font-bold">+ Add Vehicle</button>
            </form>
          )}
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {vehicles.map((v) => (
              <div key={v.id} className="campus-card p-4 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-[var(--text-primary)]">{v.busNumber}</span>
                  <span className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${v.status === 'active' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>{v.status}</span>
                </div>
                <div className="text-[var(--text-secondary)]">Reg: <span className="font-mono-num">{v.registrationNo}</span> · {v.capacity} seats</div>
                <div className="text-[var(--text-muted)]">Driver: {v.driverName} {v.driverPhone ? `(${v.driverPhone})` : ''}</div>
                {canManage && (
                  <button onClick={() => void onDeleteVehicle(v.id)} className="text-[11px] font-semibold text-rose-300 hover:underline">Remove vehicle</button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'routes' && (
        <div className="space-y-4">
          {canManage && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!routeCode.trim() || !routeName.trim()) return;
                const ok = await onSaveRoute({
                  id: `rt_${Date.now()}`,
                  routeCode: routeCode.trim().toUpperCase(),
                  routeName: routeName.trim(),
                  vehicleId,
                  stops: stopsRaw.split(',').map((s) => s.trim()).filter(Boolean),
                  departureTime: depTime.trim() || '07:45 AM',
                  monthlyFee: Math.max(0, Number(fee) || 0),
                  status: 'active',
                  updatedAt: new Date().toISOString(),
                });
                if (ok) { setRouteCode(''); setRouteName(''); setStopsRaw(''); }
              }}
              className="campus-card grid gap-2.5 p-4 md:grid-cols-6"
            >
              <input required value={routeCode} onChange={(e) => setRouteCode(e.target.value)} placeholder="Code (R-03) *" className="campus-input px-3 py-2 text-xs" />
              <input required value={routeName} onChange={(e) => setRouteName(e.target.value)} placeholder="Route name *" className="campus-input px-3 py-2 text-xs md:col-span-2" />
              <select value={vehicleId} onChange={(e) => setVehicleId(e.target.value)} className="campus-input px-3 py-2 text-xs">
                <option value="">Assign Bus</option>
                {vehicles.map((v) => <option key={v.id} value={v.id}>{v.busNumber} ({v.driverName})</option>)}
              </select>
              <input value={depTime} onChange={(e) => setDepTime(e.target.value)} placeholder="Departure" className="campus-input px-3 py-2 text-xs" />
              <input type="number" min={0} value={fee} onChange={(e) => setFee(Number(e.target.value))} placeholder="Fee ₹" className="campus-input px-3 py-2 text-xs" />
              <input value={stopsRaw} onChange={(e) => setStopsRaw(e.target.value)} placeholder="Stops separated by commas" className="campus-input px-3 py-2 text-xs md:col-span-5" />
              <button disabled={saving} type="submit" className="campus-btn-primary rounded-xl px-3 py-2 text-xs font-bold">+ Save Route</button>
            </form>
          )}
          <div className="grid gap-3 md:grid-cols-2">
            {routes.map((r) => {
              const bus = vehicles.find((v) => v.id === r.vehicleId);
              const riders = assignments.filter((a) => a.routeId === r.id).length;
              return (
                <div key={r.id} className="campus-card p-4 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm">{r.routeCode} — {r.routeName}</span>
                    <span className="font-mono-num font-bold text-emerald-300">₹{r.monthlyFee}/mo</span>
                  </div>
                  <div className="text-[var(--text-muted)]">Departs {r.departureTime} · {bus ? `${bus.busNumber} (${bus.driverName})` : 'No bus assigned'} · {riders} riders</div>
                  <div className="flex flex-wrap gap-1.5">
                    {r.stops.map((st, idx) => <span key={`${st}-${idx}`} className="rounded bg-white/5 px-2 py-0.5 text-[11px]">{st}</span>)}
                  </div>
                  {canManage && <button onClick={() => void onDeleteRoute(r.id)} className="text-[11px] font-semibold text-rose-300 hover:underline">Delete route</button>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'assignments' && (
        <div className="space-y-4">
          {canManage && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const rt = routes.find((r) => r.id === assignRouteId);
                const stu = students.find((s) => s.studentId === assignStudentId);
                if (!rt || !stu) return;
                const ok = await onSaveAssignment({
                  id: `ta_${Date.now()}`,
                  routeId: rt.id,
                  routeCode: rt.routeCode,
                  studentId: stu.studentId,
                  studentName: stu.fullName,
                  rollNo: stu.rollNo,
                  stopName: assignStop.trim() || rt.stops[0] || 'Main Stop',
                  feeStatus: 'pending',
                  lastAttendanceStatus: 'present',
                  updatedAt: new Date().toISOString(),
                });
                if (ok) { setAssignStudentId(''); setAssignStop(''); }
              }}
              className="campus-card grid gap-2.5 p-4 md:grid-cols-4"
            >
              <select required value={assignRouteId} onChange={(e) => setAssignRouteId(e.target.value)} className="campus-input px-3 py-2 text-xs">
                <option value="">Select Route *</option>
                {routes.map((r) => <option key={r.id} value={r.id}>{r.routeCode} — {r.routeName}</option>)}
              </select>
              <select required value={assignStudentId} onChange={(e) => setAssignStudentId(e.target.value)} className="campus-input px-3 py-2 text-xs">
                <option value="">Select Student *</option>
                {students.map((s) => <option key={s.studentId} value={s.studentId}>{s.fullName} ({s.rollNo})</option>)}
              </select>
              <input value={assignStop} onChange={(e) => setAssignStop(e.target.value)} placeholder="Boarding stop" className="campus-input px-3 py-2 text-xs" />
              <button disabled={saving} type="submit" className="campus-btn-primary rounded-xl px-3 py-2 text-xs font-bold">Assign Student</button>
            </form>
          )}
          <div className="campus-card overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-card)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Route &amp; Stop</th>
                  <th className="px-4 py-3">Fee</th>
                  <th className="px-4 py-3">Boarding</th>
                  {canManage && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-card)]">
                {assignments.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3"><div className="font-semibold">{a.studentName}</div><div className="font-mono-num text-[10px] text-[var(--text-muted)]">{a.rollNo}</div></td>
                    <td className="px-4 py-3">{a.routeCode} · {a.stopName}</td>
                    <td className="px-4 py-3 uppercase font-semibold">{a.feeStatus}</td>
                    <td className="px-4 py-3 uppercase">{a.lastAttendanceStatus}</td>
                    {canManage && (
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-1.5">
                          <button onClick={() => void onPatchAssignment(a.id, { feeStatus: a.feeStatus === 'paid' ? 'pending' : 'paid' }, 'Updated transport fee status.')} className="campus-btn-secondary rounded-lg px-2 py-1 text-[11px]">Toggle Fee</button>
                          <button onClick={() => void onPatchAssignment(a.id, { lastAttendanceStatus: a.lastAttendanceStatus === 'present' ? 'absent' : 'present' }, 'Updated boarding attendance.')} className="campus-btn-secondary rounded-lg px-2 py-1 text-[11px]">Mark {a.lastAttendanceStatus === 'present' ? 'Absent' : 'Present'}</button>
                          <button onClick={() => void onDeleteAssignment(a.id)} className="rounded-lg bg-rose-500/15 p-1 text-rose-300"><Trash2 className="h-3.5 w-3.5" /></button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 3. HOSTEL MANAGEMENT
// ============================================================================
function HostelModule({
  rooms,
  complaints,
  students,
  canManage,
  saving,
  userName,
  onSaveRoom,
  onDeleteRoom,
  onSaveComplaint,
  onPatchComplaint,
}: {
  rooms: HostelRoomRecord[];
  complaints: HostelComplaintRecord[];
  students: StudentRecord[];
  canManage: boolean;
  saving: boolean;
  userName: string;
  onSaveRoom: (r: HostelRoomRecord) => Promise<boolean>;
  onDeleteRoom: (id: string) => Promise<boolean>;
  onSaveComplaint: (c: HostelComplaintRecord) => Promise<boolean>;
  onPatchComplaint: (id: string, ch: Record<string, unknown>, msg: string) => Promise<boolean>;
}) {
  const [tab, setTab] = useState<'rooms' | 'complaints'>('rooms');
  const [block, setBlock] = useState('Boys Block A');
  const [roomNo, setRoomNo] = useState('');
  const [roomType, setRoomType] = useState<HostelRoomRecord['roomType']>('3-Sharing');
  const [capacity, setCapacity] = useState(3);
  const [monthlyFee, setMonthlyFee] = useState(6500);
  const [assignStudentByRoom, setAssignStudentByRoom] = useState<Record<string, string>>({});

  const [cRoom, setCRoom] = useState('');
  const [cCat, setCCat] = useState<HostelComplaintRecord['category']>('Electrical');
  const [cPriority, setCPriority] = useState<HostelComplaintRecord['priority']>('medium');
  const [cDesc, setCDesc] = useState('');

  const totalBeds = rooms.reduce((s, r) => s + r.capacity, 0);
  const occupiedBeds = rooms.reduce((s, r) => s + r.occupants.length, 0);
  const openComplaints = complaints.filter((c) => c.status !== 'resolved').length;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <StatBox label="Hostel Rooms" value={rooms.length} sub={`${totalBeds} total beds`} />
        <StatBox label="Occupancy" value={totalBeds > 0 ? `${Math.round((occupiedBeds / totalBeds) * 100)}%` : '0%'} sub={`${occupiedBeds}/${totalBeds} occupied`} tone="text-sky-300" />
        <StatBox label="Vacant Beds" value={Math.max(0, totalBeds - occupiedBeds)} sub="Ready to allocate" tone="text-emerald-300" />
        <StatBox label="Open Complaints" value={openComplaints} sub={`${complaints.length} total logged`} tone={openComplaints > 0 ? 'text-amber-300' : 'text-emerald-300'} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          <button onClick={() => setTab('rooms')} className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${tab === 'rooms' ? 'bg-[#7C3AED] text-white' : 'campus-btn-secondary'}`}>Rooms &amp; Allocation</button>
          <button onClick={() => setTab('complaints')} className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${tab === 'complaints' ? 'bg-[#7C3AED] text-white' : 'campus-btn-secondary'}`}>Complaints &amp; Maintenance ({openComplaints})</button>
        </div>
        <button
          onClick={() => exportRowsToCsv('hostel-rooms.csv', ['Block', 'Room', 'Type', 'Occupied', 'Capacity', 'Monthly Fee', 'Status'], rooms.map((r) => [r.block, r.roomNo, r.roomType, r.occupants.length, r.capacity, r.monthlyFee, r.status]))}
          className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
        >
          <Download className="h-3.5 w-3.5" /> Export CSV
        </button>
      </div>

      {tab === 'rooms' && (
        <div className="space-y-4">
          {canManage && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!roomNo.trim()) return;
                const cap = Math.max(1, Number(capacity) || 1);
                const ok = await onSaveRoom({
                  id: `rm_${Date.now()}`,
                  block: block.trim() || 'Main Block',
                  roomNo: roomNo.trim().toUpperCase(),
                  roomType,
                  capacity: cap,
                  occupied: 0,
                  monthlyFee: Math.max(0, Number(monthlyFee) || 0),
                  occupants: [],
                  status: 'available',
                  updatedAt: new Date().toISOString(),
                });
                if (ok) setRoomNo('');
              }}
              className="campus-card grid gap-2.5 p-4 md:grid-cols-6"
            >
              <input value={block} onChange={(e) => setBlock(e.target.value)} placeholder="Block" className="campus-input px-3 py-2 text-xs" />
              <input required value={roomNo} onChange={(e) => setRoomNo(e.target.value)} placeholder="Room No *" className="campus-input px-3 py-2 text-xs" />
              <select value={roomType} onChange={(e) => setRoomType(e.target.value as HostelRoomRecord['roomType'])} className="campus-input px-3 py-2 text-xs">
                <option value="Single">Single</option>
                <option value="2-Sharing">2-Sharing</option>
                <option value="3-Sharing">3-Sharing</option>
                <option value="4-Sharing">4-Sharing</option>
              </select>
              <input type="number" min={1} max={8} value={capacity} onChange={(e) => setCapacity(Number(e.target.value))} placeholder="Beds" className="campus-input px-3 py-2 text-xs" />
              <input type="number" min={0} value={monthlyFee} onChange={(e) => setMonthlyFee(Number(e.target.value))} placeholder="Fee ₹/mo" className="campus-input px-3 py-2 text-xs" />
              <button disabled={saving} type="submit" className="campus-btn-primary rounded-xl px-3 py-2 text-xs font-bold">+ Add Room</button>
            </form>
          )}
          <div className="grid gap-3 md:grid-cols-2">
            {rooms.map((rm) => (
              <div key={rm.id} className="campus-card p-4 text-xs space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-bold text-sm">{rm.block} · Room {rm.roomNo}</div>
                    <div className="text-[var(--text-muted)]">{rm.roomType} · ₹{rm.monthlyFee}/mo</div>
                  </div>
                  <span className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${rm.occupants.length >= rm.capacity ? 'bg-amber-500/20 text-amber-300' : 'bg-emerald-500/20 text-emerald-300'}`}>
                    {rm.occupants.length}/{rm.capacity} beds
                  </span>
                </div>
                <div className="space-y-1.5">
                  {rm.occupants.map((occ) => (
                    <div key={occ.studentId} className="flex items-center justify-between rounded-lg bg-[var(--bg-surface-elevated)] px-3 py-1.5">
                      <span><strong>{occ.name}</strong> <span className="font-mono-num text-[var(--text-muted)]">({occ.rollNo})</span></span>
                      <div className="flex items-center gap-2">
                        <span className={`uppercase text-[10px] font-bold ${occ.feeStatus === 'paid' ? 'text-emerald-300' : 'text-amber-300'}`}>{occ.feeStatus}</span>
                        {canManage && (
                          <>
                            <button
                              onClick={() => {
                                const nextOcc = rm.occupants.map((o) => o.studentId === occ.studentId ? { ...o, feeStatus: (o.feeStatus === 'paid' ? 'pending' : 'paid') as 'paid' | 'pending' } : o);
                                void onSaveRoom({ ...rm, occupants: nextOcc, occupied: nextOcc.length });
                              }}
                              className="text-[10px] text-sky-300 hover:underline"
                            >Fee</button>
                            <button
                              onClick={() => {
                                const nextOcc = rm.occupants.filter((o) => o.studentId !== occ.studentId);
                                void onSaveRoom({ ...rm, occupants: nextOcc, occupied: nextOcc.length, status: 'available' });
                              }}
                              className="text-[10px] text-rose-300 hover:underline"
                            >Vacate</button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                  {rm.occupants.length === 0 && <div className="text-[var(--text-muted)]">No residents allocated yet.</div>}
                </div>
                {canManage && rm.occupants.length < rm.capacity && (
                  <div className="flex gap-2">
                    <select
                      value={assignStudentByRoom[rm.id] || ''}
                      onChange={(e) => setAssignStudentByRoom((p) => ({ ...p, [rm.id]: e.target.value }))}
                      className="campus-input flex-1 px-2 py-1.5 text-xs"
                    >
                      <option value="">Allocate student...</option>
                      {students.filter((s) => !rm.occupants.some((o) => o.studentId === s.studentId)).map((s) => (
                        <option key={s.studentId} value={s.studentId}>{s.fullName} ({s.rollNo})</option>
                      ))}
                    </select>
                    <button
                      onClick={() => {
                        const stu = students.find((s) => s.studentId === assignStudentByRoom[rm.id]);
                        if (!stu) return;
                        const nextOcc = [...rm.occupants, { studentId: stu.studentId, name: stu.fullName, rollNo: stu.rollNo, feeStatus: 'pending' as const }];
                        void onSaveRoom({ ...rm, occupants: nextOcc, occupied: nextOcc.length, status: nextOcc.length >= rm.capacity ? 'full' : 'available' });
                        setAssignStudentByRoom((p) => ({ ...p, [rm.id]: '' }));
                      }}
                      className="campus-btn-primary rounded-lg px-3 py-1.5 text-xs font-semibold"
                    >Assign</button>
                  </div>
                )}
                {canManage && <button onClick={() => void onDeleteRoom(rm.id)} className="text-[11px] text-rose-300 hover:underline">Delete room</button>}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'complaints' && (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!cRoom.trim() || !cDesc.trim()) return;
              const ok = await onSaveComplaint({
                id: `hc_${Date.now()}`,
                roomNo: cRoom.trim().toUpperCase(),
                residentName: userName,
                category: cCat,
                description: cDesc.trim(),
                priority: cPriority,
                status: 'open',
                createdAt: todayIso(),
                updatedAt: new Date().toISOString(),
              });
              if (ok) { setCRoom(''); setCDesc(''); }
            }}
            className="campus-card grid gap-2.5 p-4 md:grid-cols-5"
          >
            <input required value={cRoom} onChange={(e) => setCRoom(e.target.value)} placeholder="Room No *" className="campus-input px-3 py-2 text-xs" />
            <select value={cCat} onChange={(e) => setCCat(e.target.value as HostelComplaintRecord['category'])} className="campus-input px-3 py-2 text-xs">
              {(['Electrical', 'Plumbing', 'Wi-Fi', 'Housekeeping', 'Mess', 'Security'] as const).map((cat) => <option key={cat}>{cat}</option>)}
            </select>
            <select value={cPriority} onChange={(e) => setCPriority(e.target.value as HostelComplaintRecord['priority'])} className="campus-input px-3 py-2 text-xs">
              <option value="low">Low Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="high">High Priority</option>
            </select>
            <input required value={cDesc} onChange={(e) => setCDesc(e.target.value)} placeholder="Describe issue *" className="campus-input px-3 py-2 text-xs" />
            <button disabled={saving} type="submit" className="campus-btn-primary rounded-xl px-3 py-2 text-xs font-bold">Log Request</button>
          </form>
          <div className="space-y-2">
            {complaints.map((c) => (
              <div key={c.id} className="campus-card flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
                <div>
                  <div className="font-bold">Room {c.roomNo} · {c.category} <span className="ml-2 uppercase text-[10px] text-amber-300">{c.priority}</span></div>
                  <p className="mt-1 text-[var(--text-secondary)]">{c.description}</p>
                  <div className="mt-0.5 text-[10px] text-[var(--text-muted)]">By {c.residentName} · {c.createdAt}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`uppercase font-bold ${c.status === 'resolved' ? 'text-emerald-300' : 'text-amber-300'}`}>{c.status.replace('_', ' ')}</span>
                  {canManage && c.status !== 'resolved' && (
                    <>
                      {c.status === 'open' && <button onClick={() => void onPatchComplaint(c.id, { status: 'in_progress' }, 'Marked complaint In Progress.')} className="campus-btn-secondary rounded-lg px-2.5 py-1 text-[11px]">Start</button>}
                      <button onClick={() => void onPatchComplaint(c.id, { status: 'resolved' }, 'Complaint resolved.')} className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">Resolve</button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 4. EXAMINATION MANAGEMENT
// ============================================================================
function ExaminationsModule({
  college,
  schedules,
  marks,
  revaluations,
  students,
  canManage,
  saving,
  userName,
  onSaveSchedule,
  onDeleteSchedule,
  onSaveMark,
  onDeleteMark,
  onSaveReval,
  onPatchReval,
}: {
  college: CollegeSummary;
  schedules: ExamScheduleRecord[];
  marks: ExamMarkRecord[];
  revaluations: RevaluationRecord[];
  students: StudentRecord[];
  canManage: boolean;
  saving: boolean;
  userName: string;
  onSaveSchedule: (s: ExamScheduleRecord) => Promise<boolean>;
  onDeleteSchedule: (id: string) => Promise<boolean>;
  onSaveMark: (m: ExamMarkRecord) => Promise<boolean>;
  onDeleteMark: (id: string) => Promise<boolean>;
  onSaveReval: (r: RevaluationRecord) => Promise<boolean>;
  onPatchReval: (id: string, ch: Record<string, unknown>, msg: string) => Promise<boolean>;
}) {
  const [tab, setTab] = useState<'schedules' | 'marks' | 'results' | 'hall_ticket' | 'revaluation'>('schedules');
  const [examName, setExamName] = useState('Mid-Semester II');
  const [subject, setSubject] = useState('');
  const [dept, setDept] = useState('CSE');
  const [sem, setSem] = useState(3);
  const [examDate, setExamDate] = useState(futureIso(7));
  const [timeSlot, setTimeSlot] = useState('10:00 AM – 12:00 PM');
  const [hall, setHall] = useState('Hall A-1');

  const [markStuId, setMarkStuId] = useState('');
  const [markSchedId, setMarkSchedId] = useState('');
  const [markVal, setMarkVal] = useState(78);
  const [credits, setCredits] = useState(3);

  const [htStuId, setHtStuId] = useState(students[0]?.studentId || '');
  const [rvSubject, setRvSubject] = useState('');
  const [rvReason, setRvReason] = useState('');

  const avgPct = useMemo(() => {
    if (marks.length === 0) return 0;
    return Math.round(marks.reduce((s, m) => s + (m.marksObtained / Math.max(1, m.maxMarks)) * 100, 0) / marks.length);
  }, [marks]);

  const passPct = useMemo(() => {
    if (marks.length === 0) return 0;
    return Math.round((marks.filter((m) => calculateExamGrade(m.marksObtained, m.maxMarks).passed).length / marks.length) * 100);
  }, [marks]);

  const deptAnalytics = useMemo(() => {
    const map = new Map<string, number[]>();
    marks.forEach((m) => {
      const list = map.get(m.department) || [];
      list.push(Math.round((m.marksObtained / Math.max(1, m.maxMarks)) * 100));
      map.set(m.department, list);
    });
    return Array.from(map.entries()).map(([department, vals]) => ({
      department,
      avgScore: Math.round(vals.reduce((a, b) => a + b, 0) / vals.length),
    }));
  }, [marks]);

  const resultsByStudent = useMemo(() => {
    const map = new Map<string, ExamMarkRecord[]>();
    marks.forEach((m) => {
      const arr = map.get(m.rollNo) || [];
      arr.push(m);
      map.set(m.rollNo, arr);
    });
    return Array.from(map.entries()).map(([rollNo, entries]) => ({
      rollNo,
      studentName: entries[0].studentName,
      department: entries[0].department,
      subjects: entries.length,
      sgpa: calculateSgpa(entries.map((e) => ({ marks: e.marksObtained, maxMarks: e.maxMarks, credits: e.credits }))),
      passedAll: entries.every((e) => calculateExamGrade(e.marksObtained, e.maxMarks).passed),
    }));
  }, [marks]);

  const downloadHallTicket = (stu: StudentRecord) => {
    const pdf = new jsPDF();
    pdf.setFontSize(16);
    pdf.text(college.name, 14, 20);
    pdf.setFontSize(12);
    pdf.text('EXAMINATION HALL TICKET', 14, 30);
    pdf.setFontSize(10);
    pdf.text(`Student: ${stu.fullName}    Roll No: ${stu.rollNo}`, 14, 42);
    pdf.text(`Department: ${stu.department}    Semester: ${stu.semester}`, 14, 49);
    pdf.text(`Generated: ${todayIso()}`, 14, 56);
    let y = 70;
    pdf.setFontSize(9);
    pdf.text('Date          Time Slot                 Subject                             Hall', 14, y);
    y += 7;
    const relevant = schedules.filter((s) => s.department.toLowerCase().includes(stu.department.toLowerCase().slice(0, 2)) || schedules.length <= 6);
    relevant.forEach((s) => {
      pdf.text(`${s.date}   ${s.timeSlot}   ${s.subject.slice(0, 28)}   ${s.hall}`, 14, y);
      y += 7;
    });
    pdf.save(`hall-ticket-${stu.rollNo}.pdf`);
  };

  const selectedHtStu = students.find((s) => s.studentId === htStuId) || students[0];

  return (
    <div className="space-y-4">
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <StatBox label="Scheduled Exams" value={schedules.length} sub="Active timetable" />
        <StatBox label="Average Score" value={marks.length > 0 ? `${avgPct}%` : '—'} sub={`${marks.length} marks entered`} tone="text-sky-300" />
        <StatBox label="Pass Rate" value={marks.length > 0 ? `${passPct}%` : '—'} sub="Grade ≥ C (40%)" tone="text-emerald-300" />
        <StatBox label="Revaluations" value={revaluations.filter((r) => r.status === 'pending').length} sub="Pending review" tone="text-amber-300" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {([
            ['schedules', 'Schedules'],
            ['marks', 'Marks Entry'],
            ['results', 'Results & Analytics'],
            ['hall_ticket', 'Hall Tickets'],
            ['revaluation', 'Revaluation'],
          ] as const).map(([id, label]) => (
            <button key={id} onClick={() => setTab(id)} className={`rounded-xl px-3 py-2 text-xs font-semibold ${tab === id ? 'bg-[#7C3AED] text-white' : 'campus-btn-secondary'}`}>{label}</button>
          ))}
        </div>
        <button
          onClick={() => exportRowsToCsv('exam-results.csv', ['Roll No', 'Student', 'Department', 'Subject', 'Marks', 'Max', 'Grade'], marks.map((m) => [m.rollNo, m.studentName, m.department, m.subject, m.marksObtained, m.maxMarks, calculateExamGrade(m.marksObtained, m.maxMarks).grade]))}
          className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
        >
          <Download className="h-3.5 w-3.5" /> Export CSV
        </button>
      </div>

      {tab === 'schedules' && (
        <div className="space-y-4">
          {canManage && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!subject.trim()) return;
                const ok = await onSaveSchedule({
                  id: `ex_${Date.now()}`,
                  examName: examName.trim() || 'Semester Exam',
                  subject: subject.trim(),
                  department: dept.trim() || 'CSE',
                  semester: Number(sem) || 1,
                  date: examDate,
                  timeSlot,
                  hall,
                  maxMarks: 100,
                  updatedAt: new Date().toISOString(),
                });
                if (ok) setSubject('');
              }}
              className="campus-card grid gap-2.5 p-4 md:grid-cols-6"
            >
              <input value={examName} onChange={(e) => setExamName(e.target.value)} placeholder="Exam name" className="campus-input px-3 py-2 text-xs" />
              <input required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject *" className="campus-input px-3 py-2 text-xs" />
              <input value={dept} onChange={(e) => setDept(e.target.value)} placeholder="Dept" className="campus-input px-3 py-2 text-xs" />
              <input type="number" min={1} max={8} value={sem} onChange={(e) => setSem(Number(e.target.value))} className="campus-input px-3 py-2 text-xs" />
              <input type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} className="campus-input px-3 py-2 text-xs" />
              <button disabled={saving} type="submit" className="campus-btn-primary rounded-xl px-3 py-2 text-xs font-bold">+ Schedule</button>
            </form>
          )}
          <div className="campus-card overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-card)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3">Date &amp; Slot</th>
                  <th className="px-4 py-3">Exam &amp; Subject</th>
                  <th className="px-4 py-3">Dept / Sem</th>
                  <th className="px-4 py-3">Hall</th>
                  {canManage && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-card)]">
                {schedules.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3 font-mono-num"><div>{s.date}</div><div className="text-[10px] text-[var(--text-muted)]">{s.timeSlot}</div></td>
                    <td className="px-4 py-3"><div className="font-semibold">{s.subject}</div><div className="text-[10px] text-[var(--text-muted)]">{s.examName}</div></td>
                    <td className="px-4 py-3">{s.department} · Sem {s.semester}</td>
                    <td className="px-4 py-3">{s.hall}</td>
                    {canManage && <td className="px-4 py-3 text-right"><button onClick={() => void onDeleteSchedule(s.id)} className="rounded-lg bg-rose-500/15 p-1.5 text-rose-300"><Trash2 className="h-3.5 w-3.5" /></button></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'marks' && (
        <div className="space-y-4">
          {canManage && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const stu = students.find((s) => s.studentId === markStuId);
                const sch = schedules.find((s) => s.id === markSchedId);
                if (!stu || !sch) return;
                await onSaveMark({
                  id: `mk_${stu.studentId}_${sch.id}`,
                  scheduleId: sch.id,
                  studentId: stu.studentId,
                  studentName: stu.fullName,
                  rollNo: stu.rollNo,
                  department: stu.department,
                  subject: sch.subject,
                  semester: sch.semester,
                  marksObtained: Math.max(0, Math.min(sch.maxMarks, Number(markVal) || 0)),
                  maxMarks: sch.maxMarks,
                  credits: Math.max(1, Number(credits) || 3),
                  updatedAt: new Date().toISOString(),
                });
              }}
              className="campus-card grid gap-2.5 p-4 md:grid-cols-5"
            >
              <select required value={markStuId} onChange={(e) => setMarkStuId(e.target.value)} className="campus-input px-3 py-2 text-xs">
                <option value="">Select Student *</option>
                {students.map((s) => <option key={s.studentId} value={s.studentId}>{s.fullName} ({s.rollNo})</option>)}
              </select>
              <select required value={markSchedId} onChange={(e) => setMarkSchedId(e.target.value)} className="campus-input px-3 py-2 text-xs">
                <option value="">Select Subject *</option>
                {schedules.map((s) => <option key={s.id} value={s.id}>{s.subject} ({s.department})</option>)}
              </select>
              <input type="number" min={0} max={100} value={markVal} onChange={(e) => setMarkVal(Number(e.target.value))} placeholder="Marks / 100" className="campus-input px-3 py-2 text-xs" />
              <input type="number" min={1} max={6} value={credits} onChange={(e) => setCredits(Number(e.target.value))} placeholder="Credits" className="campus-input px-3 py-2 text-xs" />
              <button disabled={saving} type="submit" className="campus-btn-primary rounded-xl px-3 py-2 text-xs font-bold">Save Mark</button>
            </form>
          )}
          <div className="campus-card overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-card)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Marks</th>
                  <th className="px-4 py-3">Grade</th>
                  {canManage && <th className="px-4 py-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-card)]">
                {marks.map((m) => {
                  const g = calculateExamGrade(m.marksObtained, m.maxMarks);
                  return (
                    <tr key={m.id}>
                      <td className="px-4 py-3"><div className="font-semibold">{m.studentName}</div><div className="font-mono-num text-[10px] text-[var(--text-muted)]">{m.rollNo}</div></td>
                      <td className="px-4 py-3">{m.subject}</td>
                      <td className="px-4 py-3 font-mono-num">{m.marksObtained} / {m.maxMarks}</td>
                      <td className={`px-4 py-3 font-bold ${g.passed ? 'text-emerald-300' : 'text-rose-300'}`}>{g.grade} ({g.gradePoint})</td>
                      {canManage && <td className="px-4 py-3 text-right"><button onClick={() => void onDeleteMark(m.id)} className="rounded-lg bg-rose-500/15 p-1 text-rose-300"><Trash2 className="h-3.5 w-3.5" /></button></td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'results' && (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="campus-card p-4 lg:col-span-7 overflow-x-auto">
            <h3 className="mb-3 text-sm font-bold">Computed Student SGPA Summary</h3>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-card)] text-[var(--text-muted)]">
                <tr><th className="py-2 pr-3">Roll No</th><th className="py-2 pr-3">Student</th><th className="py-2 pr-3">Subjects</th><th className="py-2 pr-3">SGPA</th><th className="py-2">Result</th></tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-card)]">
                {resultsByStudent.map((r) => (
                  <tr key={r.rollNo}>
                    <td className="py-2.5 pr-3 font-mono-num">{r.rollNo}</td>
                    <td className="py-2.5 pr-3 font-semibold">{r.studentName}</td>
                    <td className="py-2.5 pr-3">{r.subjects}</td>
                    <td className="py-2.5 pr-3 font-mono-num font-bold text-purple-200">{r.sgpa.toFixed(2)}</td>
                    <td className={`py-2.5 font-bold ${r.passedAll ? 'text-emerald-300' : 'text-rose-300'}`}>{r.passedAll ? 'PASS' : 'SUPPLEMENTARY'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="campus-card p-4 lg:col-span-5">
            <h3 className="mb-3 text-sm font-bold">Department Average (%)</h3>
            {deptAnalytics.length === 0 ? (
              <p className="py-10 text-center text-xs text-[var(--text-muted)]">Enter marks to see live analytics.</p>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={deptAnalytics}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="department" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#94A3B8' }} />
                  <Tooltip contentStyle={{ background: '#0E1326', border: '1px solid #334155', fontSize: 12 }} />
                  <Bar dataKey="avgScore" fill="#7C3AED" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      )}

      {tab === 'hall_ticket' && (
        <div className="campus-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold">Hall Ticket Generator (PDF Download)</h3>
              <p className="text-xs text-[var(--text-muted)]">Generated live from your institution&apos;s exam schedule.</p>
            </div>
            <div className="flex items-center gap-2">
              <select value={htStuId} onChange={(e) => setHtStuId(e.target.value)} className="campus-input px-3 py-2 text-xs">
                {students.map((s) => <option key={s.studentId} value={s.studentId}>{s.fullName} ({s.rollNo})</option>)}
              </select>
              {selectedHtStu && (
                <button onClick={() => downloadHallTicket(selectedHtStu)} className="campus-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold">
                  <Download className="h-3.5 w-3.5" /> Download PDF
                </button>
              )}
            </div>
          </div>
          {selectedHtStu ? (
            <div className="rounded-xl border border-purple-500/30 bg-[#080D1C] p-4 text-xs space-y-2">
              <div className="font-bold text-sm text-white">{college.name} — Examination Hall Ticket</div>
              <div className="text-slate-300">Candidate: <strong>{selectedHtStu.fullName}</strong> · Roll: <span className="font-mono-num">{selectedHtStu.rollNo}</span> · {selectedHtStu.department} Sem {selectedHtStu.semester}</div>
              <div className="pt-2 divide-y divide-white/10">
                {schedules.map((s) => (
                  <div key={s.id} className="flex justify-between py-1.5">
                    <span>{s.subject} ({s.hall})</span>
                    <span className="font-mono-num text-purple-200">{s.date} · {s.timeSlot}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-[var(--text-muted)]">Add students first to generate hall tickets.</p>
          )}
        </div>
      )}

      {tab === 'revaluation' && (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!rvSubject.trim() || !rvReason.trim()) return;
              const ok = await onSaveReval({
                id: `rv_${Date.now()}`,
                studentName: userName,
                rollNo: students[0]?.rollNo || 'REG',
                subject: rvSubject.trim(),
                previousMarks: 0,
                reason: rvReason.trim(),
                status: 'pending',
                updatedAt: new Date().toISOString(),
              });
              if (ok) { setRvSubject(''); setRvReason(''); }
            }}
            className="campus-card grid gap-2.5 p-4 md:grid-cols-4"
          >
            <input required value={rvSubject} onChange={(e) => setRvSubject(e.target.value)} placeholder="Subject *" className="campus-input px-3 py-2 text-xs" />
            <input required value={rvReason} onChange={(e) => setRvReason(e.target.value)} placeholder="Reason for revaluation *" className="campus-input px-3 py-2 text-xs md:col-span-2" />
            <button disabled={saving} type="submit" className="campus-btn-primary rounded-xl px-3 py-2 text-xs font-bold">Submit Request</button>
          </form>
          <div className="space-y-2">
            {revaluations.map((r) => (
              <div key={r.id} className="campus-card flex flex-wrap items-center justify-between gap-2 p-4 text-xs">
                <div>
                  <div className="font-bold">{r.studentName} ({r.rollNo}) — {r.subject}</div>
                  <p className="text-[var(--text-secondary)]">{r.reason}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="uppercase font-bold text-amber-300">{r.status}</span>
                  {canManage && r.status === 'pending' && (
                    <>
                      <button onClick={() => void onPatchReval(r.id, { status: 'approved' }, 'Revaluation approved.')} className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">Approve</button>
                      <button onClick={() => void onPatchReval(r.id, { status: 'rejected' }, 'Revaluation rejected.')} className="rounded-lg bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-rose-300">Reject</button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 5. PLACEMENT MANAGEMENT
// ============================================================================
function PlacementModule({
  companies,
  drives,
  applications,
  students,
  canManage,
  saving,
  userName,
  onSaveCompany,
  onDeleteCompany,
  onSaveDrive,
  onDeleteDrive,
  onSaveApp,
  onPatchApp,
}: {
  companies: PlacementCompanyRecord[];
  drives: PlacementDriveRecord[];
  applications: PlacementApplicationRecord[];
  students: StudentRecord[];
  canManage: boolean;
  saving: boolean;
  userName: string;
  onSaveCompany: (c: PlacementCompanyRecord) => Promise<boolean>;
  onDeleteCompany: (id: string) => Promise<boolean>;
  onSaveDrive: (d: PlacementDriveRecord) => Promise<boolean>;
  onDeleteDrive: (id: string) => Promise<boolean>;
  onSaveApp: (a: PlacementApplicationRecord) => Promise<boolean>;
  onPatchApp: (id: string, ch: Record<string, unknown>, msg: string) => Promise<boolean>;
}) {
  const [tab, setTab] = useState<'drives' | 'companies' | 'applications'>('drives');
  const [coName, setCoName] = useState('');
  const [coInd, setCoInd] = useState('IT Services');
  const [coEmail, setCoEmail] = useState('');

  const [dCoId, setDCoId] = useState('');
  const [dRole, setDRole] = useState('');
  const [dType, setDType] = useState<'full_time' | 'internship'>('full_time');
  const [dPkg, setDPkg] = useState(6.5);
  const [dMinCgpa, setDMinCgpa] = useState(7.0);
  const [dDate, setDDate] = useState(futureIso(14));

  const stats = useMemo(() => computePlacementStats(drives, applications), [drives, applications]);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <StatBox label="Active Drives" value={stats.activeDrives} sub={`${companies.length} recruiters`} />
        <StatBox label="Highest Package" value={stats.highestPackageLpa > 0 ? `${stats.highestPackageLpa} LPA` : '—'} sub={`Avg ${stats.avgPackageLpa || '—'} LPA`} tone="text-emerald-300" />
        <StatBox label="Offers / Selected" value={stats.totalOffers} sub={`${stats.shortlisted} shortlisted`} tone="text-sky-300" />
        <StatBox label="Conversion Rate" value={applications.length > 0 ? `${stats.placementRatePct}%` : '—'} sub={`${applications.length} applications`} tone="text-purple-200" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          {(['drives', 'companies', 'applications'] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`rounded-xl px-3.5 py-2 text-xs font-semibold capitalize ${tab === t ? 'bg-[#7C3AED] text-white' : 'campus-btn-secondary'}`}>{t}</button>
          ))}
        </div>
        <button
          onClick={() => exportRowsToCsv('placement-report.csv', ['Company', 'Role', 'Student', 'Roll No', 'Dept', 'CGPA', 'Status'], applications.map((a) => [a.companyName, a.roleTitle, a.studentName, a.rollNo, a.department, a.cgpa, a.status]))}
          className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
        >
          <Download className="h-3.5 w-3.5" /> Export Report
        </button>
      </div>

      {tab === 'companies' && (
        <div className="space-y-4">
          {canManage && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!coName.trim()) return;
                const ok = await onSaveCompany({
                  id: `co_${Date.now()}`,
                  name: coName.trim(),
                  industry: coInd.trim() || 'Technology',
                  website: '',
                  contactName: 'Campus Hiring',
                  contactEmail: coEmail.trim(),
                  status: 'active',
                  updatedAt: new Date().toISOString(),
                });
                if (ok) { setCoName(''); setCoEmail(''); }
              }}
              className="campus-card grid gap-2.5 p-4 md:grid-cols-4"
            >
              <input required value={coName} onChange={(e) => setCoName(e.target.value)} placeholder="Company name *" className="campus-input px-3 py-2 text-xs" />
              <input value={coInd} onChange={(e) => setCoInd(e.target.value)} placeholder="Industry" className="campus-input px-3 py-2 text-xs" />
              <input type="email" value={coEmail} onChange={(e) => setCoEmail(e.target.value)} placeholder="Recruiter email" className="campus-input px-3 py-2 text-xs" />
              <button disabled={saving} type="submit" className="campus-btn-primary rounded-xl px-3 py-2 text-xs font-bold">+ Register Company</button>
            </form>
          )}
          <div className="grid gap-3 md:grid-cols-3">
            {companies.map((c) => (
              <div key={c.id} className="campus-card p-4 text-xs space-y-1.5">
                <div className="flex items-center justify-between"><span className="font-bold text-sm">{c.name}</span><span className="text-emerald-300 uppercase text-[10px] font-bold">{c.status}</span></div>
                <div className="text-[var(--text-muted)]">{c.industry}</div>
                {c.contactEmail && <div className="font-mono-num text-[11px]">{c.contactEmail}</div>}
                {canManage && <button onClick={() => void onDeleteCompany(c.id)} className="pt-1 text-[11px] text-rose-300 hover:underline">Remove</button>}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'drives' && (
        <div className="space-y-4">
          {canManage && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const co = companies.find((c) => c.id === dCoId);
                if (!co || !dRole.trim()) return;
                const ok = await onSaveDrive({
                  id: `dr_${Date.now()}`,
                  companyId: co.id,
                  companyName: co.name,
                  roleTitle: dRole.trim(),
                  opportunityType: dType,
                  packageLpa: Number(dPkg) || 0,
                  minCgpa: Number(dMinCgpa) || 0,
                  eligibleDepartments: ['CSE', 'ECE', 'IT', 'EEE', 'MECH'],
                  driveDate: dDate,
                  status: 'open',
                  updatedAt: new Date().toISOString(),
                });
                if (ok) setDRole('');
              }}
              className="campus-card grid gap-2.5 p-4 md:grid-cols-6"
            >
              <select required value={dCoId} onChange={(e) => setDCoId(e.target.value)} className="campus-input px-3 py-2 text-xs">
                <option value="">Company *</option>
                {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <input required value={dRole} onChange={(e) => setDRole(e.target.value)} placeholder="Job/Intern Role *" className="campus-input px-3 py-2 text-xs" />
              <select value={dType} onChange={(e) => setDType(e.target.value as 'full_time' | 'internship')} className="campus-input px-3 py-2 text-xs">
                <option value="full_time">Full Time</option>
                <option value="internship">Internship</option>
              </select>
              <input type="number" step="0.1" min={0} value={dPkg} onChange={(e) => setDPkg(Number(e.target.value))} placeholder="LPA" className="campus-input px-3 py-2 text-xs" />
              <input type="number" step="0.1" min={0} max={10} value={dMinCgpa} onChange={(e) => setDMinCgpa(Number(e.target.value))} placeholder="Min CGPA" className="campus-input px-3 py-2 text-xs" />
              <button disabled={saving} type="submit" className="campus-btn-primary rounded-xl px-3 py-2 text-xs font-bold">+ Publish</button>
            </form>
          )}
          <div className="grid gap-3 md:grid-cols-2">
            {drives.map((d) => {
              const appliedCount = applications.filter((a) => a.driveId === d.id).length;
              return (
                <div key={d.id} className="campus-card p-4 text-xs space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-sm">{d.companyName} — {d.roleTitle}</div>
                      <div className="text-[var(--text-muted)]">{d.opportunityType.replace('_', ' ')} · Min CGPA {d.minCgpa} · {d.driveDate}</div>
                    </div>
                    <span className="font-mono-num font-bold text-emerald-300">{d.packageLpa} LPA</span>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[var(--text-muted)]">{appliedCount} applications</span>
                    <div className="flex gap-2">
                      {!canManage && (
                        <button
                          onClick={() => {
                            const stu = students[0];
                            void onSaveApp({
                              id: `pa_${Date.now()}`,
                              driveId: d.id,
                              companyName: d.companyName,
                              roleTitle: d.roleTitle,
                              studentId: stu?.studentId || `stu_${Date.now()}`,
                              studentName: stu?.fullName || userName,
                              rollNo: stu?.rollNo || 'REG',
                              department: stu?.department || 'CSE',
                              cgpa: stu?.cgpa || 7.5,
                              status: 'applied',
                              appliedAt: todayIso(),
                              updatedAt: new Date().toISOString(),
                            });
                          }}
                          className="campus-btn-primary rounded-lg px-3 py-1.5 text-[11px] font-bold"
                        >Apply Now</button>
                      )}
                      {canManage && <button onClick={() => void onDeleteDrive(d.id)} className="rounded-lg bg-rose-500/15 p-1.5 text-rose-300"><Trash2 className="h-3.5 w-3.5" /></button>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'applications' && (
        <div className="campus-card overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-card)] text-[var(--text-muted)]">
              <tr>
                <th className="px-4 py-3">Candidate</th>
                <th className="px-4 py-3">Drive</th>
                <th className="px-4 py-3">CGPA</th>
                <th className="px-4 py-3">Status</th>
                {canManage && <th className="px-4 py-3 text-right">Workflow</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-card)]">
              {applications.map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-3"><div className="font-semibold">{a.studentName}</div><div className="font-mono-num text-[10px] text-[var(--text-muted)]">{a.rollNo} · {a.department}</div></td>
                  <td className="px-4 py-3">{a.companyName} — {a.roleTitle}</td>
                  <td className="px-4 py-3 font-mono-num">{a.cgpa.toFixed(1)}</td>
                  <td className="px-4 py-3 uppercase font-bold text-purple-200">{a.status}</td>
                  {canManage && (
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-1.5">
                        <button onClick={() => void onPatchApp(a.id, { status: 'shortlisted' }, `Shortlisted ${a.studentName}.`)} className="campus-btn-secondary rounded-lg px-2 py-1 text-[11px]">Shortlist</button>
                        <button onClick={() => void onPatchApp(a.id, { status: 'selected' }, `Marked ${a.studentName} as SELECTED.`)} className="rounded-lg bg-emerald-500/20 px-2 py-1 text-[11px] font-semibold text-emerald-300">Select</button>
                        <button onClick={() => void onPatchApp(a.id, { status: 'rejected' }, `Updated status to rejected.`)} className="rounded-lg bg-rose-500/15 px-2 py-1 text-[11px] text-rose-300">Reject</button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 6. FINANCE, LEAVES, CERTIFICATES & INVENTORY
// ============================================================================
function FinanceModule({
  receipts,
  expenses,
  students,
  canManage,
  saving,
  onSaveReceipt,
  onSaveExpense,
  onPatchExpense,
  onDeleteExpense,
}: {
  receipts: FinanceReceiptRecord[];
  expenses: ExpenseRecord[];
  students: StudentRecord[];
  canManage: boolean;
  saving: boolean;
  onSaveReceipt: (r: FinanceReceiptRecord) => Promise<boolean>;
  onSaveExpense: (e: ExpenseRecord) => Promise<boolean>;
  onPatchExpense: (id: string, ch: Record<string, unknown>, msg: string) => Promise<boolean>;
  onDeleteExpense: (id: string) => Promise<boolean>;
}) {
  const [stuId, setStuId] = useState('');
  const [cat, setCat] = useState<FinanceReceiptRecord['category']>('tuition');
  const [amount, setAmount] = useState(25000);
  const [mode, setMode] = useState<FinanceReceiptRecord['mode']>('UPI');

  const [expTitle, setExpTitle] = useState('');
  const [expCat, setExpCat] = useState<ExpenseRecord['category']>('Utilities');
  const [expAmt, setExpAmt] = useState(10000);

  const totalCollected = receipts.filter((r) => r.status === 'paid').reduce((s, r) => s + r.amount, 0);
  const totalExpenses = expenses.filter((e) => e.status === 'approved').reduce((s, e) => s + e.amount, 0);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <StatBox label="Total Collected" value={`₹${totalCollected.toLocaleString('en-IN')}`} sub={`${receipts.length} receipts`} tone="text-emerald-300" />
        <StatBox label="Approved Expenses" value={`₹${totalExpenses.toLocaleString('en-IN')}`} sub={`${expenses.length} vouchers`} tone="text-amber-300" />
        <StatBox label="Net Balance" value={`₹${(totalCollected - totalExpenses).toLocaleString('en-IN')}`} sub="Live ledger" tone="text-sky-300" />
        <StatBox label="Pending Vouchers" value={expenses.filter((e) => e.status === 'pending').length} sub="Awaiting approval" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="campus-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold flex items-center gap-1.5"><Wallet className="h-4 w-4 text-emerald-300" /> Fee Receipts</h3>
            <button onClick={() => exportRowsToCsv('fee-receipts.csv', ['Receipt No', 'Roll No', 'Student', 'Category', 'Amount', 'Mode', 'Date'], receipts.map((r) => [r.receiptNo, r.rollNo, r.studentName, r.category, r.amount, r.mode, r.date]))} className="text-[11px] font-semibold text-purple-300 hover:underline">Export CSV</button>
          </div>
          {canManage && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const stu = students.find((s) => s.studentId === stuId);
                if (!stu || amount <= 0) return;
                await onSaveReceipt({
                  id: `rc_${Date.now()}`,
                  receiptNo: `RCP-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`,
                  studentId: stu.studentId,
                  studentName: stu.fullName,
                  rollNo: stu.rollNo,
                  department: stu.department,
                  category: cat,
                  amount: Number(amount),
                  mode,
                  date: todayIso(),
                  status: 'paid',
                  updatedAt: new Date().toISOString(),
                });
              }}
              className="grid gap-2 sm:grid-cols-2"
            >
              <select required value={stuId} onChange={(e) => setStuId(e.target.value)} className="campus-input px-2.5 py-2 text-xs">
                <option value="">Select Student *</option>
                {students.map((s) => <option key={s.studentId} value={s.studentId}>{s.fullName} ({s.rollNo})</option>)}
              </select>
              <select value={cat} onChange={(e) => setCat(e.target.value as FinanceReceiptRecord['category'])} className="campus-input px-2.5 py-2 text-xs">
                {(['tuition', 'hostel', 'transport', 'exam', 'library', 'misc'] as const).map((c) => <option key={c}>{c}</option>)}
              </select>
              <input type="number" min={1} value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="campus-input px-2.5 py-2 text-xs" />
              <div className="flex gap-2">
                <select value={mode} onChange={(e) => setMode(e.target.value as FinanceReceiptRecord['mode'])} className="campus-input flex-1 px-2 py-2 text-xs"><option>UPI</option><option>NEFT</option><option>Card</option><option>Cash</option></select>
                <button disabled={saving} type="submit" className="campus-btn-primary rounded-xl px-3 py-2 text-xs font-bold">Issue</button>
              </div>
            </form>
          )}
          <div className="divide-y divide-[var(--border-card)] text-xs">
            {receipts.map((r) => (
              <div key={r.id} className="flex items-center justify-between py-2">
                <div><div className="font-semibold">{r.receiptNo} · {r.studentName}</div><div className="text-[10px] text-[var(--text-muted)]">{r.rollNo} · {r.category} · {r.mode} · {r.date}</div></div>
                <span className="font-mono-num font-bold text-emerald-300">₹{r.amount.toLocaleString('en-IN')}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="campus-card p-4 space-y-3">
          <h3 className="text-sm font-bold flex items-center gap-1.5"><FileText className="h-4 w-4 text-amber-300" /> Expense Vouchers</h3>
          {canManage && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!expTitle.trim() || expAmt <= 0) return;
                const ok = await onSaveExpense({
                  id: `exp_${Date.now()}`,
                  title: expTitle.trim(),
                  category: expCat,
                  amount: Number(expAmt),
                  date: todayIso(),
                  status: 'pending',
                  updatedAt: new Date().toISOString(),
                });
                if (ok) setExpTitle('');
              }}
              className="grid gap-2 sm:grid-cols-2"
            >
              <input required value={expTitle} onChange={(e) => setExpTitle(e.target.value)} placeholder="Expense description *" className="campus-input px-2.5 py-2 text-xs sm:col-span-2" />
              <select value={expCat} onChange={(e) => setExpCat(e.target.value as ExpenseRecord['category'])} className="campus-input px-2.5 py-2 text-xs">
                {(['Salaries', 'Infrastructure', 'Labs', 'Utilities', 'Events', 'Vendor'] as const).map((c) => <option key={c}>{c}</option>)}
              </select>
              <div className="flex gap-2">
                <input type="number" min={1} value={expAmt} onChange={(e) => setExpAmt(Number(e.target.value))} className="campus-input flex-1 px-2.5 py-2 text-xs" />
                <button disabled={saving} type="submit" className="campus-btn-primary rounded-xl px-3 py-2 text-xs font-bold">Add</button>
              </div>
            </form>
          )}
          <div className="divide-y divide-[var(--border-card)] text-xs">
            {expenses.map((ex) => (
              <div key={ex.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <div><div className="font-semibold">{ex.title}</div><div className="text-[10px] text-[var(--text-muted)]">{ex.category} · {ex.date} · <span className="uppercase">{ex.status}</span></div></div>
                <div className="flex items-center gap-2">
                  <span className="font-mono-num font-bold">₹{ex.amount.toLocaleString('en-IN')}</span>
                  {canManage && ex.status === 'pending' && <button onClick={() => void onPatchExpense(ex.id, { status: 'approved' }, 'Expense approved.')} className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">Approve</button>}
                  {canManage && <button onClick={() => void onDeleteExpense(ex.id)} className="text-rose-300"><Trash2 className="h-3.5 w-3.5" /></button>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function LeavesModule({
  leaves, canManage, saving, userName, activeRole, onSaveLeave, onPatchLeave,
}: {
  leaves: LeaveRequestRecord[]; canManage: boolean; saving: boolean; userName: string; activeRole: PortalRole;
  onSaveLeave: (l: LeaveRequestRecord) => Promise<boolean>;
  onPatchLeave: (id: string, ch: Record<string, unknown>, msg: string) => Promise<boolean>;
}) {
  const [type, setType] = useState<LeaveRequestRecord['leaveType']>('Casual');
  const [fromDate, setFromDate] = useState(futureIso(2));
  const [toDate, setToDate] = useState(futureIso(3));
  const [reason, setReason] = useState('');
  return (
    <div className="space-y-4">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!reason.trim()) return;
          const ok = await onSaveLeave({
            id: `lv_${Date.now()}`, applicantName: userName, applicantRole: activeRole, department: 'General',
            leaveType: type, fromDate, toDate, reason: reason.trim(), status: 'pending', updatedAt: new Date().toISOString(),
          });
          if (ok) setReason('');
        }}
        className="campus-card grid gap-2.5 p-4 md:grid-cols-5"
      >
        <select value={type} onChange={(e) => setType(e.target.value as LeaveRequestRecord['leaveType'])} className="campus-input px-3 py-2 text-xs">
          <option>Casual</option><option>Medical</option><option>Academic</option><option>Earned</option>
        </select>
        <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="campus-input px-3 py-2 text-xs" />
        <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="campus-input px-3 py-2 text-xs" />
        <input required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason *" className="campus-input px-3 py-2 text-xs" />
        <button disabled={saving} type="submit" className="campus-btn-primary rounded-xl px-3 py-2 text-xs font-bold">Apply Leave</button>
      </form>
      <div className="space-y-2">
        {leaves.map((l) => (
          <div key={l.id} className="campus-card flex flex-wrap items-center justify-between gap-2 p-4 text-xs">
            <div><div className="font-bold">{l.applicantName} · {l.leaveType} Leave ({l.fromDate} → {l.toDate})</div><p className="text-[var(--text-secondary)]">{l.reason}</p></div>
            <div className="flex items-center gap-2">
              <span className="uppercase font-bold text-amber-300">{l.status}</span>
              {canManage && l.status === 'pending' && (
                <>
                  <button onClick={() => void onPatchLeave(l.id, { status: 'approved' }, 'Leave approved.')} className="rounded bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-300">Approve</button>
                  <button onClick={() => void onPatchLeave(l.id, { status: 'rejected' }, 'Leave rejected.')} className="rounded bg-rose-500/20 px-2.5 py-1 text-[11px] font-bold text-rose-300">Reject</button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function CertificatesModule({
  certs, students, canManage, saving, userName, onSaveCert, onPatchCert,
}: {
  certs: CertificateRequestRecord[]; students: StudentRecord[]; canManage: boolean; saving: boolean; userName: string;
  onSaveCert: (c: CertificateRequestRecord) => Promise<boolean>;
  onPatchCert: (id: string, ch: Record<string, unknown>, msg: string) => Promise<boolean>;
}) {
  const [type, setType] = useState<CertificateRequestRecord['type']>('Bonafide');
  const [purpose, setPurpose] = useState('');
  const stu = students[0];
  return (
    <div className="space-y-4">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!purpose.trim()) return;
          const ok = await onSaveCert({
            id: `ct_${Date.now()}`, studentId: stu?.studentId || 'self', studentName: stu?.fullName || userName,
            rollNo: stu?.rollNo || 'REG', type, purpose: purpose.trim(), requestedOn: todayIso(), status: 'pending', updatedAt: new Date().toISOString(),
          });
          if (ok) setPurpose('');
        }}
        className="campus-card grid gap-2.5 p-4 md:grid-cols-4"
      >
        <select value={type} onChange={(e) => setType(e.target.value as CertificateRequestRecord['type'])} className="campus-input px-3 py-2 text-xs">
          <option>Bonafide</option><option>Transfer Certificate</option><option>Conduct</option><option>Study Certificate</option><option>Course Completion</option>
        </select>
        <input required value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="Purpose *" className="campus-input px-3 py-2 text-xs md:col-span-2" />
        <button disabled={saving} type="submit" className="campus-btn-primary rounded-xl px-3 py-2 text-xs font-bold">Request Certificate</button>
      </form>
      <div className="space-y-2">
        {certs.map((c) => (
          <div key={c.id} className="campus-card flex flex-wrap items-center justify-between gap-2 p-4 text-xs">
            <div><div className="font-bold">{c.type} — {c.studentName} ({c.rollNo})</div><p className="text-[var(--text-secondary)]">{c.purpose} · Requested {c.requestedOn}</p></div>
            <div className="flex items-center gap-2">
              <span className="uppercase font-bold text-purple-200">{c.status}</span>
              {canManage && c.status !== 'issued' && (
                <button onClick={() => void onPatchCert(c.id, { status: 'issued' }, `Issued ${c.type}.`)} className="rounded bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-300">Mark Issued</button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function InventoryModule({
  items, canManage, saving, onSaveItem, onDeleteItem,
}: {
  items: InventoryItemRecord[]; canManage: boolean; saving: boolean;
  onSaveItem: (i: InventoryItemRecord) => Promise<boolean>;
  onDeleteItem: (id: string) => Promise<boolean>;
}) {
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [cat, setCat] = useState<InventoryItemRecord['category']>('IT Hardware');
  const [loc, setLoc] = useState('');
  const [qty, setQty] = useState(1);
  const [cond, setCond] = useState<InventoryItemRecord['condition']>('good');
  const [query, setQuery] = useState('');

  const filtered = items.filter((i) => `${i.name} ${i.sku} ${i.category} ${i.location}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="space-y-4">
      {canManage && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!name.trim()) return;
            const ok = await onSaveItem({
              id: `inv_${Date.now()}`, sku: sku.trim() || `SKU-${Date.now().toString().slice(-4)}`,
              name: name.trim(), category: cat, location: loc.trim() || 'Main Store',
              quantity: Math.max(0, Number(qty) || 0), condition: cond, updatedAt: new Date().toISOString(),
            });
            if (ok) { setName(''); setSku(''); setLoc(''); setQty(1); }
          }}
          className="campus-card grid gap-2.5 p-4 md:grid-cols-6"
        >
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Item name *" className="campus-input px-3 py-2 text-xs md:col-span-2" />
          <input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="SKU" className="campus-input px-3 py-2 text-xs" />
          <input value={loc} onChange={(e) => setLoc(e.target.value)} placeholder="Location" className="campus-input px-3 py-2 text-xs" />
          <input type="number" min={0} value={qty} onChange={(e) => setQty(Number(e.target.value))} className="campus-input px-3 py-2 text-xs" />
          <div className="flex gap-2">
            <select value={cond} onChange={(e) => setCond(e.target.value as InventoryItemRecord['condition'])} className="campus-input flex-1 px-2 py-2 text-xs">
              <option value="good">Good</option><option value="low_stock">Low Stock</option><option value="needs_repair">Repair</option>
            </select>
            <button disabled={saving} type="submit" className="campus-btn-primary rounded-xl px-3 py-2 text-xs font-bold">Add</button>
          </div>
        </form>
      )}
      <div className="flex flex-wrap justify-between gap-2">
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search SKU, item, location..." className="campus-input flex-1 max-w-md px-3 py-2 text-xs" />
        <button onClick={() => exportRowsToCsv('campus-inventory.csv', ['SKU', 'Name', 'Category', 'Location', 'Qty', 'Condition'], filtered.map((i) => [i.sku, i.name, i.category, i.location, i.quantity, i.condition]))} className="campus-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold">
          <Download className="h-3.5 w-3.5" /> Export CSV
        </button>
      </div>
      <div className="campus-card overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[var(--border-card)] text-[var(--text-muted)]">
            <tr><th className="px-4 py-3">SKU</th><th className="px-4 py-3">Item</th><th className="px-4 py-3">Location</th><th className="px-4 py-3">Qty</th><th className="px-4 py-3">Condition</th>{canManage && <th className="px-4 py-3 text-right">Action</th>}</tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-card)]">
            {filtered.map((i) => (
              <tr key={i.id}>
                <td className="px-4 py-3 font-mono-num">{i.sku}</td>
                <td className="px-4 py-3 font-semibold">{i.name}</td>
                <td className="px-4 py-3">{i.location}</td>
                <td className="px-4 py-3 font-mono-num">{i.quantity}</td>
                <td className={`px-4 py-3 uppercase font-bold ${i.condition === 'good' ? 'text-emerald-300' : 'text-amber-300'}`}>{i.condition.replace('_', ' ')}</td>
                {canManage && <td className="px-4 py-3 text-right"><button onClick={() => void onDeleteItem(i.id)} className="rounded-lg bg-rose-500/15 p-1 text-rose-300"><Trash2 className="h-3.5 w-3.5" /></button></td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatBox({ label, value, sub, tone }: { label: string; value: string | number; sub: string; tone?: string }) {
  return (
    <div className="campus-card p-4">
      <div className="text-[11px] text-[var(--text-muted)]">{label}</div>
      <div className={`font-mono-num mt-1 text-2xl font-extrabold ${tone || 'text-[var(--text-primary)]'}`}>{value}</div>
      <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">{sub}</div>
    </div>
  );
}

// Re-export icon list usage check clean
export const _MODULE_ICONS = { BookOpen, Briefcase, Building2, Bus, ClipboardCheck, Home, Package, Users };
