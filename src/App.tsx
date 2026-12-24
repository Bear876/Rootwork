import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  GitBranch,
  ImagePlus,
  Loader2,
  Menu,
  MessageSquareText,
  Pencil,
  RotateCcw,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  LAB_DOMAINS,
  PRESET_SESSIONS,
  QUICK_STARTER_TOPICS,
  exportEvidenceMarkdown,
  loadAppState,
  loadSessionSnapshot,
  saveAppState,
  saveSessionSnapshot,
} from './data';
import type {
  AppView,
  ChatMessage,
  DiagnosticSession,
  DomainId,
  DynamicNode,
  EvidenceRecord,
  HintLevel,
  LearnerMood,
  SavedSessionSnapshot,
  StudioStage,
  TransferResult,
  XRayResult,
} from './data';
import {
  BohrEffectSim,
  CalculusSim,
  CustomCausalLab,
  DynamicGraph,
  MechanicsSim,
} from './Simulations';
import heroRootworkImg from './assets/images/hero_rootwork_study_1797871316168.jpg';

// --- API Response Helper ---

async function readApiJson(response: Response): Promise<{ ok: boolean; data: Record<string, any> | null; error?: string }> {
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return {
      ok: false,
      data: null,
      error:
        'Live analysis requires the hosted server (unavailable on static previews like GitHub Pages). Try the preset diagnostic cases and interactive labs instead.',
    };
  }
  const data = await response.json();
  return { ok: response.ok, data, error: data?.error };
}

// --- Lightweight Animation Helpers ---

function AnimatedNumber({ value, suffix = '', prefix = '' }: { value: number; suffix?: string; prefix?: string }) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const start = prevRef.current;
    const diff = value - start;
    if (diff === 0) return;
    const duration = 520;
    const startTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(start + diff * eased));
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        prevRef.current = value;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return (
    <span className="tabular-nums">
      {prefix}
      {display}
      {suffix}
    </span>
  );
}

// --- Header Navigation ---

interface HeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onNewSession: () => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'studio', label: 'Studio' },
  { id: 'labs', label: 'Labs' },
  { id: 'coach', label: 'Coach' },
  { id: 'evidence', label: 'Evidence' },
];

