import React, { useMemo, useState } from 'react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  CartesianGrid,
  Legend,
  LineChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Archive,
  Brain,
  CheckCircle2,
  Lock,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
  XCircle,
} from 'lucide-react';
import {
  AuditLogRecord,
  CollegeSummary,
  FacultyRecord,
  GrievanceRecord,
  PortalRole,
  StudentRecord,
  SupportAccessRequest,
} from '../../../types/campus';
import {
  ACADEMIC_TREND_SERIES,
  AlumniRow,
  ApprovalWorkflowItem,
  ENROLLMENT_GROWTH_SERIES,
  FINANCE_TREND_SERIES,
  LIBRARY_CATEGORY_SERIES,
  PLACEMENT_TREND_SERIES,
  PrincipalAccountRecord,
  PrincipalDataset,
} from '../../../data/principalRichData';
import { canPerform, PERMISSION_MATRIX_ROWS, ROLE_PERMISSION_MATRIX } from '../../../lib/rbac';
import { CAMPUS_ASSETS } from '../../../data/demoSeed';
import { ResilientImage } from '../../shared/CampusBrand';
import {
  ChartCard,
  ConfirmActionModal,
  DataToolbar,
  DetailDrawer,
  exportToCsv,
  KpiCard,
  SortableTable,
  StatusBadge,
  SubpageTabs,
} from './PrincipalPrimitives';

interface OperationsAndGovernanceProps {
  section:
    | 'Finance'
    | 'Library'
    | 'Hostel'
    | 'Transport'
    | 'Placements'
    | 'Alumni'
    | 'Grievances'
    | 'Analytics'
    | 'Campus Intelligence'
    | 'Approvals'
    | 'Privacy Center'
    | 'Settings';
  activeRole: PortalRole;
  userName: string;
  college: CollegeSummary;
  students: StudentRecord[];
  faculty: FacultyRecord[];
  grievances: GrievanceRecord[];
  accessRequests: SupportAccessRequest[];
  auditLogs: AuditLogRecord[];
  dataset: PrincipalDataset;
  onUpdateDataset: (updater: (prev: PrincipalDataset) => PrincipalDataset) => void;
  onUpdateGrievanceStatus: (grievanceId: string, status: GrievanceRecord['status']) => void;
  onDecideAccessRequest: (requestId: string, decision: 'approved' | 'denied' | 'revoked') => void;
  onAddAudit: (action: string, target: string, reason?: string) => void;
  onNotify: (msg: string) => void;
  onOpenAi: () => void;
}

