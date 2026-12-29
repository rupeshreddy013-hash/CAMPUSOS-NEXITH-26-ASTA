import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart,
  Bar,
  ResponsiveContainer,
  XAxis,
  Tooltip,
  AreaChart,
  Area,
} from 'recharts';
import {
  Award,
  BookOpen,
  Briefcase,
  Building2,
  Bus,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Download,
  FileText,
  GraduationCap,
  Home,
  IndianRupee,
  Package,
  Plus,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  CollegeSummary,
  FacultyRecord,
  PortalRole,
  StudentRecord,
} from '../../types/campus';
import {
  fetchPortalOps,
  PortalOpsData,
  readCachedPortalOps,
  savePortalOps,
} from '../../lib/backendDb';
import {
  DIGITAL_RESOURCES,
  FEE_STRUCTURE,
  INITIAL_ALUMNI,
  INITIAL_ASSIGNMENTS,
  INITIAL_BOOKS,
  INITIAL_CERTIFICATES,
  INITIAL_EXAM_SCHEDULES,
  INITIAL_EXPENSES,
  INITIAL_HOSTEL_ROOMS,
  INITIAL_INVENTORY,
  INITIAL_LEAVES,
  INITIAL_PAYROLL,
  INITIAL_PLACEMENT_DRIVES,
  INITIAL_RECEIPTS,
  INITIAL_RESULTS,
  INITIAL_TRANSPORT_ROUTES,
  STUDY_MATERIALS,
  WEEKLY_MESS_MENU,
  WEEKLY_TIMETABLE,
  type AssignmentItem,
  type CertificateRequest,
  type LeaveRequestItem,
  type LibraryBook,
  type PlacementDrive,
} from '../../data/fullCampusData';

interface PortalScreenViewsProps {
  screen: string;
  activeRole: PortalRole;
  college: CollegeSummary;
  students: StudentRecord[];
  faculty: FacultyRecord[];
  onOpenAi: () => void;
}

const ANALYTICS_DEPT_DATA = [
  { dept: 'CSE', att: 93, pass: 96 },
  { dept: 'ECE', att: 90, pass: 92 },
  { dept: 'AI&DS', att: 95, pass: 97 },
  { dept: 'MECH', att: 87, pass: 89 },
  { dept: 'CIV', att: 88, pass: 90 },
];

const FINANCE_TREND = [
  { month: 'Jul', col: 320, exp: 210 },
  { month: 'Aug', col: 410, exp: 245 },
  { month: 'Sep', col: 380, exp: 230 },
  { month: 'Oct', col: 465, exp: 260 },
  { month: 'Nov', col: 495, exp: 275 },
  { month: 'Dec', col: 530, exp: 290 },
];

