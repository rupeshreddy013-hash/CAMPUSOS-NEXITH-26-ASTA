import React, { useEffect, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FileText,
  RefreshCw,
  Send,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  AiLanguage,
  AiModelId,
  AuthMode,
  GeneratedDocumentRecord,
  GeneratedDocumentType,
  NoticeRecord,
  PortalRole,
} from '../../types/campus';
import { auth } from '../../lib/firebase';
import {
  loadTenantDocuments,
  persistTenantDocument,
} from '../../lib/firestorePersistence';
import {
  downloadDocumentAsDocx,
  downloadDocumentAsPdf,
} from '../../lib/documentExport';

interface AiDocumentStudioProps {
  authMode: AuthMode;
  activeRole: PortalRole;
  userName: string;
  collegeId: string;
  collegeLabel: string;
  anonymizedMetrics?: {
    studentCount: number;
    facultyCount: number;
    attendanceAvg: number;
    pendingApprovals: number;
    atRiskCount?: number;
  };
  onPublishApprovedNotice?: (notice: Omit<NoticeRecord, 'noticeId' | 'createdAt'>) => void;
}

const DOC_TYPES: { id: GeneratedDocumentType; label: string; sampleTitle: string; samplePrompt: string }[] = [
  { id: 'notice', label: 'Official Notice', sampleTitle: 'Attendance Shortage Review Notice', samplePrompt: 'Inform students below 75% attendance to meet their HOD before Friday with medical or academic justification.' },
  { id: 'circular', label: 'Administrative Circular', sampleTitle: 'End-Semester Lab Record Verification Circular', samplePrompt: 'Schedule final lab record verification across all engineering departments with submission deadlines.' },
  { id: 'lesson_plan', label: 'Lesson Plan', sampleTitle: '60-Min Lesson Plan: Dijkstra Shortest Path Algorithm', samplePrompt: 'Create a 60-minute outcome-based lesson plan with hook, worked example, active pair exercise, and exit quiz.' },
  { id: 'question_paper', label: 'Question Paper', sampleTitle: 'Mid-Semester Exam Paper — Database Management Systems', samplePrompt: 'Include Bloom taxonomy Part A (5x2), Part B (4x5), and Part C (2x10) covering ER modeling, SQL, and normalization.' },
  { id: 'assignment', label: 'Assignment Sheet', sampleTitle: 'REST API & Security Audit Mini-Assignment', samplePrompt: 'Design a 20-mark practical assignment with deliverables, evaluation rubric, and plagiarism guidelines.' },
  { id: 'institutional_report', label: 'Institutional Report', sampleTitle: 'Executive Campus Performance Summary Report', samplePrompt: 'Summarize attendance trends, at-risk cohorts, and department-level accreditation action items.' },
  { id: 'study_material', label: 'Study Material', sampleTitle: 'Quick Revision Notes: Operating System Deadlocks', samplePrompt: 'Cover Coffman conditions, Banker algorithm intuition, prevention strategies, and 3 self-check questions.' },
];

const APPROVER_ROLES: PortalRole[] = ['principal', 'management', 'vice_principal', 'admin', 'hod'];

