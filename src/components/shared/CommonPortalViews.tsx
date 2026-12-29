import React, { useState } from 'react';
import {
  Activity,
  Bell,
  Calendar as CalendarIcon,
  HelpCircle,
  Lock,
  MessageSquare,
  Moon,
  Settings,
  Sun,
  User,
} from 'lucide-react';
import {
  AttendanceRecord,
  AuditLogRecord,
  AuthMode,
  CollegeSummary,
  CommonScreenId,
  FacultyRecord,
  NoticeRecord,
  PortalRole,
  StudentRecord,
} from '../../types/campus';
import { CampusAiAssistant } from '../ai/CampusAiAssistant';
import { SearchGroundingHub } from '../ai/SearchGroundingHub';
import { GeminiLiveVoice } from '../ai/GeminiLiveVoice';
import { CampusMapsModule } from '../maps/CampusMapsModule';
import { CampusIntelligenceView } from '../ai/CampusIntelligenceView';
import { CollegeAiSettingsView } from '../ai/CollegeAiSettings';
import { AiDocumentStudio } from '../ai/AiDocumentStudio';
import { CrossTenantProofLab } from '../security/CrossTenantProofLab';
import { SimulatorsHub } from '../simulators/SimulatorsHub';

interface CommonPortalViewsProps {
  screen: CommonScreenId;
  authMode: AuthMode;
  activeRole: PortalRole;
  userName: string;
  userEmail: string;
  collegeId?: string;
  collegeLabel: string;
  isSrec?: boolean;
  isDark: boolean;
  notices: NoticeRecord[];
  auditLogs: AuditLogRecord[];
  anonymizedMetrics: {
    studentCount: number;
    facultyCount: number;
    attendanceAvg: number;
    pendingApprovals: number;
    atRiskCount?: number;
  };
  onToggleTheme: () => void;
  onNavigateCommon?: (screen: CommonScreenId) => void;
  onPublishNotice?: (notice: Omit<NoticeRecord, 'noticeId' | 'createdAt'>) => void;
  college?: CollegeSummary;
  students?: StudentRecord[];
  faculty?: FacultyRecord[];
  attendance?: AttendanceRecord[];
}