export function Header({ activeView, onNavigate, onNewSession }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setScrollProgress(max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [activeView]);

  const handleNav = (view: AppView) => {
    onNavigate(view);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 h-16 bg-[#F7F8FA]/92 backdrop-blur-md border-b border-[#E2E8F0]">
      <div
        aria-hidden="true"
        className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#1D4ED8] origin-left transition-transform duration-100 pointer-events-none"
        style={{ transform: `scaleX(${scrollProgress})` }}
      />
      <div className="max-w-[1200px] mx-auto h-full px-6 flex items-center justify-between gap-8">
        {/* Zone 1: Single wordmark */}
        <button
          type="button"
          onClick={() => handleNav('studio')}
          className="font-display text-xl font-normal tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 focus-visible:outline-offset-4 hover:text-[#1D4ED8]"
        >
          Rootwork
        </button>

        {/* Zone 2: Four single-line text nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-8 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`relative py-1 whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'text-[#0F172A] font-semibold'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`rw-nav-underline absolute left-0 right-0 -bottom-[21px] h-[2px] bg-[#1D4ED8] ${
                    isActive ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onNewSession();
            }}
            className="rw-btn-primary hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg whitespace-nowrap shrink-0 min-h-[40px] shadow-xs"
          >
            New Session
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 text-[#0F172A] rounded-lg hover:bg-[#E2E8F0]/60"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="rw-enter-up md:hidden bg-[#FFFFFF] border-b border-[#E2E8F0] px-6 py-4 shadow-sm">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                    isActive
                      ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                      : 'text-[#334155] hover:bg-[#F1F5F9]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onNewSession();
              }}
              className="rw-btn-primary mt-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg text-center"
            >
              New Session
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}

// --- Diagnostic Studio Workspace ---

const HERO_IMAGE = heroRootworkImg;

interface StudioWorkspaceProps {
  session: DiagnosticSession | null;
  stage: StudioStage;
  initialSnapshot: SavedSessionSnapshot | null;
  onSetSession: (session: DiagnosticSession | null) => void;
  onSetStage: (stage: StudioStage) => void;
  onRecordEvidence: (record: EvidenceRecord) => void;
  onOpenCoach: (topic: string, domain: string, starterPrompt?: string) => void;
  onOpenEvidence: () => void;
}

function readImageFile(file: File): Promise<{ base64: string; mimeType: string; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const allowed = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(file.type)) {
      reject(new Error('Please choose a PNG, JPG, or WebP image.'));
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      reject(new Error('Image must be smaller than 4 MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('Unable to read image file.'));
        return;
      }
      resolve({
        base64: result.slice(commaIdx + 1),
        mimeType: file.type,
        previewUrl: result,
      });
    };
    reader.onerror = () => reject(new Error('Failed to load image file.'));
    reader.readAsDataURL(file);
  });
}

const STAGE_STEPS: { id: StudioStage; num: string; label: string }[] = [
  { id: 'teach', num: '1', label: 'Teach Back' },
  { id: 'map', num: '2', label: 'Root Map' },
  { id: 'lab', num: '3', label: 'Causal Lab' },
  { id: 'transfer', num: '4', label: 'Transfer Check' },
];

export function StudioWorkspace({
  session,
  stage,
  initialSnapshot,
  onSetSession,
  onSetStage,
  onRecordEvidence,
  onOpenCoach,
  onOpenEvidence,
}: StudioWorkspaceProps) {
  // Intake form state
  const [topicInput, setTopicInput] = useState('');
  const [notesInput, setNotesInput] = useState('');
  const [showNotesBox, setShowNotesBox] = useState(false);
  const [intakeImage, setIntakeImage] = useState<{
    base64: string;
    mimeType: string;
    previewUrl: string;
    name: string;
  } | null>(null);
  const [building, setBuilding] = useState(false);
  const [buildError, setBuildError] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const intakeFileRef = useRef<HTMLInputElement>(null);

  // Active session progress state (hydrated from persisted snapshot when available)
  const [statedConfidence, setStatedConfidence] = useState(initialSnapshot?.statedConfidence ?? 75);
  const [teachText, setTeachText] = useState(initialSnapshot?.teachText ?? '');
  const [teachImage, setTeachImage] = useState<{
    base64: string;
    mimeType: string;
    previewUrl: string;
    name: string;
  } | null>(null);
  const teachFileRef = useRef<HTMLInputElement>(null);
  const [xrayLoading, setXrayLoading] = useState(false);
  const [xrayError, setXrayError] = useState<string | null>(null);
  const [xrayResult, setXrayResult] = useState<XRayResult | null>(initialSnapshot?.xrayResult ?? null);

  // Lab toggle when builtin simulation exists
  const [labView, setLabView] = useState<'causal' | 'sim'>('causal');

  // Transfer check state
  const [transferText, setTransferText] = useState(initialSnapshot?.transferText ?? '');
  const [showTransferHint, setShowTransferHint] = useState(false);
  const [transferLoading, setTransferLoading] = useState(false);
  const [transferError, setTransferError] = useState<string | null>(null);
  const [transferResult, setTransferResult] = useState<TransferResult | null>(
    initialSnapshot?.transferResult ?? null
  );
  const [evidenceSavedId, setEvidenceSavedId] = useState<string | null>(
    initialSnapshot?.evidenceSavedId ?? null
  );

  // Auto-persist active session progress to localStorage
  useEffect(() => {
    if (!session) {
      saveSessionSnapshot(null);
      return;
    }
    saveSessionSnapshot({
      session,
      stage,
      statedConfidence,
      teachText,
      xrayResult,
      transferText,
      transferResult,
      evidenceSavedId,
    });
  }, [session, stage, statedConfidence, teachText, xrayResult, transferText, transferResult, evidenceSavedId]);

  const resetActiveProgress = () => {
    setStatedConfidence(75);
    setTeachText('');
    setTeachImage(null);
    setXrayResult(null);
    setXrayError(null);
    setTransferText('');
    setShowTransferHint(false);
    setTransferResult(null);
    setTransferError(null);
    setEvidenceSavedId(null);
    setLabView('causal');
  };

  const launchSession = (next: DiagnosticSession) => {
    resetActiveProgress();
    onSetSession(next);
    onSetStage('teach');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBuildSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topicInput.trim() && !notesInput.trim() && !intakeImage) {
      setBuildError('Enter a concept, paste notes or a problem, or attach a photo.');
      return;
    }

    setBuilding(true);
    setBuildError(null);

    try {
      const response = await fetch('/api/build-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: topicInput.trim(),
          sourceNotes: notesInput.trim(),
          imageBase64: intakeImage?.base64,
          imageMimeType: intakeImage?.mimeType,
        }),
      });
      const parsed = await readApiJson(response);
      if (!parsed.ok || !parsed.data) {
        setBuildError(parsed.error || 'Could not build diagnostic session. Please try again.');
        return;
      }
      const data = parsed.data;

      const generated: DiagnosticSession = {
        id: `sess-${Date.now()}`,
        ...data.session,
        sourcePreview: topicInput.trim() || intakeImage?.name || 'Uploaded material',
      };
      launchSession(generated);
    } catch {
      setBuildError('Network error while building your session. Please try again.');
    } finally {
      setBuilding(false);
    }
  };

  const handlePickIntakeImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const img = await readImageFile(file);
      setIntakeImage({ ...img, name: file.name });
      setBuildError(null);
    } catch (err) {
      setBuildError(err instanceof Error ? err.message : 'Unable to attach image.');
    } finally {
      e.target.value = '';
    }
  };

  const handlePickTeachImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const img = await readImageFile(file);
      setTeachImage({ ...img, name: file.name });
      setXrayError(null);
    } catch (err) {
      setXrayError(err instanceof Error ? err.message : 'Unable to attach image.');
    } finally {
      e.target.value = '';
    }
  };

  const handleRunXRay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    if (teachText.trim().length < 15 && !teachImage) {
      setXrayError('Write at least two short sentences in your own words (or upload a photo of your notes).');
      return;
    }

    setXrayLoading(true);
    setXrayError(null);

    try {
      const response = await fetch('/api/xray', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: session.title,
          domain: session.domain,
          promptAsked: session.teachBackPrompt,
          explanation: teachText.trim(),
          statedConfidence,
          nodes: session.nodes,
          imageBase64: teachImage?.base64,
          imageMimeType: teachImage?.mimeType,
        }),
      });
      const parsed = await readApiJson(response);
      if (!parsed.ok || !parsed.data) {
        setXrayError(parsed.error || 'Could not run the Teach-Back X-Ray.');
        return;
      }
      const result = parsed.data.xray as XRayResult;
      setXrayResult(result);

      const flaggedNode = session.nodes.find((n) => n.id === result.flaggedNodeId);
      const recordId = `ev-${session.id}`;
      setEvidenceSavedId(recordId);
      onRecordEvidence({
        id: recordId,
        createdAt: new Date().toISOString(),
        sessionTitle: session.title,
        domain: session.domain,
        misconceptionLabel: result.misconceptionLabel,
        flaggedNodeTitle: flaggedNode?.title ?? session.title,
        statedConfidence: result.statedConfidence,
        baselineClarity: result.clarityScore,
        calibrationDelta: result.calibrationDelta,
        buzzwords: result.buzzwordsDetected.map((b) => b.term),
        initialExplanation: teachText.trim() || `[Uploaded handwritten explanation: ${teachImage?.name}]`,
        keyTakeaway: result.socraticQuestion,
      });
    } catch {
      setXrayError('Network error while running X-Ray. Please try again.');
    } finally {
      setXrayLoading(false);
    }
  };

  const handleCheckTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    if (transferText.trim().length < 15) {
      setTransferError('Write a couple of sentences explaining what happens in the new scenario.');
      return;
    }

    setTransferLoading(true);
    setTransferError(null);

    try {
      const response = await fetch('/api/check-transfer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: session.title,
          transferPrompt: session.transferChallenge.prompt,
          keyLink: session.transferChallenge.whatStrongAnswerCovers,
          baselineExplanation: teachText.trim(),
          baselineClarity: xrayResult?.clarityScore ?? 50,
          transferAnswer: transferText.trim(),
        }),
      });
      const parsed = await readApiJson(response);
      if (!parsed.ok || !parsed.data) {
        setTransferError(parsed.error || 'Could not evaluate your transfer answer.');
        return;
      }
      const result = parsed.data.result as TransferResult;
      setTransferResult(result);

      const flaggedNode = session.nodes.find((n) => n.id === xrayResult?.flaggedNodeId);
      const recordId = evidenceSavedId ?? `ev-${session.id}`;
      setEvidenceSavedId(recordId);
      onRecordEvidence({
        id: recordId,
        createdAt: new Date().toISOString(),
        sessionTitle: session.title,
        domain: session.domain,
        misconceptionLabel: xrayResult?.misconceptionLabel ?? 'Transfer checked',
        flaggedNodeTitle: flaggedNode?.title ?? session.title,
        statedConfidence: xrayResult?.statedConfidence ?? statedConfidence,
        baselineClarity: xrayResult?.clarityScore ?? 50,
        calibrationDelta: xrayResult?.calibrationDelta ?? 0,
        postClarity: result.postClarityScore,
        growthDelta: result.growthDelta,
        transferred: result.transferred,
        buzzwords: xrayResult?.buzzwordsDetected.map((b) => b.term) ?? [],
        initialExplanation: teachText.trim() || 'Started at Transfer Check',
        transferAnswer: transferText.trim(),
        keyTakeaway: result.growthComparison,
      });
    } catch {
      setTransferError('Network error while checking transfer. Please try again.');
    } finally {
      setTransferLoading(false);
    }
  };

  // -------------------- INTAKE VIEW --------------------
  if (!session) {
    return (
      <div className="bg-[#F7F8FA]">
        {/* Hero + Universal Drop-In Composer */}
        <section className="max-w-[1200px] mx-auto px-6 pt-10 pb-14 lg:pt-14">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <p className="rw-enter-up text-sm text-[#475569] mb-3">
                Diagnose misconceptions
                <span className="mx-2 text-[#94A3B8]" aria-hidden="true">·</span>
                Unpack hollow buzzwords
                <span className="mx-2 text-[#94A3B8]" aria-hidden="true">·</span>
                Prove real transfer
              </p>

              <h1 className="rw-enter-up rw-delay-1 font-display text-[clamp(2.35rem,4.2vw,3.55rem)] leading-[1.08] font-normal tracking-[-0.015em] text-[#0F172A] max-w-[18ch]">
                Find out what you actually understand, before the exam does.
              </h1>

              <p className="rw-enter-up rw-delay-2 mt-4 text-[15px] leading-[1.65] text-[#334155] max-w-[58ch]">
                High grades often reward memorizing steps until the question changes wording. Drop
                in any topic, messy lecture notes, or a photo of your homework to stress-test your
                reasoning and rebuild missing links at the root.
              </p>

              {/* Drop Anything In Form */}
              <form
                onSubmit={handleBuildSession}
                className="rw-enter-up rw-delay-3 mt-7 bg-[#FFFFFF] border border-[#CBD5E1] rounded-xl p-4 sm:p-5 shadow-xs space-y-4 transition-shadow duration-200 focus-within:shadow-md focus-within:border-[#93C5FD]"
              >
                <div>
                  <label htmlFor="studio-topic" className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                    What are you trying to truly understand?
                  </label>
                  <input
                    id="studio-topic"
                    type="text"
                    value={topicInput}
                    onChange={(e) => setTopicInput(e.target.value)}
                    placeholder="Type any topic, question, or theorem (e.g., Why seasons happen, Recursion, Buffers)..."
                    className="w-full px-3.5 py-2.5 text-sm text-[#0F172A] bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg focus:border-[#1D4ED8] focus:bg-[#FFFFFF] outline-none transition-colors"
                  />
                </div>

                {showNotesBox && (
                  <div className="rw-enter-up">
                    <label htmlFor="studio-notes" className="block text-xs font-medium text-[#475569] mb-1.5">
                      Paste lecture notes, textbook excerpt, or a tricky homework problem
                    </label>
                    <textarea
                      id="studio-notes"
                      rows={3}
                      value={notesInput}
                      onChange={(e) => setNotesInput(e.target.value)}
                      placeholder="Optional: paste your actual study material so Rootwork targets its exact reasoning traps..."
                      className="w-full px-3.5 py-2.5 text-sm text-[#0F172A] bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg focus:border-[#1D4ED8] focus:bg-[#FFFFFF] outline-none resize-y transition-colors"
                    />
                  </div>
                )}

                {intakeImage && (
                  <div className="rw-enter-scale flex items-center justify-between gap-3 p-2.5 bg-[#F1F5F9] rounded-lg">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={intakeImage.previewUrl}
                        alt="Attached study material preview"
                        className="w-11 h-11 rounded object-cover border border-[#CBD5E1] shrink-0"
                      />
                      <span className="text-xs font-medium text-[#0F172A] truncate">
                        {intakeImage.name}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIntakeImage(null)}
                      aria-label="Remove attached image"
                      className="p-1.5 text-[#475569] hover:text-[#B91C1C]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      ref={intakeFileRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handlePickIntakeImage}
                      className="sr-only"
                    />
                    <button
                      type="button"
                      onClick={() => intakeFileRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#334155] bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded-lg whitespace-nowrap"
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      Upload photo
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowNotesBox((prev) => !prev)}
                      className="text-xs font-medium text-[#475569] hover:text-[#0F172A] underline underline-offset-2 whitespace-nowrap"
                    >
                      {showNotesBox ? 'Hide pasted notes' : 'Paste notes / problem'}
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={building}
                    className="rw-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-[#93C5FD] rounded-lg whitespace-nowrap min-h-[42px] group"
                  >
                    {building ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Building diagnostic...
                      </>
                    ) : (
                      <>
                        Stress-Test Topic
                        <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                      </>
                    )}
                  </button>
                </div>

                {buildError && (
                  <p role="alert" className="rw-enter-up text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2">
                    {buildError}
                  </p>
                )}
              </form>

              {/* Quick suggestion text links */}
              <div className="rw-enter-up rw-delay-4 mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#475569]">
                <span className="font-medium text-[#64748B]">Try:</span>
                {QUICK_STARTER_TOPICS.slice(0, 3).map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => setTopicInput(prompt)}
                    className="hover:text-[#1D4ED8] underline underline-offset-2 decoration-[#CBD5E1] hover:decoration-[#1D4ED8] text-left"
                  >
                    {prompt.length > 42 ? `${prompt.slice(0, 41)}…` : prompt}
                  </button>
                ))}
              </div>
            </div>

            {/* Right editorial hero visual */}
            <div className="lg:col-span-5 hidden lg:block">
              <div className="rw-enter-scale rw-delay-2 h-full min-h-[380px] rounded-xl overflow-hidden border border-[#E2E8F0] bg-[#E2E8F0] group shadow-xs">
                {!heroImgFailed ? (
                  <img
                    src={HERO_IMAGE}
                    alt="Sunlit seminar desk with hand-drawn prerequisite concept map, steel compass, and ruler"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-[#F1F5F9] to-[#DBEAFE] text-[#334155]">
                    <GitBranch className="rw-float w-10 h-10 mb-3 text-[#1D4ED8]" />
                    <p className="font-display text-lg">Rootwork Studio</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 4-Stage Learning Science Loop Strip */}
          <div className="mt-14 pt-8 pb-8 border-t border-b border-[#E2E8F0] grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="rw-enter-up rw-delay-1">
              <p className="font-mono text-xs text-[#64748B]">01 / Teach Back X-Ray</p>
              <h2 className="mt-1.5 text-base font-semibold text-[#0F172A]">
                Catch Hollow Buzzwords
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-[#475569]">
                Checks every sentence of your own explanation and exposes overconfident blind spots.
              </p>
            </div>
            <div className="rw-enter-up rw-delay-2">
              <p className="font-mono text-xs text-[#64748B]">02 / Prerequisite Map</p>
              <h2 className="mt-1.5 text-base font-semibold text-[#0F172A]">
                Trace the Broken Root
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-[#475569]">
                Generates a live dependency graph for any subject and pins your exact missing link.
              </p>
            </div>
            <div className="rw-enter-up rw-delay-3">
              <p className="font-mono text-xs text-[#64748B]">03 / Causal Prediction Lab</p>
              <h2 className="mt-1.5 text-base font-semibold text-[#0F172A]">
                Predict Before Revealing
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-[#475569]">
                Forces you to commit to causal directions first, turning passive reading into discovery.
              </p>
            </div>
            <div className="rw-enter-up rw-delay-4">
              <p className="font-mono text-xs text-[#64748B]">04 / Far-Transfer Proof</p>
              <h2 className="mt-1.5 text-base font-semibold text-[#0F172A]">
                Measure Real Readiness
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-[#475569]">
                Verifies your fix in a brand-new scenario and records Before vs. After growth.
              </p>
            </div>
          </div>
        </section>

        {/* Instant 1-Click Case Studies (0ms load) */}
        <section className="max-w-[1200px] mx-auto px-6 pb-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-sm text-[#64748B] mb-1.5">Instant diagnostic cases</p>
              <h2 className="font-display text-3xl font-normal tracking-tight text-[#0F172A]">
                Or launch a classic exam blind spot right now
              </h2>
            </div>
            <p className="text-xs text-[#64748B]">Opens instantly · Full X-Ray, Map, Lab & Transfer</p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
            {PRESET_SESSIONS.map((preset, idx) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => launchSession(preset)}
                className={`rw-enter-up rw-card-lift text-left flex flex-col justify-between p-5 bg-[#FFFFFF] border border-[#E2E8F0] hover:border-[#1D4ED8] rounded-xl group rw-delay-${Math.min(idx + 1, 5)}`}
              >
                <div>
                  <p className="text-xs text-[#64748B]">
                    {preset.domain}
                    {preset.builtinLab !== 'none' && (
                      <>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>Visual lab</span>
                      </>
                    )}
                  </p>
                  <h3 className="mt-2 font-display text-lg font-normal leading-snug text-[#0F172A] group-hover:text-[#1D4ED8] transition-colors">
                    {preset.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#475569]">
                    {preset.examTrapSummary}
                  </p>
                </div>

                <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8]">
                  Launch stress-test
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
    );
  }

  // -------------------- ACTIVE 4-STAGE SESSION --------------------
  const flaggedNode: DynamicNode | undefined = session.nodes.find(
    (n) => n.id === xrayResult?.flaggedNodeId
  );

  return (
    <section className="max-w-[1200px] mx-auto px-6 py-8 lg:py-10">
      {/* Session Header & Stepper */}
      <div className="pb-6 border-b border-[#E2E8F0]">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div>
            <p className="text-xs text-[#64748B]">
              {session.domain}
              <span className="mx-1.5" aria-hidden="true">·</span>
              Active Stress-Test
              <span className="mx-1.5" aria-hidden="true">·</span>
              Saved locally
            </p>
            <h1 className="mt-1 font-display text-3xl font-normal tracking-tight text-[#0F172A]">
              {session.title}
            </h1>
            <p className="mt-1.5 text-sm text-[#475569] max-w-[68ch]">
              {session.coreQuestion}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              resetActiveProgress();
              onSetSession(null);
            }}
            className="text-xs font-medium text-[#475569] hover:text-[#0F172A] underline underline-offset-2 self-start whitespace-nowrap py-1"
          >
            Switch topic
          </button>
        </div>

        {/* 4-Stage Horizontal Stepper */}
        <nav
          aria-label="Diagnostic session stages"
          className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-2"
        >
          {STAGE_STEPS.map((s) => {
            const isCurrent = stage === s.id;
            const isDone =
              (s.id === 'teach' && Boolean(xrayResult)) ||
              (s.id === 'transfer' && Boolean(transferResult));
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onSetStage(s.id)}
                className={`flex items-center gap-2.5 px-4 py-2.5 rounded-lg border text-left ${
                  isCurrent
                    ? 'rw-pop bg-[#FFFFFF] border-[#1D4ED8] text-[#0F172A] shadow-xs'
                    : isDone
                      ? 'bg-[#ECFDF5]/60 border-[#A7F3D0] text-[#065F46] hover:bg-[#ECFDF5]'
                      : 'bg-[#F1F5F9]/70 border-transparent text-[#475569] hover:bg-[#E2E8F0]/70'
                }`}
              >
                <span className="font-mono text-xs font-semibold tabular-nums">
                  {isDone && !isCurrent ? '✓' : s.num}
                </span>
                <span className="text-xs font-semibold whitespace-nowrap">{s.label}</span>
              </button>
            );
          })}
        </nav>
        <div className="mt-3 h-1 w-full bg-[#E2E8F0] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#1D4ED8] origin-left transition-transform duration-500 ease-out"
            style={{
              transform: `scaleX(${(STAGE_STEPS.findIndex((s) => s.id === stage) + 1) / STAGE_STEPS.length})`,
            }}
          />
        </div>
      </div>

      {/* STAGE 1: Teach-Back Feynman X-Ray */}
      {stage === 'teach' && (
        <div key="stage-teach" className="rw-enter-up mt-8 grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-6 bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl p-6 lg:p-7">
            <form onSubmit={handleRunXRay} className="space-y-5">
              <div>
                <p className="text-xs font-semibold text-[#1D4ED8]">Step 1 · Cold baseline</p>
                <h2 className="mt-1.5 text-lg font-semibold leading-snug text-[#0F172A]">
                  {session.teachBackPrompt}
                </h2>
                <p className="mt-2 text-xs text-[#64748B]">
                  No penalties here. The X-Ray separates genuine causal clarity from memorized buzzwords.
                </p>
              </div>

              {/* Stated Confidence Calibration Slider */}
              <div className="p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg">
                <div className="flex items-center justify-between text-xs mb-2">
                  <label htmlFor="conf-slider" className="font-semibold text-[#0F172A]">
                    How confident are you in your explanation?
                  </label>
                  <span className="font-mono font-semibold text-[#1D4ED8] tabular-nums">
                    {statedConfidence}%
                  </span>
                </div>
                <input
                  id="conf-slider"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={statedConfidence}
                  onChange={(e) => setStatedConfidence(Number(e.target.value))}
                  className="studio-slider"
                />
                <div className="mt-1.5 flex justify-between text-[10px] text-[#64748B]">
                  <span>0% Guessing</span>
                  <span>50% Half-sure</span>
                  <span>100% Exam-ready</span>
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="teach-textarea" className="text-xs font-medium text-[#475569]">
                    Your explanation in plain words
                  </label>
                  {session.sampleFlawedTeachBack && (
                    <button
                      type="button"
                      onClick={() => {
                        setStatedConfidence(session.sampleFlawedTeachBack!.confidence);
                        setTeachText(session.sampleFlawedTeachBack!.text);
                        setXrayError(null);
                      }}
                      className="text-xs font-medium text-[#1D4ED8] hover:underline underline-offset-2"
                    >
                      Try sample flawed explanation
                    </button>
                  )}
                </div>
                <textarea
                  id="teach-textarea"
                  rows={6}
                  value={teachText}
                  onChange={(e) => setTeachText(e.target.value)}
                  placeholder="Write your honest explanation as if teaching a 10th grader..."
                  className="w-full px-3.5 py-3 text-sm leading-relaxed text-[#0F172A] bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus:border-[#1D4ED8] focus:bg-[#FFFFFF] outline-none resize-y"
                />
              </div>

              {teachImage && (
                <div className="flex items-center justify-between gap-3 p-2.5 bg-[#F1F5F9] rounded-lg">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={teachImage.previewUrl}
                      alt="Handwritten work preview"
                      className="w-10 h-10 rounded object-cover border border-[#CBD5E1]"
                    />
                    <span className="text-xs font-medium text-[#0F172A] truncate">
                      {teachImage.name}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTeachImage(null)}
                    aria-label="Remove handwritten image"
                    className="p-1 text-[#475569] hover:text-[#B91C1C]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <input
                    ref={teachFileRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handlePickTeachImage}
                    className="sr-only"
                  />
                  <button
                    type="button"
                    onClick={() => teachFileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#334155] bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded-lg transition-colors"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    Attach handwritten note
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={xrayLoading}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-[#93C5FD] rounded-lg transition-colors whitespace-nowrap min-h-[42px]"
                >
                  {xrayLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Scanning reasoning...
                    </>
                  ) : (
                    'Run Reasoning X-Ray'
                  )}
                </button>
              </div>

              {xrayError && (
                <p role="alert" className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3.5 py-2.5">
                  {xrayError}
                </p>
              )}
            </form>
          </div>

          {/* Right: X-Ray Output */}
          <div className="lg:col-span-6">
            {!xrayResult ? (
              xrayLoading ? (
                <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl p-8 space-y-5">
                  <p className="text-xs font-semibold text-[#1D4ED8]">Scanning your explanation...</p>
                  <div className="space-y-3">
                    <div className="rw-shimmer h-5 w-2/3 rounded bg-[#E2E8F0]" />
                    <div className="rw-shimmer h-4 w-full rounded bg-[#F1F5F9]" />
                    <div className="rw-shimmer h-4 w-5/6 rounded bg-[#F1F5F9]" />
                  </div>
                  <div className="pt-4 border-t border-[#E2E8F0] space-y-3">
                    <div className="rw-shimmer h-16 w-full rounded-lg bg-[#F1F5F9]" />
                    <div className="rw-shimmer h-16 w-full rounded-lg bg-[#F1F5F9]" />
                  </div>
                </div>
              ) : (
                <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl p-8 space-y-5">
                  <p className="text-xs font-semibold text-[#64748B]">What the X-Ray looks for</p>
                  <div className="space-y-4">
                    <div>
                      <p className="text-sm font-semibold text-[#0F172A]">Illusion of Competence Gap</p>
                      <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                        Compares your stated confidence (%) against actual causal clarity to catch
                        the dangerous blind spots high test scores hide.
                      </p>
                    </div>
                    <div className="pt-4 border-t border-[#E2E8F0]">
                      <p className="text-sm font-semibold text-[#0F172A]">Hollow Buzzword Detection</p>
                      <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                        Flags jargon you dropped (like “inertia”, “equilibrium”, or “diffusion”)
                        without actually explaining the cause-and-effect behind it.
                      </p>
                    </div>
                    <div className="pt-4 border-t border-[#E2E8F0]">
                      <p className="text-sm font-semibold text-[#0F172A]">Root Prerequisite Pinpoint</p>
                      <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                        Maps your exact slip back to the specific foundation node in Step 2 so you
                        fix the root, not just the surface symptom.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSetStage('map')}
                    className="text-xs font-medium text-[#1D4ED8] hover:underline underline-offset-2"
                  >
                    Skip ahead to view the Prerequisite Map →
                  </button>
                </div>
              )
            ) : (
              <div className="rw-enter-scale bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl p-6 lg:p-7 space-y-6">
                <div>
                  <p
                    className={`text-xs font-semibold ${
                      xrayResult.calibrationDelta >= 20
                        ? 'text-[#991B1B]'
                        : xrayResult.calibrationDelta <= -20
                          ? 'text-[#1D4ED8]'
                          : 'text-[#065F46]'
                    }`}
                  >
                    {xrayResult.calibrationLabel}
                    <span className="mx-1.5 text-[#94A3B8]" aria-hidden="true">·</span>
                    {xrayResult.misconceptionLabel}
                  </p>
                  <h3 className="mt-1 font-display text-2xl font-normal text-[#0F172A]">
                    {xrayResult.verdictHeadline}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#334155]">
                    {xrayResult.overallSummary}
                  </p>
                </div>

                {/* Confidence vs Clarity Dual Calibration Bars */}
                <div className="p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg space-y-3">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-[#475569]">Stated confidence</span>
                      <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                        {xrayResult.statedConfidence}%
                      </span>
                    </div>
                    <div className="h-2.5 bg-[#E2E8F0] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#475569] rounded-full transition-all duration-300"
                        style={{ width: `${xrayResult.statedConfidence}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-[#475569]">Causal clarity (X-Ray)</span>
                      <span className="font-mono font-semibold text-[#1D4ED8] tabular-nums">
                        {xrayResult.clarityScore}%
                      </span>
                    </div>
                    <div className="h-2.5 bg-[#E2E8F0] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          xrayResult.clarityScore >= 75
                            ? 'bg-[#059669]'
                            : xrayResult.clarityScore >= 45
                              ? 'bg-[#B45309]'
                              : 'bg-[#B91C1C]'
                        }`}
                        style={{ width: `${xrayResult.clarityScore}%` }}
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-[#64748B] font-mono tabular-nums">
                    Calibration gap:{' '}
                    {xrayResult.calibrationDelta >= 0
                      ? `+${xrayResult.calibrationDelta} pts overconfident`
                      : `${xrayResult.calibrationDelta} pts underconfident`}
                  </p>
                </div>

                {/* Sentence-level X-Ray Highlights */}
                {xrayResult.segments.length > 0 && (
                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold text-[#0F172A]">Phrase-by-phrase X-Ray</p>
                    {xrayResult.segments.map((seg, i) => {
                      const cls =
                        seg.status === 'solid'
                          ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                          : seg.status === 'buzzword'
                            ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                            : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]';
                      const tag =
                        seg.status === 'solid'
                          ? 'Solid causal link'
                          : seg.status === 'buzzword'
                            ? 'Buzzword to unpack'
                            : 'Broken link';
                      return (
                        <div key={i} className={`p-3 rounded-lg border text-xs leading-relaxed ${cls}`}>
                          <p className="font-semibold">{tag}</p>
                          <p className="mt-1 italic text-[#0F172A]">“{seg.quote}”</p>
                          <p className="mt-1 text-[#334155]">{seg.note}</p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Hollow Buzzwords */}
                {xrayResult.buzzwordsDetected.length > 0 && (
                  <div className="pt-4 border-t border-[#E2E8F0]">
                    <p className="text-xs font-semibold text-[#0F172A] mb-2">
                      Terms dropped without explaining how they work
                    </p>
                    <ul className="space-y-1.5 text-xs text-[#334155]">
                      {xrayResult.buzzwordsDetected.map((bw, idx) => (
                        <li key={idx}>
                          <strong className="font-semibold text-[#92400E]">{bw.term}:</strong>{' '}
                          {bw.whyHollow}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Next Step Actions */}
                <div className="p-4 bg-[#EFF6FF] rounded-lg space-y-2 text-xs">
                  <p className="font-semibold text-[#1E3A8A]">Next question to sit with</p>
                  <p className="text-[#0F172A] leading-relaxed">{xrayResult.socraticQuestion}</p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onSetStage('map')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap"
                  >
                    Trace Root on Map
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenCoach(
                        session.title,
                        session.domain,
                        `In my explanation, I hit this snag (${xrayResult.misconceptionLabel}): "${teachText.trim()}". Can you nudge me on: ${xrayResult.socraticQuestion}`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-[#1D4ED8] bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-lg transition-colors whitespace-nowrap"
                  >
                    <MessageSquareText className="w-4 h-4" />
                    Coach me gently
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* STAGE 2: Dynamic Prerequisite Map */}
      {stage === 'map' && (
        <div key="stage-map" className="rw-enter-up mt-8">
          <DynamicGraph
            nodes={session.nodes}
            flaggedNodeId={xrayResult?.flaggedNodeId}
            onContinueToLab={() => onSetStage('lab')}
            onAskCoachAboutNode={(node) =>
              onOpenCoach(
                node.title,
                session.domain,
                `Can you help me unpack "${node.title}" so I avoid this trap: ${node.commonMisconception}`
              )
            }
          />
        </div>
      )}

      {/* STAGE 3: Predict-Observe-Explain Causal Lab (+ optional rich simulation) */}
      {stage === 'lab' && (
        <div key="stage-lab" className="rw-enter-up mt-8 space-y-6">
          {session.builtinLab !== 'none' && (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="inline-flex items-center p-1 bg-[#E2E8F0]/80 rounded-lg">
                <button
                  type="button"
                  onClick={() => setLabView('causal')}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-md ${
                    labView === 'causal'
                      ? 'bg-[#FFFFFF] text-[#0F172A] shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  Predict-Observe-Explain Lab
                </button>
                <button
                  type="button"
                  onClick={() => setLabView('sim')}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-md ${
                    labView === 'sim'
                      ? 'bg-[#FFFFFF] text-[#0F172A] shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  Interactive Visual Simulation
                </button>
              </div>
              {xrayResult?.labSuggestion && (
                <p className="text-xs text-[#475569]">Try: {xrayResult.labSuggestion}</p>
              )}
            </div>
          )}

          {labView === 'causal' || session.builtinLab === 'none' ? (
            <div key="lab-causal" className="rw-enter-scale">
              <CustomCausalLab
                spec={session.causalLab}
                onContinue={() => onSetStage('transfer')}
                continueLabel="Prove It Transfers"
              />
            </div>
          ) : (
            <div key="lab-sim" className="rw-enter-scale space-y-5">
              {session.builtinLab === 'calculus' && <CalculusSim />}
              {session.builtinLab === 'mechanics' && <MechanicsSim />}
              {session.builtinLab === 'biochem' && <BohrEffectSim />}
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => onSetStage('transfer')}
                  className="rw-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg"
                >
                  Prove It Transfers
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* STAGE 4: Far-Transfer Check & Before/After Delta */}
      {stage === 'transfer' && (
        <div key="stage-transfer" className="rw-enter-up mt-8 grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl p-6 lg:p-8 space-y-5">
            <div>
              <p className="text-xs font-semibold text-[#1D4ED8]">
                {session.transferChallenge.contextLabel}
              </p>
              <h2 className="mt-1.5 font-display text-2xl font-normal text-[#0F172A]">
                Novel Far-Transfer Challenge
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#0F172A]">
                {session.transferChallenge.prompt}
              </p>
            </div>

            {showTransferHint && (
              <div className="p-3.5 bg-[#FFFBEB] border border-[#FDE68A] rounded-lg text-xs text-[#92400E]">
                <strong>Gentle nudge:</strong> {session.transferChallenge.hint}
              </div>
            )}

            <form onSubmit={handleCheckTransfer} className="space-y-4">
              <div>
                <label htmlFor="transfer-answer" className="sr-only">
                  Your far-transfer answer
                </label>
                <textarea
                  id="transfer-answer"
                  rows={5}
                  value={transferText}
                  onChange={(e) => setTransferText(e.target.value)}
                  placeholder="Apply the causal mechanism you repaired to this brand-new situation..."
                  className="w-full px-3.5 py-3 text-sm leading-relaxed text-[#0F172A] bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus:border-[#1D4ED8] focus:bg-[#FFFFFF] outline-none resize-y"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setShowTransferHint((p) => !p)}
                  className="text-xs font-medium text-[#475569] hover:text-[#0F172A] underline underline-offset-2"
                >
                  {showTransferHint ? 'Hide nudge' : 'Need a gentle nudge?'}
                </button>

                <button
                  type="submit"
                  disabled={transferLoading}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-[#93C5FD] rounded-lg transition-colors whitespace-nowrap"
                >
                  {transferLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Verifying transfer...
                    </>
                  ) : (
                    'Verify Understanding'
                  )}
                </button>
              </div>

              {transferError && (
                <p role="alert" className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3.5 py-2.5">
                  {transferError}
                </p>
              )}
            </form>
          </div>

          {/* Right: Before vs. After Delta Card */}
          <div className="lg:col-span-5">
            {!transferResult ? (
              <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl p-6 space-y-4">
                <p className="text-xs font-semibold text-[#64748B]">Why test far transfer?</p>
                <p className="text-sm leading-relaxed text-[#334155]">
                  Repeating a textbook definition proves memory, not readiness. Applying the same
                  root principle to an unfamiliar context reveals whether your mental model truly
                  holds up.
                </p>
                {xrayResult && (
                  <div className="pt-4 border-t border-[#E2E8F0] text-xs space-y-1 text-[#475569]">
                    <p>
                      Cold baseline clarity:{' '}
                      <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                        {xrayResult.clarityScore}%
                      </span>
                    </p>
                    <p>
                      Root concept targeted:{' '}
                      <span className="font-medium text-[#0F172A]">
                        {flaggedNode?.title ?? session.title}
                      </span>
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl p-6 lg:p-7 space-y-5">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2
                    className={`w-5 h-5 shrink-0 mt-0.5 ${
                      transferResult.transferred === 'strong'
                        ? 'text-[#059669]'
                        : transferResult.transferred === 'partial'
                          ? 'text-[#B45309]'
                          : 'text-[#B91C1C]'
                    }`}
                  />
                  <div>
                    <p className="text-xs font-semibold text-[#64748B]">
                      {transferResult.transferred === 'strong'
                        ? 'Strong transfer verified'
                        : transferResult.transferred === 'partial'
                          ? 'Partial transfer'
                          : 'Revisit the root link'}
                    </p>
                    <h3 className="mt-0.5 font-display text-xl font-normal text-[#0F172A]">
                      {transferResult.headline}
                    </h3>
                  </div>
                </div>

                {/* Before vs After Shift */}
                <div className="grid grid-cols-3 gap-3 p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg text-center">
                  <div>
                    <p className="text-[10px] text-[#64748B]">Baseline</p>
                    <p className="font-mono text-lg font-semibold text-[#334155] tabular-nums">
                      {xrayResult?.clarityScore ?? 50}%
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#64748B]">Transfer</p>
                    <p className="font-mono text-lg font-semibold text-[#1D4ED8] tabular-nums">
                      {transferResult.postClarityScore}%
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#64748B]">Shift</p>
                    <p
                      className={`font-mono text-lg font-semibold tabular-nums ${
                        transferResult.growthDelta >= 0 ? 'text-[#059669]' : 'text-[#B91C1C]'
                      }`}
                    >
                      {transferResult.growthDelta >= 0
                        ? `+${transferResult.growthDelta}`
                        : transferResult.growthDelta}
                    </p>
                  </div>
                </div>

                <div className="space-y-3 text-sm leading-relaxed text-[#334155]">
                  <p>{transferResult.evidenceSummary}</p>
                  <p className="text-xs bg-[#EFF6FF] text-[#1E3A8A] p-3.5 rounded-lg">
                    <strong className="font-semibold">Growth check:</strong>{' '}
                    {transferResult.growthComparison}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={onOpenEvidence}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors"
                  >
                    View Evidence Report
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetSession(null)}
                    className="text-xs font-medium text-[#475569] hover:text-[#0F172A] underline underline-offset-2"
                  >
                    Test another topic
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

// --- Interactive Concept Labs View ---

interface LabsViewProps {
  activeDomain: DomainId;
  activeSession: DiagnosticSession | null;
  onChangeDomain: (domainId: DomainId) => void;
  onOpenStudio: () => void;
}

export function LabsView({
  activeDomain,
  activeSession,
  onChangeDomain,
  onOpenStudio,
}: LabsViewProps) {
  const domain = LAB_DOMAINS.find((d) => d.id === activeDomain) ?? LAB_DOMAINS[0];

  return (
    <section className="max-w-[1200px] mx-auto px-6 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E2E8F0]">
        <div>
          <p className="text-sm text-[#64748B] mb-2">Explain and Explore</p>
          <h1 className="font-display text-3xl sm:text-4xl font-normal tracking-tight text-[#0F172A]">
            Interactive Concept Labs
          </h1>
          <p className="mt-2 text-[15px] text-[#475569] max-w-[60ch]">
            Manipulate parameters directly to watch abstract formulas behave as physical,
            mathematical, and biological systems.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Choose interactive lab"
          className="inline-flex items-center p-1 bg-[#E2E8F0]/70 rounded-lg self-start"
        >
          {LAB_DOMAINS.map((d) => (
            <button
              key={d.id}
              type="button"
              role="tab"
              aria-selected={d.id === domain.id}
              onClick={() => onChangeDomain(d.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap transition-colors ${
                d.id === domain.id
                  ? 'bg-[#FFFFFF] text-[#0F172A] shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {d.shortTitle}
            </button>
          ))}
        </div>
      </div>

      <div key={domain.id} className="rw-enter-up mt-8">
        {domain.id === 'calculus' && <CalculusSim />}
        {domain.id === 'mechanics' && <MechanicsSim />}
        {domain.id === 'biochem' && <BohrEffectSim />}
      </div>

      {/* Show learner's active custom causal lab if one exists */}
      {activeSession && (
        <div className="mt-12 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs text-[#64748B]">From your active Studio session</p>
              <h2 className="font-display text-2xl font-normal text-[#0F172A]">
                {activeSession.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenStudio}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1D4ED8] hover:underline underline-offset-2"
            >
              Return to full stress-test
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          <CustomCausalLab spec={activeSession.causalLab} />
        </div>
      )}
    </section>
  );
}

// --- Socratic Coach View ---

interface CoachViewProps {
  initialTopic?: string;
  initialDomain?: string;
  initialStarter?: string;
}

const MOODS: { id: LearnerMood; label: string; desc: string }[] = [
  { id: 'curious', label: 'Curious', desc: 'Push deeper on why things behave this way.' },
  { id: 'stuck', label: 'Slightly stuck', desc: 'Calm pacing, one step at a time.' },
  { id: 'frustrated', label: 'Frustrated', desc: 'Slow down, simplify, remove all pressure.' },
];

const HINT_LADDER: { level: HintLevel; label: string; desc: string }[] = [
  { level: 1, label: '1. Gentle nudge', desc: 'One focusing question that never spoils it.' },
  { level: 2, label: '2. Analogy', desc: 'Vivid everyday parallel exposing the link.' },
  { level: 3, label: '3. Walkthrough', desc: '3 crisp causal steps + quick check.' },
];

const STARTER_PROMPTS = [
  {
    topic: 'Interest Rates & Inflation',
    domain: 'Macroeconomics',
    prompt: 'I keep memorizing "higher rates cool inflation," but I cannot picture how a bank rate stops groceries from getting pricier.',
  },
  {
    topic: 'Zero Net Force & Steady Motion',
    domain: 'Physics',
    prompt: 'If forward push and friction cancel to zero, why does the cart keep rolling instead of stopping?',
  },
  {
    topic: 'Bohr Shift & Delivery',
    domain: 'Biochemistry',
    prompt: 'Why is LOWER oxygen saturation at the muscle exit actually a GOOD sign during a sprint?',
  },
  {
    topic: 'Recursion Base Case',
    domain: 'Computer Science',
    prompt: 'I understand the syntax of a recursive function, but I lose track of how answers actually come back up the call stack.',
  },
];

export function CoachView({ initialTopic, initialDomain, initialStarter }: CoachViewProps) {
  const [topic, setTopic] = useState(initialTopic || 'General Conceptual Help');
  const [domain, setDomain] = useState(initialDomain || 'Open Topic');
  const [mood, setMood] = useState<LearnerMood>('stuck');
  const [hintLevel, setHintLevel] = useState<HintLevel>(1);
  const [input, setInput] = useState(initialStarter || '');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingHeader, setEditingHeader] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialTopic) setTopic(initialTopic);
    if (initialDomain) setDomain(initialDomain);
    if (initialStarter) setInput(initialStarter);
  }, [initialTopic, initialDomain, initialStarter]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading]);

  const sendMessage = async (overrideText?: string, overrideHint?: HintLevel) => {
    const text = (overrideText ?? input).trim();
    if (!text || loading) return;

    const chosenHint = overrideHint ?? hintLevel;
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
      mood,
      hintLevel: chosenHint,
      timestamp: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setError(null);
    setLoading(true);

    try {
      const response = await fetch('/api/tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domain,
          topic,
          mood,
          hintLevel: chosenHint,
          history: nextHistory.map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const parsed = await readApiJson(response);
      if (!parsed.ok || !parsed.data) {
        setError(parsed.error || 'Could not reach the coach right now.');
        return;
      }
      const reply = String(parsed.data.reply ?? '');

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: reply,
          mood,
          hintLevel: chosenHint,
          timestamp: new Date().toISOString(),
        },
      ]);
    } catch {
      setError('Network error while sending your message. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="max-w-[1200px] mx-auto px-6 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E2E8F0]">
        <div>
          <p className="text-sm text-[#64748B] mb-2">Support and Empower</p>
          <h1 className="font-display text-3xl sm:text-4xl font-normal tracking-tight text-[#0F172A]">
            Adaptive Socratic Coach
          </h1>
          <p className="mt-2 text-[15px] text-[#475569] max-w-[60ch]">
            Set your emotional pace and control how much help you want with the 3-step Hint Ladder.
            Built to keep you moving without stealing the “aha” moment.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setMessages([]);
            setError(null);
            setHintLevel(1);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#334155] bg-[#FFFFFF] border border-[#CBD5E1] hover:bg-[#F8FAFC] rounded-lg self-start whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          New thread
        </button>
      </div>

      <div className="mt-8 grid lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar controls */}
        <aside className="lg:col-span-4 space-y-6">
          {/* Mood Pacing */}
          <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl p-5">
            <h2 className="text-xs font-semibold text-[#64748B] mb-3">Your current state</h2>
            <div className="space-y-2">
              {MOODS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMood(m.id)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-lg border transition-colors ${
                    mood === m.id
                      ? 'bg-[#EFF6FF] border-[#1D4ED8]'
                      : 'bg-[#FFFFFF] border-[#E2E8F0] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <p
                    className={`text-sm font-semibold ${
                      mood === m.id ? 'text-[#1E3A8A]' : 'text-[#0F172A]'
                    }`}
                  >
                    {m.label}
                  </p>
                  <p className="text-xs text-[#475569] mt-0.5">{m.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* 3-Step Hint Ladder */}
          <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl p-5">
            <h2 className="text-xs font-semibold text-[#64748B] mb-3">Hint ladder depth</h2>
            <div className="space-y-2">
              {HINT_LADDER.map((h) => (
                <button
                  key={h.level}
                  type="button"
                  onClick={() => setHintLevel(h.level)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-lg border transition-colors ${
                    hintLevel === h.level
                      ? 'bg-[#F8FAFC] border-[#0F172A]'
                      : 'bg-[#FFFFFF] border-[#E2E8F0] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <p className="text-xs font-semibold text-[#0F172A]">{h.label}</p>
                  <p className="text-[11px] text-[#64748B] mt-0.5">{h.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Starters */}
          <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl p-5">
            <h2 className="text-xs font-semibold text-[#64748B] mb-2">Quick starters</h2>
            <div className="divide-y divide-[#E2E8F0]">
              {STARTER_PROMPTS.map((s) => (
                <button
                  key={s.topic}
                  type="button"
                  onClick={() => {
                    setTopic(s.topic);
                    setDomain(s.domain);
                    void sendMessage(s.prompt, hintLevel);
                  }}
                  className="w-full text-left py-2.5 first:pt-1 last:pb-0 group"
                >
                  <p className="text-[11px] text-[#64748B]">{s.domain}</p>
                  <p className="text-xs font-semibold text-[#0F172A] group-hover:text-[#1D4ED8] transition-colors">
                    {s.topic}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Dialogue Stage */}
        <div className="lg:col-span-8 bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl flex flex-col min-h-[540px] max-h-[720px] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              {editingHeader ? (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={domain}
                    onChange={(e) => setDomain(e.target.value)}
                    aria-label="Subject domain"
                    placeholder="Subject"
                    className="w-32 px-2.5 py-1 text-xs bg-[#FFFFFF] border border-[#CBD5E1] rounded-md text-[#0F172A] outline-none focus:border-[#1D4ED8]"
                  />
                  <input
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    aria-label="Active coaching topic"
                    placeholder="Topic"
                    className="flex-1 min-w-[160px] px-2.5 py-1 text-xs font-medium bg-[#FFFFFF] border border-[#CBD5E1] rounded-md text-[#0F172A] outline-none focus:border-[#1D4ED8]"
                  />
                  <button
                    type="button"
                    onClick={() => setEditingHeader(false)}
                    aria-label="Save topic"
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-[#1D4ED8] rounded-md"
                  >
                    <Check className="w-3 h-3" />
                    Done
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 min-w-0">
                  <div className="min-w-0">
                    <p className="text-xs text-[#64748B] truncate">{domain}</p>
                    <p className="text-sm font-semibold text-[#0F172A] truncate">{topic}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingHeader(true)}
                    aria-label="Edit coaching topic"
                    className="p-1.5 text-[#64748B] hover:text-[#0F172A] hover:bg-[#E2E8F0]/70 rounded-md shrink-0 transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
            <p className="text-xs text-[#475569] whitespace-nowrap">
              {MOODS.find((m) => m.id === mood)?.label}
              <span className="mx-1.5 text-[#CBD5E1]" aria-hidden="true">·</span>
              Level {hintLevel} hint
            </p>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto py-12">
                <p className="font-display text-2xl font-normal text-[#0F172A]">
                  Ask the “why” that still feels fuzzy
                </p>
                <p className="mt-2.5 text-sm leading-relaxed text-[#475569]">
                  Paste a step that feels like magic, pick your frustration level on the left, and
                  climb the Hint Ladder only as far as you need.
                </p>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`rw-enter-up flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed shadow-xs ${
                      msg.role === 'user'
                        ? 'bg-[#1D4ED8] text-white'
                        : 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A]'
                    }`}
                  >
                    {msg.role === 'assistant' && msg.hintLevel && (
                      <p className="text-[10px] font-mono text-[#64748B] mb-1">
                        {msg.hintLevel === 1
                          ? 'Gentle nudge'
                          : msg.hintLevel === 2
                            ? 'Concrete analogy'
                            : 'Step-by-step walkthrough'}
                      </p>
                    )}
                    <p className="whitespace-pre-wrap">{msg.text}</p>
                  </div>
                </div>
              ))
            )}

            {loading && (
              <div className="rw-enter-up flex justify-start">
                <div className="inline-flex items-center gap-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-4 py-3 text-sm text-[#475569]">
                  <span className="inline-flex items-center gap-1" aria-hidden="true">
                    <span className="rw-typing-bar" style={{ animationDelay: '0ms' }} />
                    <span className="rw-typing-bar" style={{ animationDelay: '150ms' }} />
                    <span className="rw-typing-bar" style={{ animationDelay: '300ms' }} />
                  </span>
                  Preparing your Level {hintLevel} response...
                </div>
              </div>
            )}

            {error && (
              <p role="alert" className="text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-4 py-3">
                {error}
              </p>
            )}

            <div ref={endRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="p-4 border-t border-[#E2E8F0] bg-[#FFFFFF] flex items-end gap-3"
          >
            <label htmlFor="coach-input" className="sr-only">
              Message your coach
            </label>
            <textarea
              id="coach-input"
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendMessage();
                }
              }}
              placeholder="Write what feels confusing or ask for the next hint..."
              className="flex-1 px-3.5 py-2.5 text-sm text-[#0F172A] bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus:border-[#1D4ED8] focus:bg-[#FFFFFF] outline-none resize-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 h-[44px] text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-[#93C5FD] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" />
              Send
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}

// --- Evidence Ledger View ---

interface EvidenceViewProps {
  evidence: EvidenceRecord[];
  onDelete: (id: string) => void;
  onResetAll: () => void;
  onStartNewSession: () => void;
}

export function EvidenceView({
  evidence,
  onDelete,
  onResetAll,
  onStartNewSession,
}: EvidenceViewProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [copied, setCopied] = useState(false);

  const transferredRecords = evidence.filter((e) => typeof e.postClarity === 'number');
  const avgBlindSpot =
    evidence.length > 0
      ? Math.round(
          evidence.reduce((sum, e) => sum + e.calibrationDelta, 0) / evidence.length
        )
      : 0;
  const avgGrowth =
    transferredRecords.length > 0
      ? Math.round(
          transferredRecords.reduce((sum, e) => sum + (e.growthDelta ?? 0), 0) /
            transferredRecords.length
        )
      : 0;
  const totalBuzzwords = evidence.reduce((sum, e) => sum + e.buzzwords.length, 0);

  const handleExport = () => {
    const content = exportEvidenceMarkdown(evidence);
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'rootwork-readiness-brief.md';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopyBrief = async () => {
    try {
      await navigator.clipboard.writeText(exportEvidenceMarkdown(evidence));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard blocked in sandbox; fall back cleanly to file download
      handleExport();
    }
  };

  // Calibration scatter plot coordinates (SVG 480x240)
  const plotL = 46;
  const plotR = 24;
  const plotT = 20;
  const plotB = 38;
  const W = 480;
  const H = 240;
  const pw = W - plotL - plotR;
  const ph = H - plotT - plotB;
  const px = (val: number) => plotL + (Math.max(0, Math.min(100, val)) / 100) * pw;
  const py = (val: number) => plotT + (1 - Math.max(0, Math.min(100, val)) / 100) * ph;

  return (
    <section className="max-w-[1200px] mx-auto px-6 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E2E8F0]">
        <div>
          <p className="text-sm text-[#64748B] mb-2">Depth of evaluation & longitudinal proof</p>
          <h1 className="font-display text-3xl sm:text-4xl font-normal tracking-tight text-[#0F172A]">
            Readiness & Calibration Evidence
          </h1>
          <p className="mt-2 text-[15px] text-[#475569] max-w-[62ch]">
            Tracks real shifts between what you thought you knew, what the X-Ray uncovered, and
            how well your model survived a novel transfer scenario.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 self-start">
          <button
            type="button"
            disabled={evidence.length === 0}
            onClick={() => void handleCopyBrief()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#0F172A] bg-[#FFFFFF] border border-[#CBD5E1] hover:bg-[#F8FAFC] disabled:opacity-50 rounded-lg whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#059669]" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy Brief'}
          </button>

          <button
            type="button"
            disabled={evidence.length === 0}
            onClick={handleExport}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0F172A] bg-[#FFFFFF] border border-[#CBD5E1] hover:bg-[#F8FAFC] disabled:opacity-50 rounded-lg whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export Study Brief
          </button>

          {!confirmReset ? (
            <button
              type="button"
              disabled={evidence.length === 0}
              onClick={() => setConfirmReset(true)}
              className="px-3 py-2 text-xs font-medium text-[#64748B] hover:text-[#B91C1C] disabled:opacity-40 whitespace-nowrap"
            >
              Reset log
            </button>
          ) : (
            <div className="inline-flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  onResetAll();
                  setConfirmReset(false);
                }}
                className="px-3 py-1.5 font-semibold text-white bg-[#B91C1C] rounded-md"
              >
                Confirm reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2 py-1.5 text-[#475569]"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Honest Session Summary Row */}
      <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-6 pb-8 border-b border-[#E2E8F0]">
        <div className="rw-enter-up rw-delay-1">
          <p className="text-xs text-[#64748B]">Stress-tests completed</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
            <AnimatedNumber value={evidence.length} />
          </p>
        </div>
        <div className="rw-enter-up rw-delay-2">
          <p className="text-xs text-[#64748B]">Avg. calibration gap</p>
          <p
            className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
              evidence.length === 0
                ? 'text-[#64748B]'
                : Math.abs(avgBlindSpot) <= 15
                  ? 'text-[#059669]'
                  : 'text-[#B91C1C]'
            }`}
          >
            {evidence.length === 0 ? (
              '-'
            ) : (
              <AnimatedNumber
                value={avgBlindSpot}
                prefix={avgBlindSpot >= 0 ? '+' : ''}
                suffix=" pts"
              />
            )}
          </p>
        </div>
        <div className="rw-enter-up rw-delay-3">
          <p className="text-xs text-[#64748B]">Avg. transfer clarity shift</p>
          <p
            className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
              transferredRecords.length === 0
                ? 'text-[#64748B]'
                : avgGrowth >= 0
                  ? 'text-[#059669]'
                  : 'text-[#B91C1C]'
            }`}
          >
            {transferredRecords.length === 0 ? (
              '-'
            ) : (
              <AnimatedNumber
                value={avgGrowth}
                prefix={avgGrowth >= 0 ? '+' : ''}
                suffix=" pts"
              />
            )}
          </p>
        </div>
        <div className="rw-enter-up rw-delay-4">
          <p className="text-xs text-[#64748B]">Buzzwords unpacked</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[#1D4ED8] tabular-nums">
            <AnimatedNumber value={totalBuzzwords} />
          </p>
        </div>
      </div>

      {/* Calibration Plot + Evaluation Design */}
      <div className="mt-8 grid lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC]">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Confidence vs. Causal Clarity Map
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Points below the diagonal indicate overconfident blind spots caught before exam day.
            </p>
          </div>
          <div className="p-4 sm:p-6">
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Confidence versus clarity calibration scatter plot">
              {/* Shaded blind spot triangle */}
              <polygon
                points={`${px(0)},${py(0)} ${px(100)},${py(0)} ${px(100)},${py(100)}`}
                fill="#FEF2F2"
                opacity="0.65"
              />

              {/* Grid */}
              {[0, 25, 50, 75, 100].map((v) => (
                <g key={v}>
                  <line x1={px(v)} y1={plotT} x2={px(v)} y2={H - plotB} stroke="#E2E8F0" strokeWidth={0.9} />
                  <line x1={plotL} y1={py(v)} x2={W - plotR} y2={py(v)} stroke="#E2E8F0" strokeWidth={0.9} />
                  <text x={px(v)} y={H - plotB + 15} textAnchor="middle" className="fill-[#64748B] font-mono text-[10px]">
                    {v}%
                  </text>
                  <text x={plotL - 8} y={py(v) + 3} textAnchor="end" className="fill-[#64748B] font-mono text-[10px]">
                    {v}%
                  </text>
                </g>
              ))}

              {/* Ideal calibration line */}
              <line
                x1={px(0)}
                y1={py(0)}
                x2={px(100)}
                y2={py(100)}
                stroke="#64748B"
                strokeWidth={1.3}
                strokeDasharray="5 4"
              />

              {/* Zone label */}
              <text x={px(80)} y={py(22)} textAnchor="middle" className="fill-[#991B1B] text-[10px] font-medium">
                Illusion of competence zone
              </text>
              <text x={px(26)} y={py(78)} textAnchor="middle" className="fill-[#1D4ED8] text-[10px] font-medium">
                Underconfident zone
              </text>

              {/* Axis titles */}
              <text x={plotL + pw / 2} y={H - 6} textAnchor="middle" className="fill-[#334155] text-[11px] font-medium">
                Stated confidence before X-Ray
              </text>
              <text
                transform={`translate(13, ${plotT + ph / 2}) rotate(-90)`}
                textAnchor="middle"
                className="fill-[#334155] text-[11px] font-medium"
              >
                Causal clarity
              </text>

              {/* Actual user data points */}
              {evidence.map((rec) => (
                <g key={rec.id}>
                  {typeof rec.postClarity === 'number' && (
                    <line
                      x1={px(rec.statedConfidence)}
                      y1={py(rec.baselineClarity)}
                      x2={px(rec.statedConfidence)}
                      y2={py(rec.postClarity)}
                      stroke="#059669"
                      strokeWidth={1.8}
                      strokeDasharray="3 2"
                    />
                  )}
                  <circle
                    cx={px(rec.statedConfidence)}
                    cy={py(rec.baselineClarity)}
                    r={5.5}
                    fill="#B91C1C"
                    stroke="#FFFFFF"
                    strokeWidth={1.5}
                  />
                  {typeof rec.postClarity === 'number' && (
                    <circle
                      cx={px(rec.statedConfidence)}
                      cy={py(rec.postClarity)}
                      r={5.5}
                      fill="#059669"
                      stroke="#FFFFFF"
                      strokeWidth={1.5}
                    />
                  )}
                </g>
              ))}
            </svg>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-5 text-xs text-[#475569]">
              <span>● Crimson dot: Cold baseline</span>
              <span>● Emerald dot: Post-repair transfer</span>
              <span>Dashed line: Ideal calibration</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-[#0F172A]">
            How Rootwork evaluates real learning
          </h2>
          <p className="text-xs leading-relaxed text-[#475569]">
            Rather than rewarding streak badges or multiple-choice recall, this study loop tracks
            four evidence-based readiness indicators:
          </p>
          <div className="space-y-3 text-xs leading-relaxed text-[#334155]">
            <div className="pb-3 border-b border-[#E2E8F0]">
              <p className="font-semibold text-[#0F172A]">1. Calibration Gap Reduction</p>
              <p className="mt-0.5 text-[#475569]">
                Measures whether confidence aligns with actual causal depth instead of inflated fluency.
              </p>
            </div>
            <div className="pb-3 border-b border-[#E2E8F0]">
              <p className="font-semibold text-[#0F172A]">2. Buzzword Replacement Rate</p>
              <p className="mt-0.5 text-[#475569]">
                Detects when students stop hiding behind undefined terms and begin explaining mechanisms.
              </p>
            </div>
            <div className="pb-3 border-b border-[#E2E8F0]">
              <p className="font-semibold text-[#0F172A]">3. Prediction Surprise Recovery</p>
              <p className="mt-0.5 text-[#475569]">
                Forces a committed guess inside the causal lab before revealing real behavior.
              </p>
            </div>
            <div>
              <p className="font-semibold text-[#0F172A]">4. Far-Transfer Survival</p>
              <p className="mt-0.5 text-[#475569]">
                Verifies the repaired mental model inside a brand-new context unrelated to the original wording.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Individual Session Log */}
      <div className="mt-10 space-y-4">
        <h2 className="font-display text-2xl font-normal text-[#0F172A]">
          Completed session records
        </h2>

        {evidence.length === 0 ? (
          <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl p-10 text-center">
            <p className="text-base font-semibold text-[#0F172A]">No sessions recorded yet</p>
            <p className="mt-1.5 text-sm text-[#475569] max-w-md mx-auto">
              Run a Stress-Test inside Studio to plot your first confidence-vs-clarity calibration
              point and compare baseline vs. transfer reasoning.
            </p>
            <button
              type="button"
              onClick={onStartNewSession}
              className="mt-5 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg"
            >
              Launch First Stress-Test
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {evidence.map((rec) => (
              <article
                key={rec.id}
                className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-[#64748B]">
                      {rec.domain}
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      Root flagged: <span className="text-[#0F172A] font-medium">{rec.flaggedNodeTitle}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      {new Date(rec.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </p>
                    <h3 className="mt-1 font-display text-xl font-normal text-[#0F172A]">
                      {rec.sessionTitle}
                    </h3>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right font-mono text-xs tabular-nums">
                      <p className="text-[#475569]">
                        Conf {rec.statedConfidence}% → Clarity {rec.baselineClarity}%
                      </p>
                      {typeof rec.postClarity === 'number' && (
                        <p className="text-[#059669] font-semibold">
                          Transfer {rec.postClarity}% ({rec.growthDelta !== undefined && rec.growthDelta >= 0 ? `+${rec.growthDelta}` : rec.growthDelta})
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onDelete(rec.id)}
                      aria-label={`Remove ${rec.sessionTitle}`}
                      className="p-2 text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t border-[#E2E8F0] grid md:grid-cols-2 gap-6 text-sm">
                  <div>
                    <p className="text-xs font-semibold text-[#475569]">Cold baseline teach-back</p>
                    <p className="mt-1 text-[#0F172A] leading-relaxed">{rec.initialExplanation}</p>
                    {rec.buzzwords.length > 0 && (
                      <p className="mt-2 text-xs text-[#92400E]">
                        Buzzwords unpacked: {rec.buzzwords.join(' · ')}
                      </p>
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#1D4ED8]">Transfer & growth check</p>
                    <p className="mt-1 text-[#0F172A] leading-relaxed">
                      {rec.transferAnswer || 'Complete Step 4 in Studio to verify far transfer.'}
                    </p>
                    <p className="mt-2 text-xs text-[#64748B]">{rec.keyTakeaway}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

// --- Root Application Shell ---

export default function App() {
  const [stored, setStored] = useState(() => loadAppState());
  const [initialSnapshot] = useState(() => loadSessionSnapshot());
  const [activeView, setActiveView] = useState<AppView>('studio');
  const [activeSession, setActiveSession] = useState<DiagnosticSession | null>(
    () => initialSnapshot?.session ?? null
  );
  const [studioStage, setStudioStage] = useState<StudioStage>(
    () => initialSnapshot?.stage ?? 'teach'
  );

  // Contextual handoff into Socratic Coach
  const [coachTopic, setCoachTopic] = useState<string | undefined>(undefined);
  const [coachDomain, setCoachDomain] = useState<string | undefined>(undefined);
  const [coachStarter, setCoachStarter] = useState<string | undefined>(undefined);

  useEffect(() => {
    saveAppState(stored);
  }, [stored]);

  const handleRecordEvidence = (record: EvidenceRecord) => {
    setStored((prev) => {
      const existingIdx = prev.evidence.findIndex((item) => item.id === record.id);
      const next = [...prev.evidence];
      if (existingIdx >= 0) {
        next[existingIdx] = record;
      } else {
        next.unshift(record);
      }
      return { ...prev, evidence: next.slice(0, 60) };
    });
  };

  const handleDeleteEvidence = (id: string) => {
    setStored((prev) => ({
      ...prev,
      evidence: prev.evidence.filter((item) => item.id !== id),
    }));
  };

  const handleResetAll = () => {
    setStored((prev) => ({ ...prev, evidence: [] }));
  };

  const handleNewSession = () => {
    saveSessionSnapshot(null);
    setActiveSession(null);
    setStudioStage('teach');
    setActiveView('studio');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenCoach = (topic: string, domain: string, starterPrompt?: string) => {
    setCoachTopic(topic);
    setCoachDomain(domain);
    setCoachStarter(starterPrompt);
    setActiveView('coach');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleChangeLabDomain = (domainId: DomainId) => {
    setStored((prev) => ({ ...prev, activeLabDomain: domainId }));
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] text-[#0F172A]">
      <Header
        activeView={activeView}
        onNavigate={(view) => setActiveView(view)}
        onNewSession={handleNewSession}
      />

      <main className="flex-1">
        <div key={activeView} className="rw-fade-in">
          {activeView === 'studio' && (
            <StudioWorkspace
              session={activeSession}
              stage={studioStage}
              initialSnapshot={initialSnapshot}
              onSetSession={setActiveSession}
              onSetStage={setStudioStage}
              onRecordEvidence={handleRecordEvidence}
              onOpenCoach={handleOpenCoach}
              onOpenEvidence={() => {
                setActiveView('evidence');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

          {activeView === 'labs' && (
            <LabsView
              activeDomain={stored.activeLabDomain}
              activeSession={activeSession}
              onChangeDomain={handleChangeLabDomain}
              onOpenStudio={() => {
                setActiveView('studio');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

          {activeView === 'coach' && (
            <CoachView
              initialTopic={coachTopic}
              initialDomain={coachDomain}
              initialStarter={coachStarter}
            />
          )}

          {activeView === 'evidence' && (
            <EvidenceView
              evidence={stored.evidence}
              onDelete={handleDeleteEvidence}
              onResetAll={handleResetAll}
              onStartNewSession={handleNewSession}
            />
          )}
        </div>
      </main>

      <footer className="border-t border-[#E2E8F0] bg-[#FFFFFF]">
        <div className="max-w-[1200px] mx-auto px-6 py-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#64748B]">
          <div>
            <span className="font-display text-sm font-normal text-[#0F172A]">Rootwork</span>
            <span className="mx-2 text-[#CBD5E1]" aria-hidden="true">·</span>
            <span>Built for ConstructEd 2026</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => setActiveView('studio')}
              className="hover:text-[#0F172A] transition-colors"
            >
              Studio
            </button>
            <button
              type="button"
              onClick={() => setActiveView('labs')}
              className="hover:text-[#0F172A] transition-colors"
            >
              Labs
            </button>
            <button
              type="button"
              onClick={() => setActiveView('coach')}
              className="hover:text-[#0F172A] transition-colors"
            >
              Coach
            </button>
            <button
              type="button"
              onClick={() => setActiveView('evidence')}
              className="hover:text-[#0F172A] transition-colors"
            >
              Evidence
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