export function AiDocumentStudio({
  authMode,
  activeRole,
  userName,
  collegeId,
  collegeLabel,
  anonymizedMetrics,
  onPublishApprovedNotice,
}: AiDocumentStudioProps) {
  const canApprove = APPROVER_ROLES.includes(activeRole);
  const [docs, setDocs] = useState<GeneratedDocumentRecord[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [docType, setDocType] = useState<GeneratedDocumentType>('notice');
  const [title, setTitle] = useState(DOC_TYPES[0].sampleTitle);
  const [department, setDepartment] = useState('CSE');
  const [subject, setSubject] = useState('');
  const [prompt, setPrompt] = useState(DOC_TYPES[0].samplePrompt);
  const [language, setLanguage] = useState<AiLanguage>('en');
  const [model, setModel] = useState<AiModelId>('gemini-helium');
  const [generating, setGenerating] = useState(false);

  const [editorMode, setEditorMode] = useState<'edit' | 'preview'>('preview');
  const [editContent, setEditContent] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [approvalNote, setApprovalNote] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    let active = true;
    setLoadingDocs(true);
    loadTenantDocuments(authMode, collegeId, collegeLabel).then((loaded) => {
      if (!active) return;
      setDocs(loaded);
      if (loaded.length > 0 && !selectedId) {
        setSelectedId(loaded[0].docId);
        setEditTitle(loaded[0].title);
        setEditContent(loaded[0].content);
      }
      setLoadingDocs(false);
    });
    return () => {
      active = false;
    };
  }, [authMode, collegeId, collegeLabel]);

  const activeDoc = docs.find((d) => d.docId === selectedId) || null;

  const flash = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback((prev) => (prev === msg ? '' : prev)), 3600);
  };

  const handleSelectDoc = (rec: GeneratedDocumentRecord) => {
    setSelectedId(rec.docId);
    setEditTitle(rec.title);
    setEditContent(rec.content);
    setEditorMode('preview');
    setApprovalNote('');
  };

  const handleTypeChange = (nextType: GeneratedDocumentType) => {
    setDocType(nextType);
    const meta = DOC_TYPES.find((t) => t.id === nextType);
    if (meta) {
      setTitle(meta.sampleTitle);
      setPrompt(meta.samplePrompt);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !prompt.trim() || generating) return;
    setGenerating(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authMode === 'real' && auth.currentUser) {
        headers.Authorization = `Bearer ${await auth.currentUser.getIdToken()}`;
      }
      const res = await fetch('/api/ai/generate-document', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          docType,
          title: title.trim(),
          department: department.trim() || 'All Departments',
          subject: subject.trim() || undefined,
          prompt: prompt.trim(),
          language,
          model,
          mode: authMode === 'real' ? 'real' : 'demo',
          role: activeRole,
          collegeId,
          collegeLabel,
          anonymizedMetrics,
        }),
      });
      const data = await res.json();
      const now = new Date().toISOString();
      const newRec: GeneratedDocumentRecord = {
        docId: `${collegeId}_doc_${Date.now()}`,
        collegeId,
        type: docType,
        title: title.trim(),
        department: department.trim() || 'All Departments',
        subject: subject.trim() || undefined,
        language,
        content: String(data.content || 'Draft content unavailable.'),
        status: 'draft',
        createdByRole: activeRole,
        createdByName: userName,
        createdByUid: authMode === 'real' ? auth.currentUser?.uid : 'sandbox_uid',
        source: data.source === 'gemini-live' ? 'gemini-live' : 'local-fallback',
        model: data.model || model,
        createdAt: now,
        updatedAt: now,
      };
      await persistTenantDocument(authMode, newRec);
      setDocs((prev) => [newRec, ...prev]);
      handleSelectDoc(newRec);
      flash(
        data.source === 'gemini-live'
          ? `Draft generated with ${data.model} and saved as Draft.`
          : `Saved structured draft (${data.reason || 'Free-tier template fallback'}).`
      );
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Unable to generate document right now.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveEdits = async () => {
    if (!activeDoc) return;
    const updated: GeneratedDocumentRecord = {
      ...activeDoc,
      title: editTitle.trim() || activeDoc.title,
      content: editContent,
      updatedAt: new Date().toISOString(),
    };
    await persistTenantDocument(authMode, updated);
    setDocs((prev) => prev.map((d) => (d.docId === updated.docId ? updated : d)));
    flash(`Saved edits to "${updated.title}".`);
  };

  const handleTransition = async (status: GeneratedDocumentRecord['status']) => {
    if (!activeDoc) return;
    if ((status === 'approved' || status === 'rejected') && !canApprove) {
      flash('Only Principal, Management, Vice Principal, Admin, or HOD may approve or reject documents.');
      return;
    }
    const updated: GeneratedDocumentRecord = {
      ...activeDoc,
      title: editTitle.trim() || activeDoc.title,
      content: editContent,
      status,
      approvedByName: status === 'approved' ? userName : activeDoc.approvedByName,
      approvalNote: approvalNote.trim() || activeDoc.approvalNote,
      updatedAt: new Date().toISOString(),
    };
    await persistTenantDocument(authMode, updated);
    setDocs((prev) => prev.map((d) => (d.docId === updated.docId ? updated : d)));
    if (status === 'approved' && (updated.type === 'notice' || updated.type === 'circular') && onPublishApprovedNotice) {
      onPublishApprovedNotice({
        collegeId,
        title: updated.title,
        body: updated.content.replace(/[#*`]/g, '').slice(0, 600),
        audience: 'all',
        category: updated.type === 'circular' ? 'Official Circular' : 'Announcement',
        authorName: userName,
      });
      flash(`Approved & published "${updated.title}" to live Campus Notices!`);
      return;
    }
    flash(`Status updated to ${status.replace(/_/g, ' ').toUpperCase()}.`);
  };

  const statusTone = (status: GeneratedDocumentRecord['status']) => {
    if (status === 'approved') return 'bg-emerald-500/20 text-emerald-300';
    if (status === 'pending_approval') return 'bg-amber-500/20 text-amber-300';
    if (status === 'rejected') return 'bg-rose-500/20 text-rose-300';
    return 'bg-sky-500/20 text-sky-300';
  };

  return (
    <div className="space-y-5">
      {/* Header + Generator Form */}
      <div className="campus-card-glow p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-card)] pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-purple-300">
              <FileText className="h-4 w-4" /> AI Document Studio (PDF &amp; DOCX)
            </div>
            <h2 className="mt-1 text-xl font-extrabold text-[var(--text-primary)]">
              Generate, Edit, Approve &amp; Download Official Documents
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Environment: <strong className={authMode === 'real' ? 'text-emerald-300' : 'text-amber-300'}>{authMode === 'real' ? 'Production Firestore' : 'Isolated Sandbox Storage'}</strong> · Notices &amp; circulars require authorized approval before publishing.
            </p>
          </div>
        </div>

        {feedback && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0" /> {feedback}
          </div>
        )}

        <form onSubmit={handleGenerate} className="grid gap-3 md:grid-cols-12 text-xs">
          <div className="md:col-span-3">
            <label className="mb-1 block text-[var(--text-muted)]">Document Type</label>
            <select value={docType} onChange={(e) => handleTypeChange(e.target.value as GeneratedDocumentType)} className="campus-input w-full px-3 py-2 text-xs">
              {DOC_TYPES.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-5">
            <label className="mb-1 block text-[var(--text-muted)]">Title</label>
            <input required value={title} onChange={(e) => setTitle(e.target.value)} className="campus-input w-full px-3 py-2 text-xs" />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-[var(--text-muted)]">Department</label>
            <input value={department} onChange={(e) => setDepartment(e.target.value)} className="campus-input w-full px-3 py-2 text-xs" />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-[var(--text-muted)]">Language</label>
            <select value={language} onChange={(e) => setLanguage(e.target.value as AiLanguage)} className="campus-input w-full px-3 py-2 text-xs">
              <option value="en">English</option>
              <option value="te">తెలుగు (Telugu)</option>
              <option value="hi">हिन्दी (Hindi)</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <label className="mb-1 block text-[var(--text-muted)]">Subject (optional)</label>
            <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. DBMS / ML" className="campus-input w-full px-3 py-2 text-xs" />
          </div>
          <div className="md:col-span-6">
            <label className="mb-1 block text-[var(--text-muted)]">Instructions / Key Requirements</label>
            <input required value={prompt} onChange={(e) => setPrompt(e.target.value)} className="campus-input w-full px-3 py-2 text-xs" />
          </div>
          <div className="md:col-span-3 flex items-end gap-2">
            <select value={model} onChange={(e) => setModel(e.target.value as AiModelId)} className="campus-input px-2 py-2 text-[11px]">
              <option value="gemini-helium">gemini-helium</option>
              <option value="gemini-3.5-flash-lite">flash-lite</option>
            </select>
            <button
              type="submit"
              disabled={generating}
              className="campus-btn-primary flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold disabled:opacity-60"
            >
              {generating ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              Generate
            </button>
          </div>
        </form>
      </div>

      {/* Document Library + Editor/Preview Workspace */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="campus-card p-4 lg:col-span-4 space-y-2.5 max-h-[600px] overflow-y-auto">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
              Saved Documents ({docs.length})
            </h3>
          </div>
          {loadingDocs ? (
            <div className="py-8 text-center text-xs text-[var(--text-muted)]">Loading documents...</div>
          ) : docs.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--text-muted)]">
              No saved documents yet. Generate your first notice, lesson plan, or question paper above.
            </div>
          ) : (
            docs.map((d) => (
              <button
                key={d.docId}
                onClick={() => handleSelectDoc(d)}
                className={`w-full rounded-xl border p-3 text-left text-xs transition ${
                  activeDoc?.docId === d.docId
                    ? 'border-purple-400/60 bg-purple-500/15'
                    : 'border-[var(--border-card)] bg-[var(--bg-surface-elevated)] hover:border-purple-400/30'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase text-purple-300">{d.type.replace(/_/g, ' ')}</span>
                  <span className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${statusTone(d.status)}`}>
                    {d.status.replace(/_/g, ' ')}
                  </span>
                </div>
                <div className="mt-1 font-bold text-[var(--text-primary)] line-clamp-2">{d.title}</div>
                <div className="mt-1 text-[10px] text-[var(--text-muted)]">
                  {d.department} · by {d.createdByName}
                </div>
              </button>
            ))
          )}
        </div>

        <div className="campus-card p-5 lg:col-span-8 space-y-4">
          {!activeDoc ? (
            <div className="py-16 text-center text-xs text-[var(--text-muted)]">
              Select a document from the left or generate a new one to preview, edit, approve, and export as PDF or DOCX.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-card)] pb-3">
                <div className="min-w-0 flex-1">
                  <input
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full bg-transparent text-base font-extrabold text-[var(--text-primary)] focus:outline-none"
                  />
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                    <span className={`rounded px-2 py-0.5 font-bold uppercase ${statusTone(activeDoc.status)}`}>
                      {activeDoc.status.replace(/_/g, ' ')}
                    </span>
                    <span>{activeDoc.department}</span>
                    <span>· Model: {activeDoc.model || 'template'}</span>
                    {activeDoc.approvedByName && <span className="text-emerald-300">· Approved by {activeDoc.approvedByName}</span>}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() => setEditorMode(editorMode === 'edit' ? 'preview' : 'edit')}
                    className="campus-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold"
                  >
                    {editorMode === 'edit' ? <Eye className="h-3.5 w-3.5" /> : <Edit3 className="h-3.5 w-3.5" />}
                    {editorMode === 'edit' ? 'Preview' : 'Edit'}
                  </button>
                  <button
                    onClick={() => downloadDocumentAsPdf({ ...activeDoc, title: editTitle, content: editContent }, collegeLabel)}
                    className="campus-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold"
                  >
                    <Download className="h-3.5 w-3.5 text-rose-400" /> PDF
                  </button>
                  <button
                    onClick={() => void downloadDocumentAsDocx({ ...activeDoc, title: editTitle, content: editContent }, collegeLabel)}
                    className="campus-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold"
                  >
                    <Download className="h-3.5 w-3.5 text-sky-400" /> DOCX
                  </button>
                  <button
                    onClick={() => {
                      const md = `# ${editTitle}\n${collegeLabel} · ${activeDoc.department} · Status: ${activeDoc.status}\n\n${editContent}`;
                      const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `${editTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48) || 'document'}.md`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="campus-btn-secondary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold"
                  >
                    <Download className="h-3.5 w-3.5 text-emerald-400" /> MD
                  </button>
                </div>
              </div>

              {editorMode === 'edit' ? (
                <textarea
                  rows={14}
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  className="campus-input w-full p-3.5 font-mono text-xs leading-relaxed"
                />
              ) : (
                <div className="max-h-[380px] overflow-y-auto rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] p-5 prose prose-invert prose-sm max-w-none">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{editContent}</ReactMarkdown>
                </div>
              )}

              {/* Approval Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-card)] pt-3">
                <div className="flex flex-wrap gap-2">
                  <button onClick={handleSaveEdits} className="campus-btn-secondary rounded-xl px-4 py-2 text-xs font-semibold">
                    Save Changes
                  </button>
                  {activeDoc.status === 'draft' && (
                    <button
                      onClick={() => handleTransition('pending_approval')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/20 px-4 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500/30"
                    >
                      <Send className="h-3.5 w-3.5" /> Submit for Approval
                    </button>
                  )}
                </div>

                {canApprove && (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={approvalNote}
                      onChange={(e) => setApprovalNote(e.target.value)}
                      placeholder="Optional approval note..."
                      className="campus-input px-3 py-1.5 text-xs"
                    />
                    <button
                      onClick={() => handleTransition('approved')}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve &amp; Publish
                    </button>
                    <button
                      onClick={() => handleTransition('rejected')}
                      className="inline-flex items-center gap-1 rounded-xl bg-rose-600/80 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-500"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