export function CommonPortalViews({
  screen,
  authMode,
  activeRole,
  userName,
  userEmail,
  collegeId = 'srec-demo',
  collegeLabel,
  isSrec = false,
  isDark,
  notices,
  auditLogs,
  anonymizedMetrics,
  onToggleTheme,
  onNavigateCommon,
  onPublishNotice,
  college,
  students = [],
  faculty = [],
  attendance = [],
}: CommonPortalViewsProps) {
  const msgStorageKey = `campusos_messages_v1_${collegeId}`;
  const [msgText, setMsgText] = useState('');
  const [messages, setMessages] = useState<{ id: number; from: string; text: string; time: string }[]>(() => {
    try {
      const raw = window.localStorage.getItem(msgStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return [
      { id: 1, from: 'Principal Office', text: 'Please review the updated exam schedule before Friday.', time: '10:15 AM' },
      { id: 2, from: 'Academic Coordinator', text: 'Attendance registers for this week are synced.', time: 'Yesterday' },
    ];
  });
  React.useEffect(() => {
    try {
      window.localStorage.setItem(msgStorageKey, JSON.stringify(messages.slice(-50)));
    } catch {
      // Ignore quota errors
    }
  }, [msgStorageKey, messages]);

  if (screen === 'ai_assistant') {
    return (
      <CampusAiAssistant
        authMode={authMode}
        activeRole={activeRole}
        collegeId={collegeId}
        collegeLabel={collegeLabel}
        currentPage="AI Assistant"
        anonymizedMetrics={anonymizedMetrics}
        onOpenSearchHub={onNavigateCommon ? () => onNavigateCommon('search_hub') : undefined}
        onOpenVoiceStudio={onNavigateCommon ? () => onNavigateCommon('voice_studio') : undefined}
      />
    );
  }

  if (screen === 'search_hub') {
    return (
      <SearchGroundingHub
        authMode={authMode}
        activeRole={activeRole}
        collegeLabel={collegeLabel}
      />
    );
  }

  if (screen === 'voice_studio') {
    return (
      <GeminiLiveVoice
        activeRole={activeRole}
        collegeLabel={collegeLabel}
        defaultMode={
          activeRole === 'principal' || activeRole === 'management' || activeRole === 'vice_principal'
            ? 'leadership'
            : activeRole === 'placement_officer'
              ? 'interview'
              : 'tutor'
        }
      />
    );
  }

  if (screen === 'campus_maps') {
    return (
      <CampusMapsModule
        authMode={authMode}
        activeRole={activeRole}
        collegeId={collegeId}
        collegeName={collegeLabel}
        isSrec={isSrec || collegeId.includes('srec')}
        canManageMarkers={['admin', 'principal', 'management', 'transport_manager', 'super_admin'].includes(activeRole)}
      />
    );
  }

  if (screen === 'ai_intelligence') {
    return (
      <CampusIntelligenceView
        authMode={authMode}
        activeRole={activeRole}
        collegeId={collegeId}
        collegeLabel={collegeLabel}
        students={students}
        attendance={attendance}
        anonymizedMetrics={anonymizedMetrics}
      />
    );
  }

  if (screen === 'ai_docs') {
    return (
      <AiDocumentStudio
        authMode={authMode}
        activeRole={activeRole}
        userName={userName}
        collegeId={collegeId}
        collegeLabel={collegeLabel}
        anonymizedMetrics={anonymizedMetrics}
        onPublishApprovedNotice={onPublishNotice}
      />
    );
  }

  if (screen === 'security_proof') {
    return (
      <CrossTenantProofLab
        authMode={authMode}
        activeRole={activeRole}
        sourceCollegeId={collegeId}
        sourceCollegeName={collegeLabel}
      />
    );
  }

  if (screen === 'simulators_hub') {
    const fallbackCollege: CollegeSummary = college || {
      collegeId,
      name: collegeLabel,
      slug: collegeId.replace(/-demo$/, '') || 'srec',
      type: 'Engineering',
      location: 'Andhra Pradesh',
      officialEmail: 'info@campusos.invalid',
      affiliation: 'AICTE / University',
      status: 'active',
      plan: 'trial',
      primaryColor: '#7C3AED',
      templateId: 'neon-modern',
      studentCount: students.length,
      facultyCount: faculty.length,
      departmentCount: 6,
      attendanceAvg: anonymizedMetrics.attendanceAvg,
      isDemo: authMode !== 'real',
      createdByUid: 'demo',
      createdAt: '',
      updatedAt: '',
      modules: [],
    };
    return (
      <SimulatorsHub
        authMode={authMode}
        activeRole={activeRole}
        college={fallbackCollege}
        students={students}
        faculty={faculty}
      />
    );
  }

  if (screen === 'ai_settings') {
    return (
      <CollegeAiSettingsView
        authMode={authMode}
        collegeId={collegeId}
        collegeLabel={collegeLabel}
      />
    );
  }

  if (screen === 'profile') {
    return (
      <div className="campus-card p-6 max-w-2xl">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#7C3AED]/25 text-[#C084FC]">
            <User className="h-8 w-8" />
          </div>
          <div>
            <h2 className="text-xl font-bold">{userName}</h2>
            <p className="text-sm text-[var(--text-muted)]">{userEmail || 'demo.user@campusos.invalid'}</p>
            <p className="mt-1 text-xs text-[#C084FC]">
              Role: <strong className="uppercase">{activeRole}</strong> · Mode: <strong className="uppercase">{authMode}</strong>
            </p>
          </div>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 text-sm">
          <div className="rounded-xl bg-[var(--bg-surface-elevated)] p-3.5">
            <div className="text-xs text-[var(--text-muted)]">Institution</div>
            <div className="mt-1 font-semibold">{collegeLabel}</div>
          </div>
          <div className="rounded-xl bg-[var(--bg-surface-elevated)] p-3.5">
            <div className="text-xs text-[var(--text-muted)]">Role Escalation Protection</div>
            <div className="mt-1 font-semibold text-[#10B981]">Enforced by Rules</div>
          </div>
        </div>
      </div>
    );
  }

  if (screen === 'notifications') {
    return (
      <div className="campus-card p-6 space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Bell className="h-5 w-5 text-[#A855F7]" /> Notifications &amp; Alerts
        </h2>
        {notices.map((n) => (
          <div key={n.noticeId} className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] p-4">
            <div className="flex items-center justify-between text-sm font-bold">
              <span>{n.title}</span>
              <span className="text-xs font-normal text-[#C084FC]">{n.category}</span>
            </div>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">{n.body}</p>
          </div>
        ))}
      </div>
    );
  }

  if (screen === 'messages') {
    return (
      <div className="campus-card p-6 space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <MessageSquare className="h-5 w-5 text-[#A855F7]" /> Internal Messages
        </h2>
        <div className="space-y-2.5">
          {messages.map((m) => (
            <div key={m.id} className="rounded-xl bg-[var(--bg-surface-elevated)] p-3.5">
              <div className="flex justify-between text-xs font-bold">
                <span>{m.from}</span>
                <span className="text-[var(--text-muted)]">{m.time}</span>
              </div>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">{m.text}</p>
            </div>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!msgText.trim()) return;
            setMessages((prev) => [...prev, { id: Date.now(), from: userName, text: msgText.trim(), time: 'Just now' }]);
            setMsgText('');
          }}
          className="flex gap-2"
        >
          <input value={msgText} onChange={(e) => setMsgText(e.target.value)} placeholder="Write internal message..." className="campus-input flex-1 px-4 py-2 text-sm" />
          <button type="submit" className="campus-btn-primary rounded-xl px-5 py-2 text-sm font-semibold">Send</button>
        </form>
      </div>
    );
  }

  if (screen === 'calendar') {
    return (
      <div className="campus-card p-6 space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <CalendarIcon className="h-5 w-5 text-[#A855F7]" /> Academic Calendar
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { date: 'Oct 10 – Oct 18', title: 'Mid-Semester Internal Exams', tag: 'Exams' },
            { date: 'Oct 24 – Oct 25', title: 'Campus Tech Fest 2026', tag: 'Events' },
            { date: 'Nov 04', title: 'Mock Placement Drive', tag: 'Career' },
            { date: 'Nov 15', title: 'Faculty Academic Audit', tag: 'Compliance' },
            { date: 'Dec 01', title: 'Semester Final Exams Begin', tag: 'Exams' },
          ].map((ev) => (
            <div key={ev.title} className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] p-4">
              <div className="font-mono-num text-xs font-semibold text-[#C084FC]">{ev.date}</div>
              <div className="mt-1 text-sm font-bold">{ev.title}</div>
              <div className="mt-1 text-xs text-[var(--text-muted)]">{ev.tag}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (screen === 'security_settings') {
    return (
      <div className="campus-card p-6 space-y-4 max-w-2xl">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Lock className="h-5 w-5 text-[#10B981]" /> Security &amp; Privacy Settings
        </h2>
        <div className="space-y-3 text-sm">
          <div className="rounded-xl bg-[var(--bg-surface-elevated)] p-4">
            <div className="font-semibold">Password &amp; MFA</div>
            <p className="mt-1 text-xs text-[var(--text-muted)]">Google Sign-In MFA is enforced by Google. Enable two-step verification inside your identity provider account for maximum protection.</p>
          </div>
          <div className="rounded-xl bg-[var(--bg-surface-elevated)] p-4">
            <div className="font-semibold">Active Tenant Session Isolation</div>
            <p className="mt-1 text-xs text-[var(--text-muted)]">Your session cannot cross into another college tenant or escalate role permissions.</p>
          </div>
        </div>
      </div>
    );
  }

  if (screen === 'activity_history') {
    return (
      <div className="campus-card p-6 space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Activity className="h-5 w-5 text-[#A855F7]" /> Activity History &amp; Audit Trail
        </h2>
        <div className="divide-y divide-[var(--border-card)]">
          {auditLogs.map((l) => (
            <div key={l.logId} className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs">
              <div>
                <span className="font-bold text-[var(--text-primary)]">{l.actor}</span> —{' '}
                <span className="text-[var(--text-secondary)]">{l.action}</span>
              </div>
              <span className="font-mono-num text-[var(--text-muted)]">{l.target}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (screen === 'settings') {
    return (
      <div className="campus-card p-6 max-w-2xl space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Settings className="h-5 w-5 text-[#A855F7]" /> User Preferences
        </h2>
        <div className="flex items-center justify-between rounded-xl bg-[var(--bg-surface-elevated)] p-4">
          <div>
            <div className="text-sm font-semibold">Appearance Mode</div>
            <div className="text-xs text-[var(--text-muted)]">Switch cleanly between futuristic dark and light mode</div>
          </div>
          <button
            onClick={onToggleTheme}
            className="campus-btn-secondary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            {isDark ? 'Switch to Light' : 'Switch to Dark'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="campus-card p-6 max-w-2xl space-y-3">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <HelpCircle className="h-5 w-5 text-[#A855F7]" /> Help &amp; Support
      </h2>
      <p className="text-sm text-[var(--text-secondary)]">
        CampusOS runs on Firebase Spark free tier with role-scoped security and persistent institutional data. Contact your College Administrator or Platform Support for account provisioning and access requests.
      </p>
    </div>
  );
}