export function OperationsAndGovernanceModules({
  section,
  activeRole,
  userName,
  college,
  students,
  faculty,
  grievances,
  accessRequests,
  auditLogs,
  dataset,
  onUpdateDataset,
  onUpdateGrievanceStatus,
  onDecideAccessRequest,
  onAddAudit,
  onNotify,
  onOpenAi,
}: OperationsAndGovernanceProps) {
  const [subTab, setSubTab] = useState('');
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [reportPeriod, setReportPeriod] = useState('Monthly');
  const [inspectApproval, setInspectApproval] = useState<ApprovalWorkflowItem | null>(null);
  const [addPrincipalOpen, setAddPrincipalOpen] = useState(false);
  const [newPrincipalForm, setNewPrincipalForm] = useState({
    fullName: '',
    email: '',
    designation: 'Principal & Head of Institution',
  });
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    previousValue?: string;
    updatedValue?: string;
    confirmLabel: string;
    confirmTone?: 'primary' | 'danger' | 'success';
    onConfirm: (reason: string) => void;
  }>({
    open: false,
    title: '',
    description: '',
    confirmLabel: 'Confirm',
    onConfirm: () => {},
  });

  const canManagePrincipal = canPerform(activeRole, 'principal_accounts', 'manage_principal');

  const collegeAccessReqs = useMemo(
    () => accessRequests.filter((r) => r.collegeId === college.collegeId),
    [accessRequests, college.collegeId]
  );

  // ---------- FINANCE ----------
  if (section === 'Finance') {
    const tabs = ['Financial Overview', 'Fee Collection', 'Pending Fees', 'Department Budgets', 'Institutional Expenses', 'Scholarships & Concessions', 'Financial Approvals', 'Financial Reports'];
    const current = tabs.includes(subTab) ? subTab : tabs[0];
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-extrabold">Finance & Budget Oversight</h2>
            <p className="text-xs text-[var(--text-muted)]">Fee collections, department budgets & institutional expenses. Detailed payroll remains restricted.</p>
          </div>
          <span className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
            Simulated Payments (Prototype Preview)
          </span>
        </div>
        <SubpageTabs tabs={tabs} activeTab={current} onSelect={setSubTab} />
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          <KpiCard label="Total Fee Demand" value="₹1.20 Cr" />
          <KpiCard label="Fees Collected" value="₹98 L" tone="text-emerald-300" sub="81.6% realized" />
          <KpiCard label="Outstanding Fees" value="₹22 L" tone="text-amber-300" />
          <KpiCard label="Institutional Expenses" value="₹45 L" tone="text-sky-300" />
        </div>
        <ChartCard title="Collections vs Expenses (₹ Lakhs)" subtitle="Aug–Dec institutional cashflow" caption="Illustrative / Simulated">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={FINANCE_TREND_SERIES}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94A3B8' }} />
              <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} />
              <Tooltip contentStyle={{ background: '#0E1326', border: '1px solid #334155', fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="collections" name="Collections (₹L)" fill="#7C3AED" radius={[6, 6, 0, 0]} />
              <Bar dataKey="expenses" name="Expenses (₹L)" fill="#2563EB" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        {current === 'Department Budgets' ? (
          <SortableTable
            rows={dataset.budgets}
            rowKey={(b) => b.id}
            columns={[
              { key: 'dept', label: 'Department', sortValue: (b) => b.department, render: (b) => <span className="font-semibold text-white">{b.department}</span> },
              { key: 'cat', label: 'Category', render: (b) => b.category },
              { key: 'alloc', label: 'Allocated', sortValue: (b) => b.allocatedLakhs, render: (b) => `₹${b.allocatedLakhs} L` },
              { key: 'util', label: 'Utilized', sortValue: (b) => b.utilizedLakhs, render: (b) => `₹${b.utilizedLakhs} L (${Math.round((b.utilizedLakhs / b.allocatedLakhs) * 100)}%)` },
              { key: 'st', label: 'Status', render: (b) => <StatusBadge status={b.status} /> },
            ]}
          />
        ) : (
          <SortableTable
            rows={dataset.expenses}
            rowKey={(e) => e.id}
            columns={[
              { key: 'id', label: 'Ref', render: (e) => <span className="font-mono text-purple-200">{e.id}</span> },
              { key: 'title', label: 'Expense', render: (e) => <span className="font-semibold text-white">{e.title}</span> },
              { key: 'cat', label: 'Category', render: (e) => e.category },
              { key: 'amt', label: 'Amount', sortValue: (e) => e.amountLakhs, render: (e) => `₹${e.amountLakhs} L` },
              { key: 'date', label: 'Date', render: (e) => e.date },
              { key: 'st', label: 'Status', render: (e) => <StatusBadge status={e.status} /> },
            ]}
            renderActions={(e) =>
              e.status === 'Pending' ? (
                <button
                  onClick={() =>
                    setConfirmState({
                      open: true,
                      title: `Approve Expense ${e.id}?`,
                      description: `${e.title} — ₹${e.amountLakhs} L`,
                      previousValue: 'Pending',
                      updatedValue: 'Approved',
                      confirmLabel: 'Approve Expense',
                      confirmTone: 'success',
                      onConfirm: (reason) => {
                        onUpdateDataset((prev) => ({
                          ...prev,
                          expenses: prev.expenses.map((x) => (x.id === e.id ? { ...x, status: 'Approved', approvedBy: userName } : x)),
                        }));
                        onAddAudit('Approved expense', e.id, reason);
                        onNotify(`Expense ${e.id} approved.`);
                      },
                    })
                  }
                  className="campus-btn-primary rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                >
                  Approve
                </button>
              ) : null
            }
          />
        )}
        <ConfirmActionModal {...confirmState} onCancel={() => setConfirmState((p) => ({ ...p, open: false }))} onConfirm={(r) => { confirmState.onConfirm(r); setConfirmState((p) => ({ ...p, open: false })); }} />
      </div>
    );
  }

  // ---------- LIBRARY ----------
  if (section === 'Library') {
    const tabs = ['Library Overview', 'Book Catalog', 'Issued Books', 'Returned Books', 'Overdue Books', 'Digital Resources', 'Department-wise Usage', 'Purchase Requests', 'Library Reports'];
    const current = tabs.includes(subTab) ? subTab : tabs[0];
    const books = dataset.libraryBooks.filter((b) => !search || `${b.title} ${b.author} ${b.isbn}`.toLowerCase().includes(search.toLowerCase()));
    return (
      <div className="space-y-5">
        <div className="relative overflow-hidden rounded-2xl border border-white/10">
          <ResilientImage src={CAMPUS_ASSETS.centralLibrary} alt="Central Library" className="h-36 w-full object-cover opacity-55" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#080D1C] via-[#080D1C]/80 to-transparent p-6 flex flex-col justify-end">
            <h2 className="text-xl font-extrabold text-white">Central Library Operations</h2>
            <p className="text-xs text-slate-300">Catalog inventory, issued/overdue tracking, digital resources & purchase approvals.</p>
          </div>
        </div>
        <SubpageTabs tabs={tabs} activeTab={current} onSelect={setSubTab} />
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">
          <KpiCard label="Total Books" value="15,000" />
          <KpiCard label="Available" value="13,200" tone="text-emerald-300" />
          <KpiCard label="Issued" value="1,800" tone="text-sky-300" />
          <KpiCard label="Overdue" value="125" tone="text-rose-300" />
          <KpiCard label="Active Members" value="2,800" tone="text-purple-200" />
        </div>
        <ChartCard title="Books by Category & Monthly Borrowing" caption="Library Analytics">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={LIBRARY_CATEGORY_SERIES}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#94A3B8' }} />
              <YAxis tick={{ fontSize: 10, fill: '#94A3B8' }} />
              <Tooltip contentStyle={{ background: '#0E1326', border: '1px solid #334155', fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="count" name="Total Volumes" fill="#7C3AED" radius={[5, 5, 0, 0]} />
              <Bar dataKey="borrowed" name="Monthly Issues" fill="#10B981" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        {current === 'Purchase Requests' ? (
          <SortableTable
            rows={dataset.libraryPurchases}
            rowKey={(p) => p.id}
            columns={[
              { key: 'title', label: 'Purchase Request', render: (p) => <span className="font-semibold text-white">{p.title}</span> },
              { key: 'dept', label: 'Dept', render: (p) => p.department },
              { key: 'cost', label: 'Est. Cost', render: (p) => `₹${p.estimatedCost.toLocaleString('en-IN')}` },
              { key: 'st', label: 'Status', render: (p) => <StatusBadge status={p.status} /> },
            ]}
            renderActions={(p) =>
              p.status === 'Pending' ? (
                <button
                  onClick={() => {
                    onUpdateDataset((prev) => ({
                      ...prev,
                      libraryPurchases: prev.libraryPurchases.map((item) => (item.id === p.id ? { ...item, status: 'Approved' } : item)),
                    }));
                    onAddAudit('Approved library purchase', p.id, p.title);
                    onNotify(`Approved ${p.id}.`);
                  }}
                  className="campus-btn-primary rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                >
                  Approve
                </button>
              ) : null
            }
          />
        ) : (
          <>
            <DataToolbar search={search} onSearchChange={setSearch} searchPlaceholder="Search title, author, ISBN..." onExportCsv={() => exportToCsv(`${college.slug}-library.csv`, ['ISBN', 'Title', 'Author', 'Category', 'Copies', 'Available', 'Overdue'], books.map((b) => [b.isbn, b.title, b.author, b.category, b.copies, b.available, b.overdue]))} onPrint={() => window.print()} />
            <SortableTable
              rows={books}
              rowKey={(b) => b.id}
              columns={[
                { key: 'title', label: 'Title', sortValue: (b) => b.title, render: (b) => <div><div className="font-semibold text-white">{b.title}</div><div className="text-[10px] text-slate-400">{b.author} · {b.isbn}</div></div> },
                { key: 'cat', label: 'Category', render: (b) => b.category },
                { key: 'av', label: 'Available / Total', sortValue: (b) => b.available, render: (b) => `${b.available}/${b.copies}` },
                { key: 'ov', label: 'Overdue', sortValue: (b) => b.overdue, render: (b) => <span className={b.overdue > 0 ? 'text-rose-300 font-bold' : ''}>{b.overdue}</span> },
                { key: 'st', label: 'Status', render: (b) => <StatusBadge status={b.status} /> },
              ]}
              renderActions={(b) => (
                <button
                  onClick={() => {
                    const next = b.status === 'active' ? 'archived' : 'active';
                    onUpdateDataset((prev) => ({ ...prev, libraryBooks: prev.libraryBooks.map((x) => (x.id === b.id ? { ...x, status: next } : x)) }));
                    onAddAudit(`${next === 'archived' ? 'Archived' : 'Restored'} book`, b.isbn);
                  }}
                  className="rounded-lg border border-white/10 p-1.5 text-amber-300 hover:bg-amber-500/20"
                >
                  {b.status === 'active' ? <Archive className="h-3.5 w-3.5" /> : <RotateCcw className="h-3.5 w-3.5" />}
                </button>
              )}
            />
          </>
        )}
      </div>
    );
  }

  // ---------- HOSTEL ----------
  if (section === 'Hostel') {
    const tabs = ['Hostel Overview', "Boys' Hostel", "Girls' Hostel", 'Room Allocation', 'Occupancy', 'Hostel Attendance', 'Mess Management', 'Maintenance Requests', 'Complaints', 'Hostel Reports'];
    const current = tabs.includes(subTab) ? subTab : tabs[0];
    return (
      <div className="space-y-5">
        <div className="relative overflow-hidden rounded-2xl border border-white/10">
          <ResilientImage src={CAMPUS_ASSETS.hostelBlock} alt="Campus Hostel Block" className="h-40 w-full object-cover opacity-65" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#080D1C] via-[#080D1C]/75 to-transparent p-6 flex flex-col justify-end">
            <h2 className="text-xl font-extrabold text-white">Hostel & Residential Management</h2>
            <p className="text-xs text-slate-300">Occupancy tracking, room allocation, mess management & maintenance resolution.</p>
          </div>
        </div>
        <SubpageTabs tabs={tabs} activeTab={current} onSelect={setSubTab} />
        <div className="grid gap-4 md:grid-cols-2">
          {[
            { name: "Boys' Hostel", occ: 280, cap: 350, color: '#7C3AED' },
            { name: "Girls' Hostel", occ: 225, cap: 250, color: '#EC4899' },
          ].map((h) => (
            <div key={h.name} className="campus-card p-5 space-y-2.5">
              <div className="flex justify-between items-center">
                <h3 className="text-sm font-bold">{h.name}</h3>
                <span className="font-mono-num text-sm font-bold text-white">{h.occ} / {h.cap}</span>
              </div>
              <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
                <div className="h-full rounded-full" style={{ width: `${Math.round((h.occ / h.cap) * 100)}%`, backgroundColor: h.color }} />
              </div>
              <div className="text-[11px] text-[var(--text-muted)]">{Math.round((h.occ / h.cap) * 100)}% occupied · {h.cap - h.occ} beds available</div>
            </div>
          ))}
        </div>
        {current === 'Complaints' || current === 'Maintenance Requests' ? (
          <SortableTable
            rows={dataset.hostelComplaints}
            rowKey={(c) => c.id}
            columns={[
              { key: 'block', label: 'Block', render: (c) => c.block },
              { key: 'cat', label: 'Category', render: (c) => c.category },
              { key: 'sub', label: 'Subject', render: (c) => <span className="font-semibold text-white">{c.subject}</span> },
              { key: 'prio', label: 'Priority', render: (c) => <StatusBadge status={c.priority} /> },
              { key: 'st', label: 'Status', render: (c) => <StatusBadge status={c.status} /> },
            ]}
            renderActions={(c) =>
              c.status !== 'Resolved' ? (
                <button
                  onClick={() => {
                    onUpdateDataset((prev) => ({
                      ...prev,
                      hostelComplaints: prev.hostelComplaints.map((x) => (x.id === c.id ? { ...x, status: 'Resolved' } : x)),
                    }));
                    onAddAudit('Resolved hostel complaint', c.id);
                    onNotify(`Marked ${c.id} resolved.`);
                  }}
                  className="campus-btn-secondary rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                >
                  Resolve
                </button>
              ) : null
            }
          />
        ) : (
          <SortableTable
            rows={dataset.hostelRooms}
            rowKey={(r) => r.id}
            columns={[
              { key: 'room', label: 'Room', render: (r) => <span className="font-mono font-semibold text-purple-200">{r.roomNo}</span> },
              { key: 'block', label: 'Block', render: (r) => r.block },
              { key: 'type', label: 'Type', render: (r) => r.type },
              { key: 'occ', label: 'Occupancy', render: (r) => `${r.occupied}/${r.capacity}` },
              { key: 'warden', label: 'Warden', render: (r) => r.warden },
              { key: 'st', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            ]}
          />
        )}
      </div>
    );
  }

  // ---------- TRANSPORT ----------
  if (section === 'Transport') {
    const tabs = ['Transport Overview', 'Vehicle Management', 'Bus Routes', 'Drivers & Staff', 'Student Bus Allocation', 'Route Timings', 'Vehicle Maintenance', 'Transport Fees', 'Transport Reports'];
    const current = tabs.includes(subTab) ? subTab : tabs[0];
    return (
      <div className="space-y-5">
        <div className="relative overflow-hidden rounded-2xl border border-white/10">
          <ResilientImage src={CAMPUS_ASSETS.transportFleet} alt="Campus Transport Fleet" className="h-40 w-full object-cover opacity-65" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#080D1C] via-[#080D1C]/75 to-transparent p-6 flex flex-col justify-end">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-extrabold text-white">Transport & Fleet Operations</h2>
              <span className="rounded-md border border-sky-400/35 bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold text-sky-200">
                GPS Tracking: Future Integration
              </span>
            </div>
            <p className="text-xs text-slate-300">Vehicle allocation, route occupancy, maintenance spend & driver roster.</p>
          </div>
        </div>
        <SubpageTabs tabs={tabs} activeTab={current} onSelect={setSubTab} />
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">
          <KpiCard label="Total Buses" value="14" />
          <KpiCard label="Active Routes" value="12" tone="text-emerald-300" />
          <KpiCard label="Students Using" value="850" tone="text-sky-300" />
          <KpiCard label="Seat Capacity" value="980" />
          <KpiCard label="In Maintenance" value="2" tone="text-amber-300" />
        </div>
        <ChartCard title="Route-wise Seat Occupancy" caption="Fleet Analytics">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={dataset.transportVehicles}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="routeNo" tick={{ fontSize: 11, fill: '#94A3B8' }} />
              <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} />
              <Tooltip contentStyle={{ background: '#0E1326', border: '1px solid #334155', fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="allocated" name="Allocated" fill="#7C3AED" radius={[5, 5, 0, 0]} />
              <Bar dataKey="capacity" name="Capacity" fill="#334155" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <SortableTable
          rows={dataset.transportVehicles}
          rowKey={(v) => v.id}
          columns={[
            { key: 'rt', label: 'Route', render: (v) => <div><div className="font-semibold text-white">{v.routeNo} · {v.busNo}</div><div className="text-[10px] text-slate-400">{v.routeName}</div></div> },
            { key: 'drv', label: 'Driver', render: (v) => `${v.driver} (${v.driverPhone})` },
            { key: 'dep', label: 'Departure', render: (v) => v.departure },
            { key: 'occ', label: 'Seats', render: (v) => `${v.allocated}/${v.capacity}` },
            { key: 'mnt', label: 'Maint. Cost', render: (v) => `₹${v.maintenanceCost.toLocaleString('en-IN')}` },
            { key: 'st', label: 'Status', render: (v) => <StatusBadge status={v.status} /> },
          ]}
        />
      </div>
    );
  }

  // ---------- PLACEMENTS ----------
  if (section === 'Placements') {
    const tabs = ['Placement Overview', 'Partner Companies', 'Upcoming Placement Drives', 'Eligible Students', 'Student Applications', 'Interview Status', 'Selected Students', 'Internships', 'Training Programs', 'Placement Reports'];
    const current = tabs.includes(subTab) ? subTab : tabs[0];
    return (
      <div className="space-y-5">
        <div>
          <h2 className="text-xl font-extrabold">Placements & Career Cell</h2>
          <p className="text-xs text-[var(--text-muted)]">Recruiter drives, multi-year placement trajectory, eligibility & salary trends.</p>
        </div>
        <SubpageTabs tabs={tabs} activeTab={current} onSelect={setSubTab} />
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          <KpiCard label="Eligible Students" value="500" />
          <KpiCard label="Placed Students" value="382" tone="text-emerald-300" />
          <KpiCard label="Placement Rate" value="76.4%" tone="text-purple-200" />
          <KpiCard label="Average Package" value="₹5.8 LPA" tone="text-sky-300" sub="Highest: ₹36 LPA" />
        </div>
        <ChartCard title="Placement Rate Trend (2022–2026)" caption="Historical Overview">
          <ResponsiveContainer width="100%" height={230}>
            <LineChart data={PLACEMENT_TREND_SERIES}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="year" tick={{ fontSize: 11, fill: '#94A3B8' }} />
              <YAxis domain={[50, 100]} tick={{ fontSize: 11, fill: '#94A3B8' }} />
              <Tooltip contentStyle={{ background: '#0E1326', border: '1px solid #334155', fontSize: 12 }} />
              <Line type="monotone" dataKey="rate" name="Placement Rate %" stroke="#10B981" strokeWidth={2.5} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
        <SortableTable
          rows={dataset.placementDrives}
          rowKey={(d) => d.id}
          columns={[
            { key: 'co', label: 'Company', sortValue: (d) => d.company, render: (d) => <div><div className="font-semibold text-white">{d.company}</div><div className="text-[10px] text-slate-400">{d.role}</div></div> },
            { key: 'pkg', label: 'Package', sortValue: (d) => d.packageLpa, render: (d) => <span className="font-mono font-bold text-emerald-300">₹{d.packageLpa} LPA</span> },
            { key: 'br', label: 'Branches', render: (d) => d.branches },
            { key: 'dt', label: 'Date', render: (d) => d.date },
            { key: 'app', label: 'Applicants', render: (d) => `${d.applicants}/${d.eligible}` },
            { key: 'sel', label: 'Selected', render: (d) => d.selected },
            { key: 'st', label: 'Status', render: (d) => <StatusBadge status={d.status} /> },
          ]}
        />
      </div>
    );
  }

  // ---------- ALUMNI ----------
  if (section === 'Alumni') {
    const tabs = ['Alumni Directory', 'Graduation Batches', 'Alumni Achievements', 'Employment Status', 'Alumni Events', 'Mentorship Programs', 'Contributions', 'Alumni Reports'];
    const current = tabs.includes(subTab) ? subTab : tabs[0];
    return (
      <div className="space-y-5">
        <div>
          <h2 className="text-xl font-extrabold">Alumni Network & Mentorship</h2>
          <p className="text-xs text-[var(--text-muted)]">Directory, graduation cohorts, active mentors & industry representation.</p>
        </div>
        <SubpageTabs tabs={tabs} activeTab={current} onSelect={setSubTab} />
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          <KpiCard label="Registered Alumni" value="4,120" />
          <KpiCard label="Active Mentors" value="284" tone="text-emerald-300" />
          <KpiCard label="Entrepreneurs" value="62" tone="text-purple-200" />
          <KpiCard label="Upcoming Events" value="3" tone="text-sky-300" />
        </div>
        <SortableTable
          rows={dataset.alumni}
          rowKey={(a: AlumniRow) => a.id}
          columns={[
            { key: 'name', label: 'Alumni', sortValue: (a) => a.name, render: (a) => <div><div className="font-semibold text-white">{a.name}</div><div className="text-[10px] text-slate-400">{a.email}</div></div> },
            { key: 'batch', label: 'Batch', sortValue: (a) => a.batch, render: (a) => `${a.batch} · ${a.department}` },
            { key: 'org', label: 'Organization', render: (a) => `${a.roleTitle}, ${a.company}` },
            { key: 'ind', label: 'Industry', render: (a) => a.industry },
            { key: 'm', label: 'Mentor', render: (a) => <StatusBadge status={a.mentorActive ? 'active' : 'inactive'} /> },
          ]}
        />
      </div>
    );
  }

  // ---------- GRIEVANCES ----------
  if (section === 'Grievances') {
    const tabs = ['All Grievances', 'Student Grievances', 'Faculty Grievances', 'Hostel Complaints', 'Administrative Complaints', 'Assigned Cases', 'Escalated Cases', 'Resolved Cases', 'Grievance Reports'];
    const current = tabs.includes(subTab) ? subTab : tabs[0];
    return (
      <div className="space-y-5">
        <div>
          <h2 className="text-xl font-extrabold">Grievances & Resolution Workflow</h2>
          <p className="text-xs text-[var(--text-muted)]">Complainant identities are protected for sensitive cases. Track SLA deadlines & audit trail.</p>
        </div>
        <SubpageTabs tabs={tabs} activeTab={current} onSelect={setSubTab} />
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          <KpiCard label="Submitted" value={grievances.length} />
          <KpiCard label="Under Review" value={grievances.filter((g) => g.status === 'in_review').length} tone="text-amber-300" />
          <KpiCard label="Open Cases" value={grievances.filter((g) => g.status === 'open').length} tone="text-rose-300" />
          <KpiCard label="Resolved" value={grievances.filter((g) => g.status === 'resolved').length} tone="text-emerald-300" />
        </div>
        <SortableTable
          rows={grievances}
          rowKey={(g) => g.grievanceId}
          columns={[
            { key: 'id', label: 'Ticket', render: (g) => <span className="font-mono text-purple-200">{g.grievanceId.slice(0, 12)}</span> },
            { key: 'cat', label: 'Category', render: (g) => g.category },
            { key: 'sub', label: 'Subject', render: (g) => <div><div className="font-semibold text-white">{g.subject}</div><div className="text-[10px] text-slate-400">Protected Identity</div></div> },
            { key: 'dt', label: 'Filed', render: (g) => new Date(g.createdAt).toLocaleDateString() },
            { key: 'st', label: 'Status', render: (g) => <StatusBadge status={g.status} /> },
          ]}
          renderActions={(g) =>
            g.status !== 'resolved' ? (
              <div className="inline-flex gap-1">
                <button onClick={() => { onUpdateGrievanceStatus(g.grievanceId, 'in_review'); onAddAudit('Grievance moved to review', g.grievanceId); }} className="campus-btn-secondary rounded-lg px-2 py-1 text-[10px]">Review</button>
                <button onClick={() => { onUpdateGrievanceStatus(g.grievanceId, 'resolved'); onAddAudit('Resolved grievance', g.grievanceId); }} className="rounded-lg bg-emerald-600/20 border border-emerald-500/40 px-2 py-1 text-[10px] font-semibold text-emerald-300">Resolve</button>
              </div>
            ) : null
          }
        />
      </div>
    );
  }

  // ---------- ANALYTICS ----------
  if (section === 'Analytics') {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold">Unified Institutional Analytics</h2>
            <p className="text-xs text-[var(--text-muted)]">Cross-module reports spanning academics, attendance, finance, placements & operations.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select value={reportPeriod} onChange={(e) => setReportPeriod(e.target.value)} className="campus-input px-3 py-1.5 text-xs">
              {['Daily', 'Weekly', 'Monthly', 'Semester', 'Annual', 'Department-wise'].map((p) => <option key={p} value={p}>{p} Report</option>)}
            </select>
            <button onClick={() => exportToCsv(`${college.slug}-${reportPeriod.toLowerCase()}-report.csv`, ['Month', 'Attendance %', 'Pass Rate %'], ACADEMIC_TREND_SERIES.map((x) => [x.month, x.attendance, x.passRate]))} className="campus-btn-primary rounded-xl px-3.5 py-1.5 text-xs font-semibold">Export CSV</button>
            <button onClick={() => window.print()} className="campus-btn-secondary rounded-xl px-3.5 py-1.5 text-xs font-semibold">Print Report</button>
          </div>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <ChartCard title="Enrollment Growth (2022–2026)" caption="Line Chart">
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={ENROLLMENT_GROWTH_SERIES}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="year" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} />
                <Tooltip contentStyle={{ background: '#0E1326', border: '1px solid #334155', fontSize: 12 }} />
                <Line type="monotone" dataKey="students" name="Total Students" stroke="#7C3AED" strokeWidth={2.5} />
                <Line type="monotone" dataKey="admissions" name="Annual Admissions" stroke="#2563EB" strokeWidth={2.5} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>
          <ChartCard title="Academic Performance & Attendance Trend" caption="Area Chart">
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={ACADEMIC_TREND_SERIES}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                <YAxis domain={[70, 100]} tick={{ fontSize: 11, fill: '#94A3B8' }} />
                <Tooltip contentStyle={{ background: '#0E1326', border: '1px solid #334155', fontSize: 12 }} />
                <Area type="monotone" dataKey="attendance" stroke="#7C3AED" fill="#7C3AED" fillOpacity={0.22} />
                <Area type="monotone" dataKey="passRate" stroke="#10B981" fill="#10B981" fillOpacity={0.18} />
              </AreaChart>
            </ResponsiveContainer>
          </ChartCard>
          <ChartCard title="Income vs Expenses (₹L)" caption="Grouped Bar">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={FINANCE_TREND_SERIES}>
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94A3B8' }} />
                <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} />
                <Tooltip contentStyle={{ background: '#0E1326', border: '1px solid #334155', fontSize: 12 }} />
                <Bar dataKey="collections" fill="#10B981" radius={[5, 5, 0, 0]} />
                <Bar dataKey="expenses" fill="#F59E0B" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
          <ChartCard title="Library Usage Area" caption="Area Chart">
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={LIBRARY_CATEGORY_SERIES}>
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#94A3B8' }} />
                <YAxis tick={{ fontSize: 10, fill: '#94A3B8' }} />
                <Tooltip contentStyle={{ background: '#0E1326', border: '1px solid #334155', fontSize: 12 }} />
                <Area type="monotone" dataKey="borrowed" stroke="#2563EB" fill="#2563EB" fillOpacity={0.28} />
              </AreaChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>
      </div>
    );
  }

  // ---------- CAMPUS INTELLIGENCE ----------
  if (section === 'Campus Intelligence') {
    const atRiskCount = students.filter((s) => s.attendancePct < dataset.settings.minAttendancePct).length;
    const pendingApprovals = dataset.approvals.filter((a) => a.status === 'pending').length;
    const unresolvedConflicts = dataset.timetableConflicts.filter((t) => !t.resolved).length;
    return (
      <div className="space-y-5">
        <div className="campus-card-glow p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-300"><Brain className="h-4 w-4" /> Academic Intelligence & Decision Support</div>
            <h2 className="mt-1 text-2xl font-extrabold text-white">Campus Intelligence</h2>
            <p className="mt-1 text-xs text-slate-300">Decision support only — never used for automatic disciplinary actions, grading, or student penalties.</p>
          </div>
          <button onClick={onOpenAi} className="campus-btn-primary rounded-xl px-4 py-2 text-xs font-semibold">Ask Campus AI →</button>
        </div>
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          <KpiCard label="Attendance Risk" value={`${atRiskCount} students`} tone="text-rose-300" sub="Below required threshold" />
          <KpiCard label="Academic Watch" value="3 subjects" tone="text-amber-300" sub="HOD review suggested" />
          <KpiCard label="Timetable Conflicts" value={`${unresolvedConflicts} open`} tone="text-sky-300" sub="Auto-detected clashes" />
          <KpiCard label="Pending Approvals" value={`${pendingApprovals} requests`} tone="text-purple-200" sub="Awaiting review" />
        </div>
        <div className="campus-card p-5 space-y-3">
          <h3 className="text-sm font-bold">10 Intelligence Modules — Recommended Interventions</h3>
          <div className="grid gap-2.5 md:grid-cols-2 text-xs">
            {[
              '1. Student attendance risk detection & mentor referral suggestions',
              '2. Academic performance monitoring vs prior semester baseline',
              '3. Backlog trend analysis (Mechanical: 41 backlogs flagged)',
              '4. Faculty workload balancing across ECE & Mechanical',
              '5. Department performance comparison matrix',
              '6. Automated timetable conflict detection',
              '7. Placement readiness & CGPA cutoff insights',
              '8. Institutional executive report summarization',
              '9. Administrative approval backlog forecasting',
              '10. Suggested non-punitive intervention checklists',
            ].map((mod) => (
              <div key={mod} className="rounded-xl border border-white/10 bg-[#080D1C] p-3 text-slate-200">{mod}</div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ---------- APPROVALS ----------
  if (section === 'Approvals') {
    const filtered = dataset.approvals.filter((a) => {
      if (statusFilter !== 'All' && a.status !== statusFilter.toLowerCase()) return false;
      if (deptFilter !== 'All' && a.department !== deptFilter) return false;
      if (search && !`${a.requestId} ${a.title} ${a.submittedBy} ${a.type}`.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });

    const decide = (item: ApprovalWorkflowItem, decision: 'approved' | 'rejected' | 'referred') => {
      setConfirmState({
        open: true,
        title: `${decision.toUpperCase()} · ${item.requestId}`,
        description: `${item.title} submitted by ${item.submittedBy}.`,
        previousValue: item.previousValue,
        updatedValue: decision === 'approved' ? item.updatedValue : `${item.previousValue} (${decision})`,
        confirmLabel: decision === 'approved' ? 'Approve Request' : decision === 'rejected' ? 'Reject Request' : 'Refer to Dept',
        confirmTone: decision === 'approved' ? 'success' : decision === 'rejected' ? 'danger' : 'primary',
        onConfirm: (reason) => {
          onUpdateDataset((prev) => ({
            ...prev,
            approvals: prev.approvals.map((a) =>
              a.requestId === item.requestId
                ? {
                    ...a,
                    status: decision,
                    auditHistory: [
                      ...a.auditHistory,
                      {
                        id: `ah_${Date.now()}`,
                        actor: userName,
                        role: activeRole,
                        action: `Marked ${decision}`,
                        reason,
                        previousValue: item.previousValue,
                        updatedValue: item.updatedValue,
                        timestamp: new Date().toISOString(),
                      },
                    ],
                  }
                : a
            ),
          }));
          onAddAudit(`Approval ${decision}`, item.requestId, reason);
          onNotify(`Request ${item.requestId} ${decision}.`);
        },
      });
    };

    return (
      <div className="space-y-5">
        <div>
          <h2 className="text-xl font-extrabold">Centralized Approval Inbox</h2>
          <p className="text-xs text-[var(--text-muted)]">Every sensitive academic, attendance, exam, and financial change records reason, previous/updated values & immutable history.</p>
        </div>
        <DataToolbar search={search} onSearchChange={setSearch} statusFilter={statusFilter} onStatusFilterChange={setStatusFilter} statuses={['Pending', 'Approved', 'Rejected', 'Referred']} onExportCsv={() => exportToCsv(`${college.slug}-approvals.csv`, ['ID', 'Type', 'Title', 'Submitted By', 'Prev', 'Updated', 'Status'], filtered.map((a) => [a.requestId, a.type, a.title, a.submittedBy, a.previousValue, a.updatedValue, a.status]))} />
        <SortableTable
          rows={filtered}
          rowKey={(a) => a.requestId}
          columns={[
            { key: 'id', label: 'Request ID', render: (a) => <span className="font-mono text-purple-200">{a.requestId}</span> },
            { key: 'title', label: 'Request', render: (a) => <div><div className="font-semibold text-white">{a.title}</div><div className="text-[10px] text-slate-400">{a.type} · {a.submittedBy} ({a.department})</div></div> },
            { key: 'prio', label: 'Priority', render: (a) => <StatusBadge status={a.priority} /> },
            { key: 'dt', label: 'Date', sortValue: (a) => a.date, render: (a) => a.date },
            { key: 'st', label: 'Status', render: (a) => <StatusBadge status={a.status} /> },
          ]}
          renderActions={(a) => (
            <div className="inline-flex gap-1">
              <button onClick={() => setInspectApproval(a)} className="campus-btn-secondary rounded-lg px-2 py-1 text-[10px]">Inspect</button>
              {a.status === 'pending' && (
                <>
                  <button onClick={() => decide(a, 'approved')} className="rounded-lg bg-emerald-600/20 border border-emerald-500/40 p-1.5 text-emerald-300"><CheckCircle2 className="h-3.5 w-3.5" /></button>
                  <button onClick={() => decide(a, 'rejected')} className="rounded-lg bg-rose-600/20 border border-rose-500/40 p-1.5 text-rose-300"><XCircle className="h-3.5 w-3.5" /></button>
                </>
              )}
            </div>
          )}
        />
        <DetailDrawer open={Boolean(inspectApproval)} title={inspectApproval?.requestId || ''} subtitle={inspectApproval?.title} onClose={() => setInspectApproval(null)} auditHistory={inspectApproval?.auditHistory}>
          {inspectApproval && (
            <div className="space-y-4 text-xs">
              <div className="rounded-xl border border-white/10 bg-[#080D1C] p-4 space-y-2">
                <div><span className="text-slate-500">Submitted By:</span> <strong className="text-white">{inspectApproval.submittedBy} ({inspectApproval.submittedByRole})</strong></div>
                <div><span className="text-slate-500">Justification:</span> <p className="mt-1 text-slate-200">{inspectApproval.justification}</p></div>
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10">
                  <div><div className="text-[10px] uppercase text-slate-500">Previous</div><div className="font-mono text-slate-300">{inspectApproval.previousValue}</div></div>
                  <div><div className="text-[10px] uppercase text-slate-500">Requested</div><div className="font-mono text-emerald-300">{inspectApproval.updatedValue}</div></div>
                </div>
              </div>
              {inspectApproval.status === 'pending' && (
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => { setInspectApproval(null); decide(inspectApproval, 'approved'); }} className="campus-btn-primary rounded-xl px-4 py-2 text-xs font-semibold">Approve</button>
                  <button onClick={() => { setInspectApproval(null); decide(inspectApproval, 'referred'); }} className="campus-btn-secondary rounded-xl px-4 py-2 text-xs font-semibold">Refer Back</button>
                  <button onClick={() => { setInspectApproval(null); decide(inspectApproval, 'rejected'); }} className="rounded-xl bg-rose-600/80 px-4 py-2 text-xs font-semibold text-white">Reject</button>
                </div>
              )}
            </div>
          )}
        </DetailDrawer>
        <ConfirmActionModal {...confirmState} onCancel={() => setConfirmState((p) => ({ ...p, open: false }))} onConfirm={(r) => { confirmState.onConfirm(r); setConfirmState((p) => ({ ...p, open: false })); }} />
      </div>
    );
  }

  // ---------- PRIVACY CENTER ----------
  if (section === 'Privacy Center') {
    const tabs = ['Data Access Overview', 'Role Permission Matrix', 'Support Access Requests', 'Active Temporary Access', 'Security Activity', 'Data Export Requests', 'Privacy Preferences', 'Data Retention Settings', 'Access Audit Logs'];
    const current = tabs.includes(subTab) ? subTab : tabs[0];
    return (
      <div className="space-y-5">
        <div>
          <h2 className="text-xl font-extrabold">College Privacy Center</h2>
          <p className="text-xs text-[var(--text-muted)]">Tenant security cannot be arbitrarily disabled. Platform support access is scoped, expiring, and revocable.</p>
        </div>
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">
          {[
            { l: 'Tenant Isolation', v: 'Configured' },
            { l: 'Private Student Data', v: 'Restricted' },
            { l: 'External Support Access', v: 'Requires Approval' },
            { l: 'Role Permissions', v: 'Role-Based' },
            { l: 'Audit Logging', v: 'Activity Recorded' },
          ].map((x) => (
            <div key={x.l} className="campus-card p-3.5 text-center">
              <ShieldCheck className="mx-auto mb-1.5 h-4 w-4 text-emerald-400" />
              <div className="text-[11px] font-semibold text-white">{x.l}</div>
              <div className="text-[10px] text-emerald-300 mt-0.5">{x.v}</div>
            </div>
          ))}
        </div>
        <SubpageTabs tabs={tabs} activeTab={current} onSelect={setSubTab} />
        {current === 'Role Permission Matrix' ? (
          <div className="campus-card overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="border-b border-[var(--border-card)] bg-[#0A1022]/80 text-slate-400 uppercase">
                <tr>
                  <th className="px-4 py-3">Module</th>
                  {(['management', 'principal', 'admin', 'hod', 'faculty', 'student'] as PortalRole[]).map((r) => <th key={r} className="px-3 py-3 capitalize">{r}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-card)]/60">
                {PERMISSION_MATRIX_ROWS.map((row) => (
                  <tr key={row.module}>
                    <td className="px-4 py-2.5 font-semibold text-white">{row.label}</td>
                    {(['management', 'principal', 'admin', 'hod', 'faculty', 'student'] as PortalRole[]).map((role) => {
                      const acts = ROLE_PERMISSION_MATRIX[role]?.[row.module] || [];
                      return (
                        <td key={role} className="px-3 py-2.5 text-slate-300">
                          {acts.length > 0 ? acts.slice(0, 3).join(', ') + (acts.length > 3 ? ` +${acts.length - 3}` : '') : <span className="text-slate-600">—</span>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : current === 'Access Audit Logs' || current === 'Security Activity' ? (
          <SortableTable
            rows={auditLogs}
            rowKey={(l) => l.logId}
            columns={[
              { key: 'time', label: 'Timestamp', render: (l) => new Date(l.createdAt).toLocaleString() },
              { key: 'actor', label: 'Actor', render: (l) => <span className="font-semibold text-white">{l.actor}</span> },
              { key: 'act', label: 'Action', render: (l) => l.action },
              { key: 'tgt', label: 'Target', render: (l) => <span className="font-mono text-purple-200">{l.target}</span> },
            ]}
          />
        ) : (
          <SortableTable
            rows={collegeAccessReqs}
            rowKey={(r) => r.requestId}
            emptyTitle="No pending support access requests"
            emptyDescription="External CampusOS support cannot read private institutional data without an approved request here."
            columns={[
              { key: 'req', label: 'Scope', render: (r) => <span className="font-semibold text-white capitalize">{r.scope}</span> },
              { key: 'by', label: 'Requested By', render: (r) => r.requestedByName },
              { key: 'rsn', label: 'Reason', render: (r) => r.reason },
              { key: 'exp', label: 'Expires', render: (r) => new Date(r.expiresAt).toLocaleString() },
              { key: 'st', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            ]}
            renderActions={(r) => (
              <div className="inline-flex gap-1">
                {r.status === 'pending' && (
                  <>
                    <button onClick={() => onDecideAccessRequest(r.requestId, 'approved')} className="rounded-lg bg-emerald-600/20 border border-emerald-500/40 px-2 py-1 text-[10px] font-semibold text-emerald-300">Approve</button>
                    <button onClick={() => onDecideAccessRequest(r.requestId, 'denied')} className="rounded-lg bg-rose-600/20 border border-rose-500/40 px-2 py-1 text-[10px] font-semibold text-rose-300">Deny</button>
                  </>
                )}
                {r.status === 'approved' && (
                  <button onClick={() => onDecideAccessRequest(r.requestId, 'revoked')} className="rounded-lg bg-rose-600/20 border border-rose-500/40 px-2 py-1 text-[10px] font-semibold text-rose-300">Revoke</button>
                )}
              </div>
            )}
          />
        )}
      </div>
    );
  }

  // ---------- SETTINGS (+ Management-Only Principal Account Governance) ----------
  const s = dataset.settings;
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-extrabold">Institutional Settings & Governance</h2>
        <p className="text-xs text-[var(--text-muted)]">Academic rules, notification preferences, retention policy & Principal appointment controls.</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="campus-card p-5 space-y-3 text-xs">
          <h3 className="text-sm font-bold">Academic & Attendance Rules</h3>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="text-slate-400">Academic Year</label><select value={s.academicYear} onChange={(e) => onUpdateDataset((p) => ({ ...p, settings: { ...p.settings, academicYear: e.target.value } }))} className="campus-input mt-1 w-full p-2 text-xs"><option value="2026-27">2026-27</option><option value="2025-26">2025-26</option></select></div>
            <div><label className="text-slate-400">Min Attendance (%)</label><input type="number" min={50} max={95} value={s.minAttendancePct} onChange={(e) => onUpdateDataset((p) => ({ ...p, settings: { ...p.settings, minAttendancePct: Number(e.target.value) } }))} className="campus-input mt-1 w-full p-2 text-xs" /></div>
            <div><label className="text-slate-400">Retention Years</label><input type="number" min={3} max={25} value={s.retentionYears} onChange={(e) => onUpdateDataset((p) => ({ ...p, settings: { ...p.settings, retentionYears: Number(e.target.value) } }))} className="campus-input mt-1 w-full p-2 text-xs" /></div>
            <div><label className="text-slate-400">Language</label><select value={s.language} onChange={(e) => onUpdateDataset((p) => ({ ...p, settings: { ...p.settings, language: e.target.value as 'English' | 'Telugu' | 'Hindi' } }))} className="campus-input mt-1 w-full p-2 text-xs"><option>English</option><option>Telugu</option><option>Hindi</option></select></div>
          </div>
          <label className="flex items-center gap-2 pt-1 text-slate-300"><input type="checkbox" checked={s.requireReasonForApproval} onChange={(e) => onUpdateDataset((p) => ({ ...p, settings: { ...p.settings, requireReasonForApproval: e.target.checked } }))} /> Require mandatory reason for sensitive approvals</label>
          <label className="flex items-center gap-2 text-slate-300"><input type="checkbox" checked={s.notifyOnShortage} onChange={(e) => onUpdateDataset((p) => ({ ...p, settings: { ...p.settings, notifyOnShortage: e.target.checked } }))} /> Alert on attendance shortages automatically</label>
          <button onClick={() => { onAddAudit('Updated institutional settings', college.slug); onNotify('Settings saved.'); }} className="campus-btn-primary rounded-xl px-4 py-2 text-xs font-semibold">Save Preferences</button>
        </div>

        {/* Management-Only Principal Appointment Panel */}
        <div className="campus-card p-5 space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                {canManagePrincipal ? <ShieldCheck className="h-4 w-4 text-emerald-400" /> : <Lock className="h-4 w-4 text-amber-400" />}
                Principal Account Governance
              </h3>
              <p className="text-[11px] text-[var(--text-muted)]">
                {canManagePrincipal
                  ? 'Management may appoint, replace, or deactivate Principal accounts.'
                  : 'Read-only for Principals. Only College Management may appoint, replace, or deactivate Principal accounts.'}
              </p>
            </div>
            {canManagePrincipal && (
              <button onClick={() => setAddPrincipalOpen(true)} className="campus-btn-primary inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold">
                <UserPlus className="h-3.5 w-3.5" /> Appoint
              </button>
            )}
          </div>
          {!canManagePrincipal && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-200">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>Principals cannot elevate their own permissions or modify Principal assignments.</span>
            </div>
          )}
          <div className="space-y-2">
            {dataset.principalAccounts.map((acc: PrincipalAccountRecord) => (
              <div key={acc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#080D1C] p-3">
                <div>
                  <div className="font-semibold text-white">{acc.fullName}</div>
                  <div className="font-mono text-[10px] text-slate-400">{acc.email} · Since {acc.effectiveFrom}</div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={acc.status} />
                  {canManagePrincipal && acc.status === 'active' && (
                    <button
                      onClick={() =>
                        setConfirmState({
                          open: true,
                          title: `Deactivate ${acc.fullName}?`,
                          description: 'Revokes active Principal access while keeping the historical tenure audit log.',
                          previousValue: 'active',
                          updatedValue: 'deactivated',
                          confirmLabel: 'Deactivate Principal',
                          confirmTone: 'danger',
                          onConfirm: (reason) => {
                            onUpdateDataset((prev) => ({
                              ...prev,
                              principalAccounts: prev.principalAccounts.map((x) =>
                                x.id === acc.id ? { ...x, status: 'deactivated', reason } : x
                              ),
                            }));
                            onAddAudit('Deactivated principal account', acc.email, reason);
                            onNotify(`Deactivated ${acc.email}.`);
                          },
                        })
                      }
                      className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-[10px] font-semibold text-rose-300"
                    >
                      Deactivate
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <DetailDrawer open={addPrincipalOpen} title="Appoint / Replace Principal" subtitle="Authorized Management Action" onClose={() => setAddPrincipalOpen(false)}>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!newPrincipalForm.fullName.trim() || !newPrincipalForm.email.trim()) return;
            const newAcc: PrincipalAccountRecord = {
              id: `PRN-${Date.now()}`,
              fullName: newPrincipalForm.fullName.trim(),
              email: newPrincipalForm.email.trim().toLowerCase(),
              designation: newPrincipalForm.designation,
              appointedBy: userName,
              effectiveFrom: new Date().toISOString().slice(0, 10),
              status: 'active',
              auditHistory: [{ id: `pa_${Date.now()}`, actor: userName, role: activeRole, action: 'Appointed new Principal', timestamp: new Date().toISOString() }],
            };
            onUpdateDataset((prev) => ({
              ...prev,
              principalAccounts: [newAcc, ...prev.principalAccounts.map((x) => (x.status === 'active' ? { ...x, status: 'replaced' as const } : x))],
            }));
            onAddAudit('Appointed new Principal', newAcc.email, 'Management board resolution');
            onNotify(`Appointed ${newAcc.fullName}.`);
            setAddPrincipalOpen(false);
          }}
        >
          <div><label className="text-[11px] font-semibold text-slate-300">Full Name *</label><input required value={newPrincipalForm.fullName} onChange={(e) => setNewPrincipalForm((p) => ({ ...p, fullName: e.target.value }))} className="campus-input mt-1 w-full p-2 text-xs" /></div>
          <div><label className="text-[11px] font-semibold text-slate-300">Email *</label><input required type="email" value={newPrincipalForm.email} onChange={(e) => setNewPrincipalForm((p) => ({ ...p, email: e.target.value }))} className="campus-input mt-1 w-full p-2 text-xs" /></div>
          <button type="submit" className="campus-btn-primary w-full rounded-xl py-2 text-xs font-semibold">Appoint Principal</button>
        </form>
      </DetailDrawer>
      <ConfirmActionModal {...confirmState} onCancel={() => setConfirmState((p) => ({ ...p, open: false }))} onConfirm={(r) => { confirmState.onConfirm(r); setConfirmState((p) => ({ ...p, open: false })); }} />
    </div>
  );
}
