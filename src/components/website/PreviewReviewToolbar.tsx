import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Edit3,
  ExternalLink,
  History,
  Image as ImageIcon,
  Monitor,
  Palette,
  Plus,
  RefreshCw,
  Rocket,
  RotateCcw,
  Save,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import type {
  CollegeBrandTheme,
  CollegeSiteConfig,
  DiscoveredPhoto,
  PhotoCategory,
  SiteDraftVersion,
} from '../../types/campus';
import {
  buildDefaultThemeFromSite,
  contrastRatio,
  ensureAccessibleTheme,
} from '../../lib/brandTheme';

interface PreviewReviewToolbarProps {
  site: CollegeSiteConfig;
  viewport: 'desktop' | 'mobile';
  onChangeViewport: (vp: 'desktop' | 'mobile') => void;
  onUpdateSite: (updated: CollegeSiteConfig) => void;
  onSaveDraft: () => void;
  onPublish: () => void;
  onBackToEditor?: () => void;
  onNavigateSection?: (pageId: string) => void;
  onReverifySources?: () => Promise<void>;
  reverifying?: boolean;
}

type DrawerMode = null | 'edit' | 'missing' | 'sources' | 'theme' | 'modify';

export function PreviewReviewToolbar({
  site,
  viewport,
  onChangeViewport,
  onUpdateSite,
  onSaveDraft,
  onPublish,
  onBackToEditor,
  onNavigateSection,
  onReverifySources,
  reverifying = false,
}: PreviewReviewToolbarProps) {
  const [drawer, setDrawer] = useState<DrawerMode>(null);
  const [newDept, setNewDept] = useState('');
  const [newPhotoUrl, setNewPhotoUrl] = useState('');
  const [newPhotoCategory, setNewPhotoCategory] = useState<PhotoCategory>('gallery');
  const [newFacility, setNewFacility] = useState('');
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false);
  const [ownershipAttested, setOwnershipAttested] = useState(
    Boolean(site.representativeVerified)
  );
  const [modifyPrompt, setModifyPrompt] = useState('');
  const [modifyBusy, setModifyBusy] = useState(false);
  const [modifyResult, setModifyResult] = useState<{
    appliedChanges: string[];
    aiStudioModPrompt: string;
  } | null>(null);
  const [modCopied, setModCopied] = useState(false);

  const pushVersionSnapshot = (label: string, reason: string): SiteDraftVersion[] => {
    const snap: SiteDraftVersion = {
      versionId: `v_${Date.now().toString(36)}`,
      label,
      createdAt: new Date().toISOString(),
      reason,
      tagline: site.tagline,
      aboutText: site.aboutText,
      visionText: site.visionText,
      missionText: site.missionText,
      primaryColor: site.primaryColor,
      secondaryColor: site.secondaryColor,
      brandTheme: site.brandTheme,
      customLayout: site.customLayout,
      facilitiesSummary: site.facilitiesSummary,
      placementsSummary: site.placementsSummary,
    };
    return [snap, ...(site.draftVersions || [])].slice(0, 10);
  };

  const handleApplyAiModification = async (overrideText?: string) => {
    const instruction = (overrideText || modifyPrompt).trim();
    if (instruction.length < 4) return;
    setModifyBusy(true);
    try {
      const resp = await fetch('/api/max/modify-site', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instruction,
          site: { name: site.name, slug: site.slug },
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Modification request failed.');
      const versions = pushVersionSnapshot('Before AI Modification', instruction.slice(0, 60));
      const baseTheme = buildDefaultThemeFromSite(site);
      const nextTheme = ensureAccessibleTheme({
        ...baseTheme,
        ...(data.themePatch || {}),
      });
      let nextLayout = site.customLayout;
      if (data.layoutPatch && Object.keys(data.layoutPatch).length > 0) {
        const curOrder = nextLayout?.sectionOrder || [
          'stats',
          'about',
          'leadership',
          'departments',
          'facilities',
          'placements',
          'research',
          'gallery',
          'events',
        ];
        const pri = data.layoutPatch.prioritizeSection as string | undefined;
        const nextOrder = pri
          ? (['stats', pri, ...curOrder.filter((k) => k !== 'stats' && k !== pri)] as typeof curOrder)
          : curOrder;
        nextLayout = {
          layoutName: nextLayout?.layoutName || `${site.name} Customized Layout`,
          generatorLabel: nextLayout?.generatorLabel || 'direct-composer',
          heroStyle: data.layoutPatch.heroStyle || nextLayout?.heroStyle || 'editorial-split',
          cardStyle: data.layoutPatch.cardStyle || nextLayout?.cardStyle || 'elevated',
          visualDensity: data.layoutPatch.visualDensity || nextLayout?.visualDensity || 'balanced',
          sectionOrder: nextOrder,
          headlineTag: nextLayout?.headlineTag || 'Official Digital Campus',
          designRationale: `Updated from request: "${instruction.slice(0, 80)}"`,
          verifiedStats: nextLayout?.verifiedStats || [],
          generatedAt: new Date().toISOString(),
        };
      }
      onUpdateSite({
        ...site,
        primaryColor: nextTheme.primaryColor,
        secondaryColor: nextTheme.secondaryColor,
        brandTheme: nextTheme,
        customLayout: nextLayout,
        discoveredPhotos: /gallery|photo/i.test(instruction)
          ? (site.discoveredPhotos || []).map((p) => ({ ...p, approved: true }))
          : site.discoveredPhotos,
        draftVersions: versions,
        updatedAt: new Date().toISOString(),
      });
      setModifyResult({
        appliedChanges: data.appliedChanges || [],
        aiStudioModPrompt: data.aiStudioModPrompt || '',
      });
      if (!overrideText) setModifyPrompt('');
    } finally {
      setModifyBusy(false);
    }
  };

  const handleRestoreVersion = (v: SiteDraftVersion) => {
    onUpdateSite({
      ...site,
      tagline: v.tagline,
      aboutText: v.aboutText,
      visionText: v.visionText,
      missionText: v.missionText,
      primaryColor: v.primaryColor,
      secondaryColor: v.secondaryColor,
      brandTheme: v.brandTheme || site.brandTheme,
      customLayout: v.customLayout || site.customLayout,
      facilitiesSummary: v.facilitiesSummary || site.facilitiesSummary,
      placementsSummary: v.placementsSummary || site.placementsSummary,
      updatedAt: new Date().toISOString(),
    });
  };

  const currentTheme: CollegeBrandTheme = useMemo(
    () => buildDefaultThemeFromSite(site),
    [site]
  );

  const missingEntries = useMemo(() => {
    if (!site.sectionProvenance) return [];
    return Object.entries(site.sectionProvenance).filter(
      ([, v]) => v.status === 'missing' || v.status === 'conflict'
    );
  }, [site.sectionProvenance]);

  const bgTextContrast = contrastRatio(currentTheme.backgroundColor, currentTheme.textColor);
  const primaryContrast = contrastRatio(currentTheme.primaryColor, '#FFFFFF');

  const updateTheme = (patch: Partial<CollegeBrandTheme>) => {
    const merged = ensureAccessibleTheme({ ...currentTheme, ...patch });
    onUpdateSite({
      ...site,
      primaryColor: merged.primaryColor,
      secondaryColor: merged.secondaryColor,
      brandTheme: merged,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleRestoreOfficialBrand = () => {
    if (!site.detectedBrandBaseline) return;
    const base = ensureAccessibleTheme(site.detectedBrandBaseline);
    onUpdateSite({
      ...site,
      primaryColor: base.primaryColor,
      secondaryColor: base.secondaryColor,
      brandTheme: base,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleLogoFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 350 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      if (dataUrl.startsWith('data:image/')) {
        onUpdateSite({ ...site, logoUrl: dataUrl, updatedAt: new Date().toISOString() });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddPhotoUrl = () => {
    const trimmed = newPhotoUrl.trim();
    if (!/^https?:\/\//i.test(trimmed)) return;
    const nextPhoto: DiscoveredPhoto = {
      id: `admin_${Date.now().toString(36)}`,
      url: trimmed,
      alt: `${site.name} ${newPhotoCategory}`,
      category: newPhotoCategory,
      sourcePageUrl: trimmed,
      approved: true,
      proxyAllowed: true,
    };
    onUpdateSite({
      ...site,
      heroImage: newPhotoCategory === 'hero' ? trimmed : site.heroImage || trimmed,
      logoUrl: newPhotoCategory === 'logo' ? trimmed : site.logoUrl,
      discoveredPhotos: [nextPhoto, ...(site.discoveredPhotos || [])],
      updatedAt: new Date().toISOString(),
    });
    setNewPhotoUrl('');
  };

  const togglePhotoApproved = (id: string) => {
    const next = (site.discoveredPhotos || []).map((p) =>
      p.id === id ? { ...p, approved: !p.approved } : p
    );
    onUpdateSite({ ...site, discoveredPhotos: next, updatedAt: new Date().toISOString() });
  };

  const removePhoto = (id: string) => {
    const next = (site.discoveredPhotos || []).filter((p) => p.id !== id);
    onUpdateSite({ ...site, discoveredPhotos: next, updatedAt: new Date().toISOString() });
  };

  const handleAddDepartment = () => {
    const name = newDept.trim();
    if (!name) return;
    onUpdateSite({
      ...site,
      departments: [
        ...site.departments,
        {
          id: `${site.collegeId}_dept_${Date.now().toString(36)}`,
          name,
          code: name.replace(/[^a-zA-Z]/g, '').slice(0, 4).toUpperCase() || 'DEPT',
          hod: 'To be assigned',
          facultyCount: 0,
          studentCount: 0,
          summary: `Department of ${name} at ${site.name}.`,
        },
      ],
      updatedAt: new Date().toISOString(),
    });
    setNewDept('');
  };

  const handleAddFacility = () => {
    const label = newFacility.trim();
    if (!label) return;
    onUpdateSite({
      ...site,
      facilitiesSummary: [...(site.facilitiesSummary || []), label],
      updatedAt: new Date().toISOString(),
    });
    setNewFacility('');
  };

  const mapKeyToPage = (key: string): string => {
    if (key === 'visionMission') return 'vision';
    if (key === 'leadershipMessage') return 'principal';
    if (key === 'departments') return 'departments';
    if (key === 'facilitiesLabs') return 'facilities';
    if (key === 'placements') return 'placements';
    if (key === 'officialPhotos') return 'gallery';
    if (key === 'eventsNews') return 'events';
    return 'about';
  };

  return (
    <>
      {/* Compact Administrator Review Toolbar (CampusOS Dark Purple-Blue Shell) */}
      <div className="sticky top-0 z-50 border-b border-[#A855F7]/35 bg-[#090D1F]/95 px-3 py-2 text-xs text-slate-100 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 whitespace-nowrap">
            {onBackToEditor && (
              <button
                type="button"
                onClick={onBackToEditor}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-white/10"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Exit Preview
              </button>
            )}
            <span className="font-semibold text-amber-200">
              Private Preview · {site.name}
            </span>
            <span className="rounded bg-[#7C3AED]/30 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#E9D5FF]">
              {site.importedBundle
                ? 'Imported Bundle'
                : site.generationMode === 'max'
                  ? 'Max Mode'
                  : 'Default Mode'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDrawer(drawer === 'edit' ? null : 'edit')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                drawer === 'edit'
                  ? 'border-[#A855F7] bg-[#7C3AED]/30 text-white'
                  : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
              }`}
            >
              <Edit3 className="h-3.5 w-3.5" /> Edit Website
            </button>

            <button
              type="button"
              onClick={() => setDrawer(drawer === 'missing' ? null : 'missing')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                drawer === 'missing'
                  ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                  : missingEntries.length > 0
                    ? 'border-amber-400/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                    : 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
              }`}
            >
              {missingEntries.length > 0 ? (
                <AlertTriangle className="h-3.5 w-3.5" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              Missing Info ({missingEntries.length})
            </button>

            <button
              type="button"
              onClick={() => setDrawer(drawer === 'sources' ? null : 'sources')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                drawer === 'sources'
                  ? 'border-[#A855F7] bg-[#7C3AED]/30 text-white'
                  : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" /> Verify Sources
            </button>

            <button
              type="button"
              onClick={() => setDrawer(drawer === 'theme' ? null : 'theme')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                drawer === 'theme'
                  ? 'border-[#A855F7] bg-[#7C3AED]/30 text-white'
                  : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
              }`}
            >
              <Palette className="h-3.5 w-3.5" /> Customize Theme
            </button>

            <button
              type="button"
              onClick={() => setDrawer(drawer === 'modify' ? null : 'modify')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                drawer === 'modify'
                  ? 'border-[#A855F7] bg-[#7C3AED]/30 text-white'
                  : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
              }`}
            >
              <Wand2 className="h-3.5 w-3.5" /> AI Modify
            </button>

            {onReverifySources && (
              <button
                type="button"
                disabled={reverifying}
                onClick={() => void onReverifySources()}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-white/10 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${reverifying ? 'animate-spin' : ''}`} />
                Regenerate
              </button>
            )}

            <div className="inline-flex rounded-lg border border-white/15 bg-black/30 p-0.5">
              <button
                type="button"
                onClick={() => onChangeViewport('desktop')}
                className={`rounded-md p-1 ${
                  viewport === 'desktop' ? 'bg-[#7C3AED] text-white' : 'text-slate-400 hover:text-white'
                }`}
                aria-label="Desktop Preview"
              >
                <Monitor className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onChangeViewport('mobile')}
                className={`rounded-md p-1 ${
                  viewport === 'mobile' ? 'bg-[#7C3AED] text-white' : 'text-slate-400 hover:text-white'
                }`}
                aria-label="Mobile Preview"
              >
                <Smartphone className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={onSaveDraft}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-white/10"
            >
              <Save className="h-3.5 w-3.5" /> Save Draft
            </button>

            <button
              type="button"
              onClick={() => setPublishConfirmOpen(true)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#7C3AED] px-3 py-1.5 text-[11px] font-bold text-white shadow hover:brightness-110"
            >
              <Rocket className="h-3.5 w-3.5" /> Publish Digital Campus
            </button>
          </div>
        </div>
      </div>

      {/* Slide-Over Admin Drawer (isolated dark purple-blue CampusOS theme) */}
      {drawer && (
        <aside className="fixed right-0 top-[46px] bottom-0 z-[55] flex w-full max-w-md flex-col border-l border-white/15 bg-[#0C1226] text-slate-100 shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
            <h3 className="text-sm font-bold text-white">
              {drawer === 'edit' && 'Edit College Website'}
              {drawer === 'missing' && `Missing or Unverified Info (${missingEntries.length})`}
              {drawer === 'sources' && 'Source Verification & Provenance'}
              {drawer === 'theme' && 'Brand & Theme Customization'}
              {drawer === 'modify' && 'AI Modify & Version History'}
            </h3>
            <button
              type="button"
              onClick={() => setDrawer(null)}
              className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              aria-label="Close panel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
            {/* EDIT WEBSITE */}
            {drawer === 'edit' && (
              <>
                <div className="space-y-3">
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-300">College Tagline</span>
                    <input
                      value={site.tagline}
                      onChange={(e) => onUpdateSite({ ...site, tagline: e.target.value })}
                      className="campus-input w-full px-3 py-2 text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-300">About Overview</span>
                    <textarea
                      rows={3}
                      value={site.aboutText}
                      onChange={(e) => onUpdateSite({ ...site, aboutText: e.target.value })}
                      className="campus-input w-full px-3 py-2 text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-300">Vision Statement</span>
                    <textarea
                      rows={2}
                      value={site.visionText}
                      onChange={(e) => onUpdateSite({ ...site, visionText: e.target.value })}
                      className="campus-input w-full px-3 py-2 text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-300">Mission Statement</span>
                    <textarea
                      rows={2}
                      value={site.missionText}
                      onChange={(e) => onUpdateSite({ ...site, missionText: e.target.value })}
                      className="campus-input w-full px-3 py-2 text-xs"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block space-y-1">
                      <span className="font-semibold text-slate-300">Principal Name</span>
                      <input
                        value={site.principalName}
                        onChange={(e) => onUpdateSite({ ...site, principalName: e.target.value })}
                        className="campus-input w-full px-3 py-2 text-xs"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="font-semibold text-slate-300">Chairman Name</span>
                      <input
                        value={site.chairmanName}
                        onChange={(e) => onUpdateSite({ ...site, chairmanName: e.target.value })}
                        className="campus-input w-full px-3 py-2 text-xs"
                      />
                    </label>
                  </div>
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-300">Principal Message</span>
                    <textarea
                      rows={2}
                      value={site.principalMessage}
                      onChange={(e) => onUpdateSite({ ...site, principalMessage: e.target.value })}
                      className="campus-input w-full px-3 py-2 text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-300">Placements Summary</span>
                    <textarea
                      rows={2}
                      value={site.placementsSummary || ''}
                      onChange={(e) =>
                        onUpdateSite({ ...site, placementsSummary: e.target.value })
                      }
                      className="campus-input w-full px-3 py-2 text-xs"
                    />
                  </label>
                </div>

                {/* Departments quick add */}
                <div className="space-y-2 border-t border-white/10 pt-4">
                  <div className="font-bold text-white">Departments ({site.departments.length})</div>
                  <div className="flex flex-wrap gap-1.5">
                    {site.departments.map((d) => (
                      <span
                        key={d.id}
                        className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2 py-1 text-[11px]"
                      >
                        {d.name}
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSite({
                              ...site,
                              departments: site.departments.filter((x) => x.id !== d.id),
                            })
                          }
                          className="text-slate-400 hover:text-rose-300"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={newDept}
                      onChange={(e) => setNewDept(e.target.value)}
                      placeholder="Add department"
                      className="campus-input flex-1 px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleAddDepartment}
                      className="rounded-lg bg-[#7C3AED] px-3 py-1.5 font-semibold text-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Facilities quick add */}
                <div className="space-y-2 border-t border-white/10 pt-4">
                  <div className="font-bold text-white">
                    Facilities &amp; Labs ({site.facilitiesSummary?.length || 0})
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={newFacility}
                      onChange={(e) => setNewFacility(e.target.value)}
                      placeholder="Add verified lab or facility"
                      className="campus-input flex-1 px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleAddFacility}
                      className="rounded-lg bg-[#7C3AED] px-3 py-1.5 font-semibold text-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Verified Photos manager */}
                <div className="space-y-2.5 border-t border-white/10 pt-4">
                  <div className="flex items-center gap-1.5 font-bold text-white">
                    <ImageIcon className="h-3.5 w-3.5 text-[#C084FC]" /> Official Photos (
                    {site.discoveredPhotos?.length || 0})
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={newPhotoUrl}
                      onChange={(e) => setNewPhotoUrl(e.target.value)}
                      placeholder="https://official-college-photo.jpg"
                      className="campus-input flex-1 px-3 py-1.5 text-xs"
                    />
                    <select
                      value={newPhotoCategory}
                      onChange={(e) => setNewPhotoCategory(e.target.value as PhotoCategory)}
                      className="campus-input w-24 px-2 py-1.5 text-[11px]"
                    >
                      <option value="hero">Hero</option>
                      <option value="logo">Logo</option>
                      <option value="labs">Labs</option>
                      <option value="library">Library</option>
                      <option value="hostel">Hostel</option>
                      <option value="principal">Principal</option>
                      <option value="events">Events</option>
                      <option value="gallery">Gallery</option>
                    </select>
                    <button
                      type="button"
                      onClick={handleAddPhotoUrl}
                      className="rounded-lg bg-[#7C3AED] px-2.5 py-1.5 font-semibold text-white"
                    >
                      Add
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(site.discoveredPhotos || []).slice(0, 12).map((p) => (
                      <div
                        key={p.id}
                        className={`overflow-hidden rounded-lg border p-1 ${
                          p.approved ? 'border-emerald-400/40 bg-emerald-500/5' : 'border-white/10 opacity-50'
                        }`}
                      >
                        <img
                          src={p.url}
                          alt={p.alt}
                          referrerPolicy="no-referrer"
                          className="h-16 w-full rounded object-cover"
                        />
                        <div className="mt-1 flex items-center justify-between px-1 text-[10px]">
                          <button
                            type="button"
                            onClick={() => togglePhotoApproved(p.id)}
                            className="font-semibold text-emerald-300"
                          >
                            {p.approved ? 'Approved' : 'Hidden'} · {p.category}
                          </button>
                          <button
                            type="button"
                            onClick={() => removePhoto(p.id)}
                            className="text-rose-300"
                            aria-label="Remove photo"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* MISSING INFORMATION */}
            {drawer === 'missing' && (
              <div className="space-y-3">
                {missingEntries.length === 0 ? (
                  <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 p-4 text-emerald-100">
                    <div className="font-bold">All 7 sections discovered or filled.</div>
                    <p className="mt-1 text-[11px] opacity-90">
                      Review any partial items inside Verify Sources or click Publish Digital Campus whenever ready.
                    </p>
                  </div>
                ) : (
                  <>
                    <p className="text-slate-300">
                      Only verified gaps are shown below. Nothing was fabricated. Click any item to add verified details directly.
                    </p>
                    {missingEntries.map(([key, info]) => (
                      <div
                        key={key}
                        className="flex items-center justify-between gap-3 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3"
                      >
                        <div>
                          <div className="font-bold text-amber-100">{info.label}</div>
                          <div className="mt-0.5 text-[11px] text-amber-200/80">
                            {info.note || 'Add verified official details before publishing.'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onNavigateSection?.(mapKeyToPage(key));
                            setDrawer('edit');
                          }}
                          className="shrink-0 rounded-lg bg-amber-400 px-2.5 py-1.5 text-[11px] font-bold text-[#1f1606]"
                        >
                          Fill Now
                        </button>
                      </div>
                    ))}
                  </>
                )}
              </div>
            )}

            {/* VERIFY SOURCES */}
            {drawer === 'sources' && (
              <div className="space-y-4">
                <div className="rounded-xl border border-white/10 bg-white/5 p-3.5 text-[11px] text-slate-300">
                  <div>
                    <strong className="text-white">Pages Crawled:</strong>{' '}
                    {site.discoveryMeta?.crawledPagesCount ?? 0}
                  </div>
                  <div className="mt-1">
                    <strong className="text-white">Discovery Mode:</strong>{' '}
                    {site.discoveryMeta?.sourceMode || 'manual'}
                  </div>
                  <div className="mt-1">
                    <strong className="text-white">Retrieved:</strong>{' '}
                    {site.discoveryMeta?.retrievedAt
                      ? new Date(site.discoveryMeta.retrievedAt).toLocaleString()
                      : 'Just now'}
                  </div>
                  {site.discoveryMeta?.fetchWarnings?.map((w) => (
                    <div key={w} className="mt-2 text-amber-200">
                      • {w}
                    </div>
                  ))}
                </div>

                {onReverifySources && (
                  <button
                    type="button"
                    disabled={reverifying}
                    onClick={() => void onReverifySources()}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#A855F7]/40 bg-[#7C3AED]/20 py-2 text-xs font-bold text-white hover:bg-[#7C3AED]/30 disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${reverifying ? 'animate-spin' : ''}`} />
                    {reverifying ? 'Re-checking Official Sources...' : 'Re-Verify Official Sources'}
                  </button>
                )}

                <div className="space-y-2.5">
                  {site.sectionProvenance &&
                    Object.entries(site.sectionProvenance).map(([key, prov]) => (
                      <div
                        key={key}
                        className="rounded-xl border border-white/10 bg-[#080D1C] p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-white">{prov.label}</span>
                          <span
                            className={`text-[10px] font-bold uppercase ${
                              prov.status === 'verified'
                                ? 'text-emerald-300'
                                : prov.status === 'partial'
                                  ? 'text-sky-300'
                                  : 'text-amber-300'
                            }`}
                          >
                            {prov.status}
                          </span>
                        </div>
                        {prov.note && (
                          <div className="mt-1 text-[11px] text-slate-400">{prov.note}</div>
                        )}
                        {prov.sourceUrls.length > 0 && (
                          <div className="mt-2 space-y-1">
                            {prov.sourceUrls.slice(0, 3).map((u) => (
                              <a
                                key={u}
                                href={u}
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center gap-1 truncate text-[10px] text-[#C084FC] hover:underline"
                              >
                                <ExternalLink className="h-3 w-3 shrink-0" />
                                <span className="truncate">{u}</span>
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* CUSTOMIZE THEME */}
            {drawer === 'theme' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 p-3">
                  <div className="text-[11px]">
                    <div className="font-bold text-white">Accessibility Contrast</div>
                    <div className="text-slate-400">
                      Text: {bgTextContrast}:1 · Buttons: {primaryContrast}:1
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-bold ${
                      bgTextContrast >= 4.5 ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    {bgTextContrast >= 4.5 ? 'WCAG AA' : 'Auto-tuned'}
                  </span>
                </div>

                {/* Logo URL or Upload */}
                <div className="space-y-2">
                  <div className="font-bold text-white">Official College Logo</div>
                  <div className="flex items-center gap-2">
                    <input
                      value={site.logoUrl || ''}
                      onChange={(e) => onUpdateSite({ ...site, logoUrl: e.target.value })}
                      placeholder="https://college.edu/logo.png"
                      className="campus-input flex-1 px-3 py-1.5 text-xs"
                    />
                    <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold hover:bg-white/10">
                      <Upload className="h-3.5 w-3.5" /> Upload
                      <input type="file" accept="image/*" className="hidden" onChange={handleLogoFileUpload} />
                    </label>
                  </div>
                </div>

                {/* Appearance toggle */}
                <div className="grid grid-cols-2 gap-2">
                  {(['light', 'dark'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() =>
                        updateTheme({
                          appearance: mode,
                          backgroundColor: mode === 'light' ? '#F8FAFC' : '#080D1C',
                          surfaceColor: mode === 'light' ? '#FFFFFF' : '#10162B',
                          textColor: mode === 'light' ? '#0F172A' : '#F1F5F9',
                        })
                      }
                      className={`rounded-lg border py-2 text-xs font-bold capitalize ${
                        currentTheme.appearance === mode
                          ? 'border-[#A855F7] bg-[#7C3AED]/25 text-white'
                          : 'border-white/15 bg-white/5 text-slate-300'
                      }`}
                    >
                      {mode} Appearance
                    </button>
                  ))}
                </div>

                {/* Brand Palette Pickers */}
                <div className="grid grid-cols-2 gap-3">
                  {(
                    [
                      ['primaryColor', 'Primary'],
                      ['secondaryColor', 'Secondary'],
                      ['accentColor', 'Accent'],
                      ['backgroundColor', 'Background'],
                    ] as const
                  ).map(([field, label]) => (
                    <label key={field} className="space-y-1">
                      <span className="text-[11px] text-slate-300">{label}</span>
                      <div className="flex items-center gap-2 rounded-lg border border-white/15 bg-[#080D1C] p-1.5">
                        <input
                          type="color"
                          value={currentTheme[field]}
                          onChange={(e) => updateTheme({ [field]: e.target.value })}
                          className="h-6 w-7 cursor-pointer rounded bg-transparent"
                        />
                        <span className="font-mono text-[11px] text-slate-200">
                          {currentTheme[field]}
                        </span>
                      </div>
                    </label>
                  ))}
                </div>

                {/* Typography, Header, Footer, Button styles */}
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-300">Typography Preset</span>
                  <select
                    value={currentTheme.fontPreset}
                    onChange={(e) =>
                      updateTheme({
                        fontPreset: e.target.value as CollegeBrandTheme['fontPreset'],
                      })
                    }
                    className="campus-input w-full px-3 py-2 text-xs"
                  >
                    <option value="modern-institutional">Modern Institutional (Plus Jakarta Sans)</option>
                    <option value="academic-editorial">Academic Editorial (Serif Display)</option>
                    <option value="technical-crisp">Technical Crisp (DM Sans / Manrope)</option>
                  </select>
                </label>

                <div className="grid grid-cols-3 gap-2">
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-400">Header</span>
                    <select
                      value={currentTheme.headerStyle}
                      onChange={(e) =>
                        updateTheme({
                          headerStyle: e.target.value as CollegeBrandTheme['headerStyle'],
                        })
                      }
                      className="campus-input w-full px-2 py-1.5 text-[11px]"
                    >
                      <option value="classic">Classic</option>
                      <option value="compact">Compact</option>
                      <option value="centered">Centered</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-400">Footer</span>
                    <select
                      value={currentTheme.footerStyle}
                      onChange={(e) =>
                        updateTheme({
                          footerStyle: e.target.value as CollegeBrandTheme['footerStyle'],
                        })
                      }
                      className="campus-input w-full px-2 py-1.5 text-[11px]"
                    >
                      <option value="columns">Columns</option>
                      <option value="minimal">Minimal</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-400">Buttons</span>
                    <select
                      value={currentTheme.buttonStyle}
                      onChange={(e) =>
                        updateTheme({
                          buttonStyle: e.target.value as CollegeBrandTheme['buttonStyle'],
                        })
                      }
                      className="campus-input w-full px-2 py-1.5 text-[11px]"
                    >
                      <option value="rounded">Rounded</option>
                      <option value="sharp">Sharp</option>
                      <option value="soft">Soft</option>
                    </select>
                  </label>
                </div>

                {site.detectedBrandBaseline && (
                  <button
                    type="button"
                    onClick={handleRestoreOfficialBrand}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Restore Detected Official Branding
                  </button>
                )}
              </div>
            )}

            {/* AI MODIFY & DRAFT VERSIONS */}
            {drawer === 'modify' && (
              <div className="space-y-4">
                <p className="text-slate-300">
                  Describe the change you want. Approved content and unrelated sections stay protected with automatic version snapshots before every edit.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    'Add all available campus gallery photos',
                    'Highlight placements prominently',
                    'Switch to Academic Editorial dark design',
                    'Highlight laboratories and infrastructure',
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      disabled={modifyBusy}
                      onClick={() => void handleApplyAiModification(preset)}
                      className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-white/10 disabled:opacity-50"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={3}
                  value={modifyPrompt}
                  onChange={(e) => setModifyPrompt(e.target.value)}
                  placeholder="e.g. Make the homepage more spacious with Academic Editorial typography and promote departments..."
                  className="campus-input w-full px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  disabled={modifyBusy || modifyPrompt.trim().length < 4}
                  onClick={() => void handleApplyAiModification()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#7C3AED] py-2 text-xs font-bold text-white hover:brightness-110 disabled:opacity-40"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  {modifyBusy ? 'Applying Changes...' : 'Apply Modification & Update Prompt'}
                </button>

                {modifyResult && (
                  <div className="space-y-2.5 rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3.5">
                    <div className="font-bold text-emerald-200">Changes Applied</div>
                    <ul className="space-y-1 text-[11px] text-emerald-100">
                      {modifyResult.appliedChanges.map((ch) => (
                        <li key={ch}>• {ch}</li>
                      ))}
                    </ul>
                    {modifyResult.aiStudioModPrompt && (
                      <div className="space-y-1.5 border-t border-emerald-400/20 pt-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold uppercase text-emerald-200">
                            Google AI Studio Prompt
                          </span>
                          <button
                            type="button"
                            onClick={async () => {
                              await navigator.clipboard.writeText(modifyResult.aiStudioModPrompt);
                              setModCopied(true);
                              window.setTimeout(() => setModCopied(false), 1800);
                            }}
                            className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white"
                          >
                            <Copy className="h-3 w-3" /> {modCopied ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                        <textarea
                          readOnly
                          rows={4}
                          value={modifyResult.aiStudioModPrompt}
                          className="campus-input w-full font-mono text-[10px]"
                        />
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-2 border-t border-white/10 pt-4">
                  <div className="flex items-center gap-1.5 font-bold text-white">
                    <History className="h-3.5 w-3.5 text-[#C084FC]" /> Draft Versions (
                    {site.draftVersions?.length || 0})
                  </div>
                  {(site.draftVersions || []).length === 0 ? (
                    <div className="text-[11px] text-slate-400">
                      Snapshots are saved automatically before modifications.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {(site.draftVersions || []).map((v) => (
                        <div
                          key={v.versionId}
                          className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#080D1C] p-2.5"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-white">{v.label}</div>
                            <div className="truncate text-[10px] text-slate-400">
                              {new Date(v.createdAt).toLocaleString()} · {v.reason}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRestoreVersion(v)}
                            className="shrink-0 rounded-md border border-[#A855F7]/40 bg-[#7C3AED]/20 px-2 py-1 text-[10px] font-bold text-white"
                          >
                            Restore
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </aside>
      )}

      {/* Publish Confirmation Gate (verifies representative authorization) */}
      {publishConfirmOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-[#A855F7]/40 bg-[#0D1328] p-6 text-slate-100 shadow-2xl">
            <div className="flex items-center gap-2 text-base font-bold text-white">
              <Rocket className="h-5 w-5 text-[#C084FC]" /> Publish Digital Campus
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              Publishing removes the administrator preview toolbar, activates subscribed ERP modules for{' '}
              <strong className="text-white">{site.name}</strong>, enables single{' '}
              <strong className="text-white">CampusOS Login</strong>, and opens{' '}
              <code className="text-[#C084FC]">/campus/{site.slug}</code>.
            </p>
            {missingEntries.length > 0 && (
              <div className="rounded-lg border border-amber-400/30 bg-amber-500/10 p-3 text-[11px] text-amber-200">
                {missingEntries.length} section(s) have no verified public data yet. They will remain cleanly labeled without fictional placeholders.
              </div>
            )}
            <label className="flex cursor-pointer items-start gap-2 text-xs text-slate-200">
              <input
                type="checkbox"
                checked={ownershipAttested}
                onChange={(e) => setOwnershipAttested(e.target.checked)}
                className="mt-0.5 accent-[#7C3AED]"
              />
              <span>
                I confirm I am an authorized representative of {site.name} approving this public website and isolated ERP workspace.
              </span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPublishConfirmOpen(false)}
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!ownershipAttested}
                onClick={() => {
                  setPublishConfirmOpen(false);
                  onUpdateSite({ ...site, representativeVerified: true, isPublished: true });
                  onPublish();
                }}
                className="rounded-xl bg-[#7C3AED] px-5 py-2 text-xs font-bold text-white hover:brightness-110 disabled:opacity-40"
              >
                Confirm &amp; Publish Live
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