export function PortalScreenViews({
  screen,
  activeRole,
  college,
  students,
  faculty,
  onOpenAi,
}: PortalScreenViewsProps) {
  type RevalItem = { id: string; subjectCode: string; requestedOn: string; status: string };
  type OpsShape = PortalOpsData<
    LibraryBook,
    (typeof INITIAL_HOSTEL_ROOMS)[number],
    PlacementDrive,
    AssignmentItem,
    LeaveRequestItem,
    CertificateRequest,
    (typeof INITIAL_RECEIPTS)[number]
  >;

  const cachedOps = readCachedPortalOps<OpsShape>(college.collegeId);
  const [books, setBooks] = useState<LibraryBook[]>(cachedOps?.books || INITIAL_BOOKS);
  const [bookSearch, setBookSearch] = useState('');
  const [rooms, setRooms] = useState(cachedOps?.rooms || INITIAL_HOSTEL_ROOMS);
  const [drives, setDrives] = useState<PlacementDrive[]>(cachedOps?.drives || INITIAL_PLACEMENT_DRIVES);
  const [appliedDriveIds, setAppliedDriveIds] = useState<string[]>(cachedOps?.appliedDriveIds || []);
  const [assignments, setAssignments] = useState<AssignmentItem[]>(cachedOps?.assignments || INITIAL_ASSIGNMENTS);
  const [leaves, setLeaves] = useState<LeaveRequestItem[]>(cachedOps?.leaves || INITIAL_LEAVES);
  const [certs, setCerts] = useState<CertificateRequest[]>(cachedOps?.certs || INITIAL_CERTIFICATES);
  const [receipts, setReceipts] = useState(cachedOps?.receipts || INITIAL_RECEIPTS);
  const [mentoredAlumni, setMentoredAlumni] = useState<string[]>(cachedOps?.mentoredAlumni || []);
  const [revaluations, setRevaluations] = useState<RevalItem[]>(cachedOps?.revaluations || []);
  const [revalNote, setRevalNote] = useState<string>('');
  const [newLeaveReason, setNewLeaveReason] = useState('');
  const [newCertType, setNewCertType] = useState<CertificateRequest['type']>('Bonafide');
  const [newReceiptName, setNewReceiptName] = useState('');
  const [newReceiptAmt, setNewReceiptAmt] = useState('40500');
  const [feedbackBanner, setFeedbackBanner] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const opsHydratedCollegeRef = useRef<string>('');
  const skipNextOpsSaveRef = useRef(false);

  // Hydrate persisted portal ops for the active college from backend DB
  useEffect(() => {
    let active = true;
    const cid = college.collegeId;
    opsHydratedCollegeRef.current = '';
    void (async () => {
      const remote = await fetchPortalOps<OpsShape>(cid);
      if (!active) return;
      if (remote && remote.initialized && remote.ops) {
        skipNextOpsSaveRef.current = true;
        setBooks(remote.ops.books || INITIAL_BOOKS);
        setRooms(remote.ops.rooms || INITIAL_HOSTEL_ROOMS);
        setDrives(remote.ops.drives || INITIAL_PLACEMENT_DRIVES);
        setAppliedDriveIds(remote.ops.appliedDriveIds || []);
        setAssignments(remote.ops.assignments || INITIAL_ASSIGNMENTS);
        setLeaves(remote.ops.leaves || INITIAL_LEAVES);
        setCerts(remote.ops.certs || INITIAL_CERTIFICATES);
        setReceipts(remote.ops.receipts || INITIAL_RECEIPTS);
        setMentoredAlumni(remote.ops.mentoredAlumni || []);
        setRevaluations(remote.ops.revaluations || []);
      } else {
        const fallback = readCachedPortalOps<OpsShape>(cid);
        const seedOps: OpsShape = fallback || {
          books: INITIAL_BOOKS,
          rooms: INITIAL_HOSTEL_ROOMS,
          drives: INITIAL_PLACEMENT_DRIVES,
          appliedDriveIds: [],
          assignments: INITIAL_ASSIGNMENTS,
          leaves: INITIAL_LEAVES,
          certs: INITIAL_CERTIFICATES,
          receipts: INITIAL_RECEIPTS,
          mentoredAlumni: [],
          revaluations: [],
        };
        await savePortalOps(cid, seedOps);
      }
      opsHydratedCollegeRef.current = cid;
    })();
    return () => {
      active = false;
    };
  }, [college.collegeId]);

  // Persist any portal module update immediately to backend DB + cache
  useEffect(() => {
    if (opsHydratedCollegeRef.current !== college.collegeId) return;
    if (skipNextOpsSaveRef.current) {
      skipNextOpsSaveRef.current = false;
      return;
    }
    const payload: OpsShape = {
      books,
      rooms,
      drives,
      appliedDriveIds,
      assignments,
      leaves,
      certs,
      receipts,
      mentoredAlumni,
      revaluations,
    };
    void savePortalOps(college.collegeId, payload);
  }, [
    college.collegeId,
    books,
    rooms,
    drives,
    appliedDriveIds,
    assignments,
    leaves,
    certs,
    receipts,
    mentoredAlumni,
    revaluations,
  ]);

  const notify = (msg: string) => {
    setFeedbackBanner(msg);
    setTimeout(() => setFeedbackBanner((prev) => (prev === msg ? '' : prev)), 3200);
  };

  const s = screen.toLowerCase();

  const renderBanner = () =>
    feedbackBanner ? (
      <div className="mb-4 rounded-xl border border-[#10B981]/40 bg-[#10B981]/10 px-4 py-2.5 text-xs font-semibold text-[#10B981]">
        {feedbackBanner}
      </div>
    ) : null;

  // ---------- TIMETABLE ----------
  if (s.includes('timetable')) {
    return (
      <div className="campus-card overflow-x-auto p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">Weekly Academic Timetable — {college.name}</h2>
          <span className="text-xs text-[#C084FC]">Semester 3 · Academic Schedule</span>
        </div>
        <table className="w-full min-w-[680px] text-left text-xs">
          <thead className="border-b border-[var(--border-card)] text-[var(--text-muted)]">
            <tr>
              <th className="px-3 py-3">Day</th>
              <th className="px-3 py-3">09:30 – 10:20</th>
              <th className="px-3 py-3">10:30 – 11:20</th>
              <th className="px-3 py-3">11:30 – 12:20</th>
              <th className="px-3 py-3">01:30 – 02:20</th>
              <th className="px-3 py-3">02:30 – 04:00</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-card)]">
            {WEEKLY_TIMETABLE.map((row) => (
              <tr key={row.day}>
                <td className="px-3 py-3 font-bold text-[#C084FC]">{row.day}</td>
                <td className="px-3 py-3">{row.p1}</td>
                <td className="px-3 py-3">{row.p2}</td>
                <td className="px-3 py-3">{row.p3}</td>
                <td className="px-3 py-3">{row.p4}</td>
                <td className="px-3 py-3 font-medium text-[var(--text-primary)]">{row.p5}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  // ---------- LIBRARY ----------
  if (s.includes('library') || s.includes('book') || s.includes('digital resource') || s.includes('fine')) {
    const filteredBooks = books.filter(
      (b) =>
        b.title.toLowerCase().includes(bookSearch.toLowerCase()) ||
        b.author.toLowerCase().includes(bookSearch.toLowerCase()) ||
        b.category.toLowerCase().includes(bookSearch.toLowerCase())
    );
    return (
      <div className="space-y-5">
        {renderBanner()}
        <div className="grid gap-4 sm:grid-cols-4">
          {[
            { k: 'Catalog Titles', v: books.length },
            { k: 'Total Copies', v: books.reduce((a, b) => a + b.copies, 0) },
            { k: 'Available Now', v: books.reduce((a, b) => a + b.available, 0) },
            { k: 'Currently Issued', v: books.filter((b) => Boolean(b.issuedTo)).length },
          ].map((m) => (
            <div key={m.k} className="campus-card p-4">
              <div className="text-xs text-[var(--text-muted)]">{m.k}</div>
              <div className="font-mono-num mt-1 text-2xl font-extrabold">{m.v}</div>
            </div>
          ))}
        </div>

        <div className="campus-card overflow-x-auto p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <BookOpen className="h-4 w-4 text-[#A855F7]" /> {screen} — Central Catalog
            </h2>
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
              <input
                value={bookSearch}
                onChange={(e) => setBookSearch(e.target.value)}
                placeholder="Search title, author, category..."
                className="campus-input py-2 pl-8 pr-3 text-xs"
              />
            </div>
          </div>
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-[var(--border-card)] text-[var(--text-muted)]">
              <tr>
                <th className="px-3 py-2.5">Title &amp; Author</th>
                <th className="px-3 py-2.5">Category</th>
                <th className="px-3 py-2.5">Shelf</th>
                <th className="px-3 py-2.5 text-right">Available</th>
                <th className="px-3 py-2.5">Issued To</th>
                <th className="px-3 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-card)]">
              {filteredBooks.map((b) => (
                <tr key={b.id}>
                  <td className="px-3 py-2.5">
                    <div className="font-semibold text-[var(--text-primary)]">{b.title}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{b.author} · {b.isbn}</div>
                  </td>
                  <td className="px-3 py-2.5">{b.category}</td>
                  <td className="px-3 py-2.5 font-mono-num">{b.shelf}</td>
                  <td className="px-3 py-2.5 text-right font-mono-num font-bold text-[#10B981]">
                    {b.available} / {b.copies}
                  </td>
                  <td className="px-3 py-2.5 font-mono-num text-[var(--text-secondary)]">
                    {b.issuedTo ? `${b.issuedTo} (Due ${b.dueDate})` : '—'}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    {b.issuedTo ? (
                      <button
                        onClick={() => {
                          setBooks((prev) =>
                            prev.map((x) =>
                              x.id === b.id
                                ? { ...x, available: Math.min(x.copies, x.available + 1), issuedTo: undefined, dueDate: undefined }
                                : x
                            )
                          );
                          notify(`Returned "${b.title}" to shelf ${b.shelf}.`);
                        }}
                        className="rounded-lg bg-[#10B981]/20 px-2.5 py-1 text-[11px] font-bold text-[#10B981]"
                      >
                        Return
                      </button>
                    ) : (
                      <button
                        disabled={b.available <= 0}
                        onClick={() => {
                          setBooks((prev) =>
                            prev.map((x) =>
                              x.id === b.id
                                ? { ...x, available: Math.max(0, x.available - 1), issuedTo: 'SREC24101', dueDate: '2027-01-14' }
                                : x
                            )
                          );
                          notify(`Issued "${b.title}" to SREC24101.`);
                        }}
                        className="rounded-lg bg-[#7C3AED]/25 px-2.5 py-1 text-[11px] font-bold text-[#E9D5FF] disabled:opacity-40"
                      >
                        Issue
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="campus-card p-5">
          <h3 className="mb-3 text-sm font-bold">Digital Resources &amp; Open Repositories</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {DIGITAL_RESOURCES.map((r) => (
              <div key={r.name} className="rounded-xl bg-[var(--bg-surface-elevated)] p-3.5 text-xs">
                <div className="font-bold text-[var(--text-primary)]">{r.name}</div>
                <div className="mt-1 text-[var(--text-muted)]">{r.type} · {r.access}</div>
                <div className="mt-1.5 font-mono-num font-semibold text-[#C084FC]">{r.count}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ---------- HOSTEL & MESS ----------
  if (s.includes('hostel') || s.includes('room') || s.includes('resident') || s.includes('mess') || s.includes('complaint')) {
    return (
      <div className="space-y-5">
        {renderBanner()}
        <div className="campus-card overflow-x-auto p-5 space-y-4">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Home className="h-4 w-4 text-[#A855F7]" /> Hostel Blocks &amp; Room Allocation
          </h2>
          <table className="w-full min-w-[620px] text-left text-xs">
            <thead className="border-b border-[var(--border-card)] text-[var(--text-muted)]">
              <tr>
                <th className="px-3 py-2.5">Block</th>
                <th className="px-3 py-2.5">Room</th>
                <th className="px-3 py-2.5">Type</th>
                <th className="px-3 py-2.5 text-right">Occupancy</th>
                <th className="px-3 py-2.5">Warden</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-card)]">
              {rooms.map((rm) => (
                <tr key={rm.id}>
                  <td className="px-3 py-2.5 font-semibold">{rm.block}</td>
                  <td className="px-3 py-2.5 font-mono-num">{rm.roomNo}</td>
                  <td className="px-3 py-2.5">{rm.type}</td>
                  <td className="px-3 py-2.5 text-right font-mono-num">{rm.occupied} / {rm.capacity}</td>
                  <td className="px-3 py-2.5 text-[var(--text-secondary)]">{rm.warden}</td>
                  <td className="px-3 py-2.5 font-bold">
                    <span className={rm.status === 'Available' ? 'text-[#10B981]' : rm.status === 'Full' ? 'text-[#C084FC]' : 'text-[#F59E0B]'}>
                      {rm.status}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <button
                      disabled={rm.status !== 'Available'}
                      onClick={() => {
                        setRooms((prev) =>
                          prev.map((x) => {
                            if (x.id !== rm.id) return x;
                            const occ = x.occupied + 1;
                            return { ...x, occupied: occ, status: occ >= x.capacity ? 'Full' : 'Available' };
                          })
                        );
                        notify(`Allocated 1 bed in ${rm.roomNo} (${rm.block}).`);
                      }}
                      className="rounded-lg bg-[#7C3AED]/25 px-2.5 py-1 font-semibold text-[#E9D5FF] disabled:opacity-40"
                    >
                      Assign Bed
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="campus-card overflow-x-auto p-5">
          <h3 className="mb-3 text-sm font-bold">Weekly Dining &amp; Mess Menu</h3>
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-[var(--border-card)] text-[var(--text-muted)]">
              <tr>
                <th className="px-3 py-2">Day</th>
                <th className="px-3 py-2">Breakfast</th>
                <th className="px-3 py-2">Lunch</th>
                <th className="px-3 py-2">Snacks</th>
                <th className="px-3 py-2">Dinner</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-card)]">
              {WEEKLY_MESS_MENU.map((m) => (
                <tr key={m.day}>
                  <td className="px-3 py-2 font-bold text-[#C084FC]">{m.day}</td>
                  <td className="px-3 py-2">{m.breakfast}</td>
                  <td className="px-3 py-2">{m.lunch}</td>
                  <td className="px-3 py-2">{m.snacks}</td>
                  <td className="px-3 py-2">{m.dinner}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ---------- TRANSPORT ----------
  if (s.includes('transport') || s.includes('vehicle') || s.includes('route') || s.includes('driver')) {
    return (
      <div className="campus-card overflow-x-auto p-5 space-y-4">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <Bus className="h-4 w-4 text-[#38BDF8]" /> Transport Fleet, Routes &amp; Drivers (No paid GPS API on Spark)
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {INITIAL_TRANSPORT_ROUTES.map((r) => (
            <div key={r.id} className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] p-4 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono-num text-sm font-bold text-[#38BDF8]">{r.routeNo} · {r.busNo}</span>
                <span className="font-mono-num font-bold text-[#10B981]">{r.allocated}/{r.capacity} Seats</span>
              </div>
              <div className="text-[var(--text-secondary)]">
                Driver: <strong>{r.driver}</strong> ({r.driverPhone}) · Departs <strong>{r.departure}</strong>
              </div>
              <div className="text-[var(--text-muted)]">Stops: {r.stops.join(' → ')}</div>
              <div className="pt-1 font-mono-num text-[#C084FC]">Semester Fee: ₹{r.feePerSem.toLocaleString()} (Simulated)</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ---------- PLACEMENTS ----------
  if (s.includes('placement') || s.includes('compan') || s.includes('drive') || s.includes('eligible')) {
    return (
      <div className="space-y-5">
        {renderBanner()}
        <div className="grid gap-4 sm:grid-cols-4">
          {[
            { k: 'Partner Companies', v: '18 Active' },
            { k: 'Active Drives', v: drives.filter((d) => d.status === 'Open').length },
            { k: 'Highest Package', v: '8.5 LPA' },
            { k: 'Avg Package', v: '7.1 LPA' },
          ].map((stat) => (
            <div key={stat.k} className="campus-card p-4">
              <div className="text-xs text-[var(--text-muted)]">{stat.k}</div>
              <div className="font-mono-num mt-1 text-xl font-extrabold">{stat.v}</div>
            </div>
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {drives.map((d) => {
            const applied = appliedDriveIds.includes(d.id);
            return (
              <div key={d.id} className="campus-card p-5 space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-sm font-bold">
                      <Briefcase className="h-4 w-4 text-[#A855F7]" /> {d.company}
                    </div>
                    <div className="text-[var(--text-secondary)]">{d.role} · {d.branches}</div>
                  </div>
                  <span className="font-mono-num font-bold text-[#10B981]">{d.packageLpa}</span>
                </div>
                <div className="text-[var(--text-muted)]">
                  Date: {d.date} · Min CGPA: <span className="font-mono-num">{d.minCgpa}</span> · Applicants: <span className="font-mono-num">{d.applicants}</span>
                </div>
                <button
                  disabled={d.status !== 'Open' || applied}
                  onClick={() => {
                    setAppliedDriveIds((prev) => [...prev, d.id]);
                    setDrives((prev) =>
                      prev.map((x) => (x.id === d.id ? { ...x, applicants: x.applicants + 1 } : x))
                    );
                    notify(`Application submitted for ${d.company} — ${d.role}!`);
                  }}
                  className="campus-btn-primary rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-45"
                >
                  {applied ? 'Applied ✓' : d.status === 'Open' ? 'Apply Now' : d.status}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ---------- EXAMS, HALL TICKETS, MARKS, RESULTS, REVALUATION ----------
  if (s.includes('exam') || s.includes('hall ticket') || s.includes('mark') || s.includes('result') || s.includes('revaluation') || s.includes('progress')) {
    return (
      <div className="space-y-5">
        {renderBanner()}
        <div className="campus-card overflow-x-auto p-5 space-y-3">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <ClipboardList className="h-4 w-4 text-[#A855F7]" /> Examination Schedule &amp; Hall Allocations
          </h2>
          <table className="w-full min-w-[620px] text-left text-xs">
            <thead className="border-b border-[var(--border-card)] text-[var(--text-muted)]">
              <tr>
                <th className="px-3 py-2.5">Code</th>
                <th className="px-3 py-2.5">Subject</th>
                <th className="px-3 py-2.5">Dept / Sem</th>
                <th className="px-3 py-2.5">Date &amp; Time</th>
                <th className="px-3 py-2.5">Hall</th>
                <th className="px-3 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-card)]">
              {INITIAL_EXAM_SCHEDULES.map((ex) => (
                <tr key={ex.id}>
                  <td className="px-3 py-2.5 font-mono-num font-bold text-[#C084FC]">{ex.code}</td>
                  <td className="px-3 py-2.5 font-semibold">{ex.subject}</td>
                  <td className="px-3 py-2.5">{ex.department} · Sem {ex.semester}</td>
                  <td className="px-3 py-2.5 font-mono-num">{ex.date} ({ex.time})</td>
                  <td className="px-3 py-2.5">{ex.hall}</td>
                  <td className="px-3 py-2.5 font-semibold text-[#10B981]">{ex.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="campus-card overflow-x-auto p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold">Confidential Marks &amp; Semester Results (Denied to Super Admin)</h3>
            <span className="font-mono-num text-xs font-bold text-[#10B981]">SGPA: 8.84</span>
          </div>
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead className="border-b border-[var(--border-card)] text-[var(--text-muted)]">
              <tr>
                <th className="px-3 py-2">Code</th>
                <th className="px-3 py-2">Subject</th>
                <th className="px-3 py-2 text-right">Credits</th>
                <th className="px-3 py-2 text-right">Internal</th>
                <th className="px-3 py-2 text-right">External</th>
                <th className="px-3 py-2 text-right">Total</th>
                <th className="px-3 py-2">Grade</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-card)]">
              {INITIAL_RESULTS.map((r) => (
                <tr key={r.id}>
                  <td className="px-3 py-2 font-mono-num">{r.subjectCode}</td>
                  <td className="px-3 py-2 font-semibold">{r.subjectName}</td>
                  <td className="px-3 py-2 text-right font-mono-num">{r.credits}</td>
                  <td className="px-3 py-2 text-right font-mono-num">{r.internal}</td>
                  <td className="px-3 py-2 text-right font-mono-num">{r.external}</td>
                  <td className="px-3 py-2 text-right font-mono-num font-bold">{r.total}</td>
                  <td className="px-3 py-2 font-bold text-[#C084FC]">{r.grade}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex flex-wrap gap-2 pt-2">
            <input
              value={revalNote}
              onChange={(e) => setRevalNote(e.target.value)}
              placeholder="Optional revaluation subject code (e.g. CS303)..."
              className="campus-input flex-1 min-w-[220px] px-3 py-2 text-xs"
            />
            <button
              onClick={() => {
                const code = revalNote.trim().toUpperCase();
                if (!code) return;
                setRevaluations((prev) => [
                  {
                    id: `rev_${Date.now()}`,
                    subjectCode: code,
                    requestedOn: new Date().toLocaleDateString('en-IN', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    }),
                    status: 'Pending Review',
                  },
                  ...prev,
                ]);
                notify(`Revaluation request saved for ${code}.`);
                setRevalNote('');
              }}
              className="campus-btn-secondary rounded-xl px-4 py-2 text-xs font-semibold"
            >
              Request Revaluation
            </button>
          </div>
          {revaluations.length > 0 && (
            <div className="space-y-1.5 pt-2 text-xs">
              <div className="font-semibold text-[var(--text-muted)]">Saved Revaluation Requests</div>
              {revaluations.map((rv) => (
                <div
                  key={rv.id}
                  className="flex items-center justify-between rounded-lg bg-[var(--bg-surface-elevated)] px-3 py-2"
                >
                  <span className="font-mono-num font-bold text-[#C084FC]">{rv.subjectCode}</span>
                  <span className="text-[var(--text-muted)]">{rv.requestedOn}</span>
                  <span className="font-semibold text-amber-300">{rv.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ---------- FINANCE, FEES, RECEIPTS, PAYROLL, EXPENSES ----------
  if (s.includes('finance') || s.includes('fee') || s.includes('collection') || s.includes('receipt') || s.includes('expense') || s.includes('payroll')) {
    return (
      <div className="space-y-5">
        {renderBanner()}
        <div className="rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-4 py-2.5 text-xs text-[#F59E0B]">
          <strong>Financial ERP Ledger:</strong> Campus fee receipts, payroll disbursements, and department budgets are strictly scoped to authorized finance roles and isolated from Super Admin access.
        </div>

        <div className="campus-card p-5">
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold">
            <IndianRupee className="h-4 w-4 text-[#10B981]" /> Collections vs Expenses Trend (₹k Simulated)
          </h2>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={FINANCE_TREND}>
                <XAxis dataKey="month" stroke="#64748b" fontSize={11} />
                <Tooltip contentStyle={{ background: '#080d1c', border: '1px solid #7c3aed', borderRadius: 8 }} />
                <Bar dataKey="col" name="Collections" fill="#10B981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="exp" name="Expenses" fill="#A855F7" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="campus-card overflow-x-auto p-5 space-y-3">
          <h3 className="text-sm font-bold">Annual Fee Structure</h3>
          <table className="w-full min-w-[650px] text-left text-xs">
            <thead className="border-b border-[var(--border-card)] text-[var(--text-muted)]">
              <tr>
                <th className="px-3 py-2">Program</th>
                <th className="px-3 py-2 text-right">Tuition</th>
                <th className="px-3 py-2 text-right">Exam</th>
                <th className="px-3 py-2 text-right">Lab &amp; Lib</th>
                <th className="px-3 py-2 text-right">Hostel (Opt)</th>
                <th className="px-3 py-2 text-right">Transport (Opt)</th>
                <th className="px-3 py-2 text-right">Core Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-card)]">
              {FEE_STRUCTURE.map((f) => (
                <tr key={f.program}>
                  <td className="px-3 py-2 font-semibold">{f.program}</td>
                  <td className="px-3 py-2 text-right font-mono-num">₹{f.tuition.toLocaleString()}</td>
                  <td className="px-3 py-2 text-right font-mono-num">₹{f.examFee.toLocaleString()}</td>
                  <td className="px-3 py-2 text-right font-mono-num">₹{f.libraryLab.toLocaleString()}</td>
                  <td className="px-3 py-2 text-right font-mono-num text-[var(--text-muted)]">₹{f.hostelOpt.toLocaleString()}</td>
                  <td className="px-3 py-2 text-right font-mono-num text-[var(--text-muted)]">₹{f.transportOpt.toLocaleString()}</td>
                  <td className="px-3 py-2 text-right font-mono-num font-bold text-[#10B981]">₹{f.total.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <div className="campus-card p-5 space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <CreditCard className="h-4 w-4 text-[#A855F7]" /> Simulated Fee Receipts
            </h3>
            <div className="flex gap-2">
              <input value={newReceiptName} onChange={(e) => setNewReceiptName(e.target.value)} placeholder="Student name" className="campus-input flex-1 px-3 py-1.5 text-xs" />
              <input value={newReceiptAmt} onChange={(e) => setNewReceiptAmt(e.target.value)} placeholder="Amount" className="campus-input w-24 px-3 py-1.5 font-mono-num text-xs" />
              <button
                onClick={() => {
                  if (!newReceiptName.trim()) return;
                  setReceipts((prev) => [
                    {
                      receiptNo: `RCP-2026-${Math.floor(8900 + Math.random() * 999)}`,
                      studentName: newReceiptName.trim(),
                      rollNo: 'SREC24NEW',
                      category: 'Tuition Sem-3',
                      amount: Number(newReceiptAmt) || 40500,
                      mode: 'Simulated UPI',
                      date: 'Dec 26, 2026',
                      status: 'Paid',
                    },
                    ...prev,
                  ]);
                  setNewReceiptName('');
                  notify('Simulated receipt issued cleanly.');
                }}
                className="campus-btn-primary rounded-xl px-3 py-1.5 text-xs font-bold"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              {receipts.map((r) => (
                <div key={r.receiptNo} className="flex items-center justify-between rounded-xl bg-[var(--bg-surface-elevated)] p-3">
                  <div>
                    <div className="font-bold">{r.studentName} · <span className="font-mono-num text-[#C084FC]">{r.receiptNo}</span></div>
                    <div className="text-[var(--text-muted)]">{r.category} · {r.mode} · {r.date}</div>
                  </div>
                  <div className="text-right font-mono-num font-bold text-[#10B981]">₹{r.amount.toLocaleString()}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="campus-card p-5 space-y-3">
            <h3 className="text-sm font-bold">Confidential Payroll &amp; Expenses Preview</h3>
            <div className="space-y-2 text-xs">
              {INITIAL_PAYROLL.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-xl bg-[var(--bg-surface-elevated)] p-3">
                  <div>
                    <div className="font-bold">{p.staffName} ({p.designation})</div>
                    <div className="text-[var(--text-muted)]">{p.department} · {p.month}</div>
                  </div>
                  <div className="text-right font-mono-num">
                    <div className="font-bold">₹{p.netPay.toLocaleString()}</div>
                    <div className="text-[10px] text-[#10B981]">{p.status}</div>
                  </div>
                </div>
              ))}
              {INITIAL_EXPENSES.map((ex) => (
                <div key={ex.id} className="flex items-center justify-between rounded-xl border border-[var(--border-card)] p-3">
                  <div>
                    <div className="font-semibold">{ex.description}</div>
                    <div className="text-[var(--text-muted)]">{ex.vendor} · {ex.category}</div>
                  </div>
                  <div className="font-mono-num font-bold text-[#F59E0B]">-₹{ex.amount.toLocaleString()}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---------- ASSIGNMENTS / STUDY MATERIALS / SUBJECTS / CLASSES ----------
  if (s.includes('assignment') || s.includes('study material') || s.includes('subject') || s.includes('class') || s.includes('academic')) {
    return (
      <div className="space-y-5">
        {renderBanner()}
        <div className="campus-card p-5 space-y-3">
          <h2 className="text-base font-bold">Assignments &amp; Deliverables</h2>
          <div className="space-y-2.5 text-xs">
            {assignments.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--bg-surface-elevated)] p-4">
                <div>
                  <div className="font-bold text-sm">{a.title}</div>
                  <div className="text-[var(--text-muted)]">
                    {a.subject} · Due {a.dueDate} · Submissions: <span className="font-mono-num">{a.submissions}/{a.totalStudents}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[#C084FC]">{a.status}</span>
                  {a.status === 'Open' && (
                    <button
                      onClick={() => {
                        setAssignments((prev) =>
                          prev.map((x) => (x.id === a.id ? { ...x, status: 'Submitted', submissions: x.submissions + 1 } : x))
                        );
                        notify(`Submitted "${a.title}"!`);
                      }}
                      className="campus-btn-primary rounded-lg px-3 py-1.5 font-semibold"
                    >
                      Mark Submitted
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="campus-card p-5 space-y-3">
          <h3 className="text-sm font-bold">Study Materials &amp; Lab Manuals</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {STUDY_MATERIALS.map((m) => (
              <div key={m.id} className="flex items-center justify-between rounded-xl border border-[var(--border-card)] p-3.5 text-xs">
                <div>
                  <div className="font-bold">{m.title}</div>
                  <div className="text-[var(--text-muted)]">{m.subject} · {m.format} · {m.size} · {m.uploadedBy}</div>
                </div>
                <button
                  onClick={() => notify(`Opened preview metadata for ${m.title}. (Binary hosting deferred on Spark ₹0 tier)`)}
                  className="rounded-lg border border-[var(--border-subtle)] p-2 hover:bg-white/5"
                  aria-label="Preview material"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ---------- LEAVE ----------
  if (s.includes('leave')) {
    return (
      <div className="campus-card p-5 space-y-4">
        {renderBanner()}
        <h2 className="text-base font-bold">Faculty Leave Requests</h2>
        <div className="flex flex-wrap gap-2">
          <input
            value={newLeaveReason}
            onChange={(e) => setNewLeaveReason(e.target.value)}
            placeholder="Reason for new leave request..."
            className="campus-input flex-1 min-w-[200px] px-3 py-2 text-xs"
          />
          <button
            onClick={() => {
              if (!newLeaveReason.trim()) return;
              setLeaves((prev) => [
                {
                  id: `lv_${Date.now()}`,
                  facultyName: activeRole === 'faculty' ? 'Dr. Kavitha Nair' : 'Dr. Srinivas Rao',
                  department: 'CSE',
                  type: 'Casual',
                  dates: 'Jan 12, 2027',
                  reason: newLeaveReason.trim(),
                  status: 'Pending',
                },
                ...prev,
              ]);
              setNewLeaveReason('');
              notify('Leave request submitted for HOD/Principal approval.');
            }}
            className="campus-btn-primary rounded-xl px-4 py-2 text-xs font-bold"
          >
            Submit Leave
          </button>
        </div>
        <div className="space-y-2.5 text-xs">
          {leaves.map((lv) => (
            <div key={lv.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg-surface-elevated)] p-3.5">
              <div>
                <div className="font-bold">{lv.facultyName} · {lv.type} ({lv.dates})</div>
                <div className="text-[var(--text-muted)]">{lv.department} · {lv.reason}</div>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-[#C084FC]">{lv.status}</span>
                {lv.status === 'Pending' && ['principal', 'hod', 'admin'].includes(activeRole) && (
                  <button
                    onClick={() => {
                      setLeaves((prev) => prev.map((x) => (x.id === lv.id ? { ...x, status: 'Approved' } : x)));
                      notify(`Approved leave for ${lv.facultyName}.`);
                    }}
                    className="rounded-lg bg-[#10B981]/20 px-2.5 py-1 text-[#10B981] font-bold"
                  >
                    Approve
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ---------- ALUMNI ----------
  if (s.includes('alumni') || s.includes('mentor') || s.includes('opportunit')) {
    return (
      <div className="space-y-4">
        {renderBanner()}
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <GraduationCap className="h-5 w-5 text-[#A855F7]" /> Alumni Network &amp; Mentoring Directory
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {INITIAL_ALUMNI.map((al) => {
            const connected = mentoredAlumni.includes(al.id);
            return (
              <div key={al.id} className="campus-card p-5 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-bold">{al.name}</div>
                  <span className="font-mono-num text-[#C084FC]">Batch {al.batch}</span>
                </div>
                <div className="text-[var(--text-secondary)]">{al.role} at <strong>{al.company}</strong></div>
                <div className="text-[var(--text-muted)]">{al.department} · {al.location}</div>
                {al.mentoring && (
                  <button
                    disabled={connected}
                    onClick={() => {
                      setMentoredAlumni((prev) => [...prev, al.id]);
                      notify(`Mentorship intro sent to ${al.name}.`);
                    }}
                    className="campus-btn-secondary mt-2 rounded-xl px-3.5 py-1.5 font-semibold disabled:opacity-50"
                  >
                    {connected ? 'Mentorship Requested ✓' : 'Request Mentoring'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ---------- INVENTORY / CERTIFICATES / REQUESTS / TASKS ----------
  if (s.includes('inventory') || s.includes('certificate') || s.includes('task') || s.includes('request')) {
    return (
      <div className="space-y-5">
        {renderBanner()}
        <div className="campus-card p-5 space-y-3">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <FileText className="h-4 w-4 text-[#A855F7]" /> Certificates &amp; Student Requests
          </h2>
          <div className="flex flex-wrap gap-2">
            <select value={newCertType} onChange={(e) => setNewCertType(e.target.value as CertificateRequest['type'])} className="campus-input px-3 py-2 text-xs">
              <option>Bonafide</option>
              <option>Fee Paid Letter</option>
              <option>Study Conduct</option>
              <option>Transfer Certificate</option>
            </select>
            <button
              onClick={() => {
                setCerts((prev) => [
                  { id: `crt_${Date.now()}`, studentName: 'Aarav Nair', type: newCertType, requestedOn: 'Dec 26, 2026', status: 'Pending' },
                  ...prev,
                ]);
                notify(`Requested ${newCertType} certificate.`);
              }}
              className="campus-btn-primary rounded-xl px-4 py-2 text-xs font-bold"
            >
              Request Certificate
            </button>
          </div>
          <div className="space-y-2 text-xs">
            {certs.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg-surface-elevated)] p-3">
                <span><strong>{c.type}</strong> · {c.studentName} ({c.requestedOn})</span>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[#C084FC]">{c.status}</span>
                  {c.status !== 'Issued' && (
                    <button
                      onClick={() => {
                        setCerts((prev) => prev.map((x) => (x.id === c.id ? { ...x, status: 'Issued' } : x)));
                        notify(`Issued ${c.type} for ${c.studentName}.`);
                      }}
                      className="rounded-lg bg-[#10B981]/20 px-2.5 py-1 text-[#10B981] font-bold"
                    >
                      Mark Issued
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="campus-card overflow-x-auto p-5">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-bold">
            <Package className="h-4 w-4 text-[#38BDF8]" /> Campus Asset Inventory
          </h3>
          <table className="w-full min-w-[580px] text-left text-xs">
            <thead className="border-b border-[var(--border-card)] text-[var(--text-muted)]">
              <tr>
                <th className="px-3 py-2">Asset Code</th>
                <th className="px-3 py-2">Item</th>
                <th className="px-3 py-2">Location</th>
                <th className="px-3 py-2 text-right">Qty</th>
                <th className="px-3 py-2">Condition</th>
                <th className="px-3 py-2">Last Audit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-card)]">
              {INITIAL_INVENTORY.map((inv) => (
                <tr key={inv.id}>
                  <td className="px-3 py-2 font-mono-num text-[#C084FC]">{inv.assetCode}</td>
                  <td className="px-3 py-2 font-semibold">{inv.item}</td>
                  <td className="px-3 py-2">{inv.location}</td>
                  <td className="px-3 py-2 text-right font-mono-num">{inv.quantity}</td>
                  <td className="px-3 py-2 font-bold text-[#10B981]">{inv.condition}</td>
                  <td className="px-3 py-2 font-mono-num text-[var(--text-muted)]">{inv.lastAudit}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ---------- ANALYTICS / PERFORMANCE / REPORTS ----------
  if (s.includes('analytic') || s.includes('performance') || s.includes('report')) {
    return (
      <div className="space-y-5">
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="campus-card p-5">
            <h3 className="text-sm font-bold">Department Attendance vs Pass Rate (%)</h3>
            <div className="mt-3 h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ANALYTICS_DEPT_DATA}>
                  <XAxis dataKey="dept" stroke="#64748b" fontSize={11} />
                  <Tooltip contentStyle={{ background: '#080d1c', border: '1px solid #7c3aed', borderRadius: 8 }} />
                  <Bar dataKey="att" name="Attendance %" fill="#2563EB" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="pass" name="Pass %" fill="#A855F7" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="campus-card p-5">
            <h3 className="text-sm font-bold">Institutional Outcome Trend</h3>
            <div className="mt-3 h-60">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={FINANCE_TREND}>
                  <XAxis dataKey="month" stroke="#64748b" fontSize={11} />
                  <Tooltip contentStyle={{ background: '#080d1c', border: '1px solid #7c3aed', borderRadius: 8 }} />
                  <Area type="monotone" dataKey="col" name="Score Index" stroke="#10B981" fill="#10B981" fillOpacity={0.22} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---------- DEPARTMENTS / ROLES / ALLOCATION / ACADEMIC CONFIG ----------
  if (s.includes('department') || s.includes('role') || s.includes('allocation') || s.includes('config') || s.includes('notice') || s.includes('communication')) {
    return (
      <div className="campus-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Building2 className="h-4 w-4 text-[#A855F7]" /> {screen} — {college.name}
          </h2>
          <input
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            placeholder="Filter faculty / departments..."
            className="campus-input px-3 py-1.5 text-xs"
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs">
          {faculty
            .filter(
              (f) =>
                f.fullName.toLowerCase().includes(roleFilter.toLowerCase()) ||
                f.department.toLowerCase().includes(roleFilter.toLowerCase())
            )
            .map((f) => (
              <div key={f.facultyId} className="rounded-xl bg-[var(--bg-surface-elevated)] p-3.5">
                <div className="font-bold">{f.fullName}</div>
                <div className="text-[#C084FC]">{f.designation} · {f.department}</div>
                <div className="mt-1 text-[var(--text-muted)]">Allocated: {f.subjects.join(', ')}</div>
              </div>
            ))}
        </div>
      </div>
    );
  }

  // ---------- SETTINGS / PROFILE FALLBACK ----------
  return (
    <div className="campus-card p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Award className="h-5 w-5 text-[#A855F7]" /> {screen}
        </h2>
        <span className="text-xs font-semibold text-[#10B981]">
          Verified Tenant: /campus/{college.slug}
        </span>
      </div>
      <div className="grid gap-3 sm:grid-cols-3 text-xs">
        <div className="rounded-xl bg-[var(--bg-surface-elevated)] p-4">
          <div className="flex items-center gap-1.5 text-[var(--text-muted)]"><Users className="h-3.5 w-3.5" /> Students</div>
          <div className="font-mono-num mt-1 text-lg font-bold">{students.length}</div>
        </div>
        <div className="rounded-xl bg-[var(--bg-surface-elevated)] p-4">
          <div className="flex items-center gap-1.5 text-[var(--text-muted)]"><ShieldCheck className="h-3.5 w-3.5 text-[#10B981]" /> Data Zone</div>
          <div className="mt-1 text-sm font-bold">Zone C Isolated</div>
        </div>
        <div className="rounded-xl bg-[var(--bg-surface-elevated)] p-4">
          <div className="flex items-center gap-1.5 text-[var(--text-muted)]"><CheckCircle2 className="h-3.5 w-3.5 text-[#C084FC]" /> AI Context</div>
          <div className="mt-1 text-sm font-bold">Role-Scoped Ready</div>
        </div>
      </div>
      <button onClick={onOpenAi} className="campus-btn-primary rounded-xl px-4 py-2 text-xs font-bold">
        Ask AI Assistant About {screen}
      </button>
    </div>
  );
}
