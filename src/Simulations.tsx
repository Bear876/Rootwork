import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  MessageSquareText,
  Minus,
  Pause,
  Play,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CausalDirection, CausalLabSpec, DynamicNode } from './data';

// --- Dynamic Prerequisite Graph ---

interface DynamicGraphProps {
  nodes: DynamicNode[];
  flaggedNodeId?: string;
  onContinueToLab: () => void;
  onAskCoachAboutNode: (node: DynamicNode) => void;
}

interface PositionedNode extends DynamicNode {
  x: number;
  y: number;
}

export function DynamicGraph({
  nodes,
  flaggedNodeId,
  onContinueToLab,
  onAskCoachAboutNode,
}: DynamicGraphProps) {
  const positioned = useMemo<PositionedNode[]>(() => {
    const groups: Record<number, DynamicNode[]> = { 0: [], 1: [], 2: [] };
    for (const node of nodes) {
      const lvl = Math.max(0, Math.min(2, Number(node.level) || 0));
      groups[lvl].push(node);
    }

    const colX = [125, 360, 595];
    const result: PositionedNode[] = [];

    for (const lvl of [0, 1, 2]) {
      const list = groups[lvl];
      const count = list.length;
      list.forEach((node, idx) => {
        const y =
          count === 1
            ? 155
            : count === 2
              ? idx === 0
                ? 90
                : 220
              : 65 + (idx * 180) / Math.max(1, count - 1);
        result.push({ ...node, x: colX[lvl], y });
      });
    }
    return result;
  }, [nodes]);

  const defaultSelected =
    positioned.find((n) => n.id === flaggedNodeId)?.id ?? positioned[0]?.id ?? '';
  const [selectedId, setSelectedId] = useState<string>(defaultSelected);

  useEffect(() => {
    if (flaggedNodeId && positioned.some((n) => n.id === flaggedNodeId)) {
      setSelectedId(flaggedNodeId);
    }
  }, [flaggedNodeId, positioned]);

  const activeNode =
    positioned.find((n) => n.id === selectedId) ?? positioned[0];

  // Recursively collect upstream prerequisite chain for active node (or flagged node)
  const upstreamIds = useMemo(() => {
    const set = new Set<string>();
    const visit = (id: string) => {
      const node = positioned.find((n) => n.id === id);
      if (!node) return;
      for (const pre of node.prereqs) {
        if (!set.has(pre)) {
          set.add(pre);
          visit(pre);
        }
      }
    };
    if (activeNode) visit(activeNode.id);
    return set;
  }, [positioned, activeNode]);

  if (!activeNode) return null;

  return (
    <div className="space-y-6">
      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Auto-Generated Prerequisite Dependency Map
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Foundation → Bridge → Synthesis · Click any node to trace what supports it
            </p>
          </div>
          {flaggedNodeId && (
            <span className="text-xs font-semibold text-[#991B1B]">
              X-Ray flagged node highlighted in crimson
            </span>
          )}
        </div>

        <div className="p-4 sm:p-6 overflow-x-auto">
          <svg
            viewBox="0 0 720 310"
            className="w-full min-w-[600px] h-auto select-none"
            role="img"
            aria-label="Interactive prerequisite dependency map"
          >
            <defs>
              <marker
                id="dg-arrow"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#CBD5E1" />
              </marker>
              <marker
                id="dg-arrow-active"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#1D4ED8" />
              </marker>
            </defs>

            {/* Column labels */}
            <text x="125" y="24" textAnchor="middle" className="fill-[#64748B] text-[11px] font-medium">
              01. Foundation
            </text>
            <text x="360" y="24" textAnchor="middle" className="fill-[#64748B] text-[11px] font-medium">
              02. Causal Bridge
            </text>
            <text x="595" y="24" textAnchor="middle" className="fill-[#64748B] text-[11px] font-medium">
              03. Target Synthesis
            </text>

            {/* Dependency edges */}
            {positioned.map((node) =>
              node.prereqs.map((preId) => {
                const src = positioned.find((n) => n.id === preId);
                if (!src) return null;
                const isPathActive =
                  node.id === activeNode.id ||
                  (upstreamIds.has(node.id) && upstreamIds.has(preId));
                return (
                  <g key={`${preId}->${node.id}`}>
                    <line
                      x1={src.x + 76}
                      y1={src.y}
                      x2={node.x - 80}
                      y2={node.y}
                      stroke={isPathActive ? '#93C5FD' : '#CBD5E1'}
                      strokeWidth={isPathActive ? 2.4 : 1.5}
                      markerEnd={isPathActive ? 'url(#dg-arrow-active)' : 'url(#dg-arrow)'}
                    />
                    {isPathActive && (
                      <line
                        x1={src.x + 76}
                        y1={src.y}
                        x2={node.x - 80}
                        y2={node.y}
                        stroke="#1D4ED8"
                        strokeWidth={2.4}
                        strokeLinecap="round"
                        className="rw-edge-flow pointer-events-none"
                      />
                    )}
                  </g>
                );
              })
            )}

            {/* Nodes */}
            {positioned.map((node) => {
              const isSelected = node.id === activeNode.id;
              const isFlagged = node.id === flaggedNodeId;
              const isUpstream = upstreamIds.has(node.id);

              const fill = isFlagged
                ? '#FEF2F2'
                : isSelected
                  ? '#EFF6FF'
                  : isUpstream
                    ? '#F8FAFC'
                    : '#FFFFFF';
              const stroke = isSelected
                ? '#1D4ED8'
                : isFlagged
                  ? '#B91C1C'
                  : isUpstream
                    ? '#64748B'
                    : '#CBD5E1';
              const subText = isFlagged
                ? 'Gap flagged here'
                : isUpstream
                  ? 'Root support'
                  : node.level === 0
                    ? 'Root concept'
                    : node.level === 1
                      ? 'Bridge link'
                      : 'Target skill';
              const subColor = isFlagged ? '#991B1B' : isUpstream ? '#1D4ED8' : '#64748B';

              return (
                <g
                  key={node.id}
                  transform={`translate(${node.x - 76}, ${node.y - 33})`}
                  onClick={() => setSelectedId(node.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedId(node.id);
                    }
                  }}
                  aria-label={`${node.title}: ${subText}`}
                  className="rw-node-group cursor-pointer focus:outline-none"
                >
                  {(isSelected || isFlagged) && (
                    <rect
                      x="-5"
                      y="-5"
                      width="162"
                      height="76"
                      rx="14"
                      fill="none"
                      stroke={isFlagged ? '#EF4444' : '#3B82F6'}
                      strokeWidth={1.6}
                      className="rw-node-ring pointer-events-none"
                    />
                  )}
                  <rect
                    width="152"
                    height="66"
                    rx="10"
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={isSelected ? 2.5 : isFlagged ? 2.2 : 1.4}
                  />
                  <text
                    x="76"
                    y="29"
                    textAnchor="middle"
                    className="fill-[#0F172A] text-[12px] font-semibold"
                  >
                    {node.shortTitle.length > 18
                      ? `${node.shortTitle.slice(0, 17)}…`
                      : node.shortTitle}
                  </text>
                  <text
                    x="76"
                    y="47"
                    textAnchor="middle"
                    fill={subColor}
                    className="text-[10px] font-medium"
                  >
                    {subText}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Selected Node Detail Card */}
      <div
        key={activeNode.id}
        className="rw-enter-up bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl p-6 lg:p-8 grid lg:grid-cols-12 gap-8 items-start"
      >
        <div className="lg:col-span-7 space-y-3">
          <p className="text-xs font-medium text-[#64748B]">
            Level {activeNode.level + 1}
            <span className="mx-1.5" aria-hidden="true">·</span>
            {activeNode.id === flaggedNodeId ? (
              <span className="text-[#991B1B] font-semibold">Flagged by your Teach-Back X-Ray</span>
            ) : (
              <span>Selected concept node</span>
            )}
          </p>
          <h3 className="font-display text-2xl font-normal text-[#0F172A]">
            {activeNode.title}
          </h3>
          <p className="text-sm leading-relaxed text-[#334155]">{activeNode.summary}</p>
          {activeNode.formulaOrRule && (
            <div className="inline-block px-3.5 py-2 bg-[#F1F5F9] rounded-lg font-mono text-xs text-[#0F172A]">
              {activeNode.formulaOrRule}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="p-4 bg-[#FEF2F2]/70 border border-[#FECACA] rounded-lg">
            <p className="text-xs font-semibold text-[#991B1B]">Common hidden trap</p>
            <p className="mt-1 text-xs leading-relaxed text-[#7F1D1D]">
              {activeNode.commonMisconception}
            </p>
          </div>

          {activeNode.buzzwordsToWatch.length > 0 && (
            <p className="text-xs text-[#475569]">
              <span className="font-semibold text-[#0F172A]">Buzzwords to unpack: </span>
              {activeNode.buzzwordsToWatch.join(' · ')}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onContinueToLab}
              className="rw-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg whitespace-nowrap"
            >
              Test in Causal Lab
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </button>
            <button
              type="button"
              onClick={() => onAskCoachAboutNode(activeNode)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-medium text-[#1D4ED8] bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-lg transition-colors whitespace-nowrap"
            >
              <MessageSquareText className="w-4 h-4" />
              Ask Coach
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// --- Custom Causal Stress-Test Lab ---

interface CustomCausalLabProps {
  spec: CausalLabSpec;
  onContinue?: () => void;
  continueLabel?: string;
}

const DIR_OPTIONS: { value: CausalDirection; label: string; icon: typeof ArrowUp }[] = [
  { value: 'up', label: 'Rises', icon: ArrowUp },
  { value: 'same', label: 'Same', icon: Minus },
  { value: 'down', label: 'Falls', icon: ArrowDown },
];

export function CustomCausalLab({ spec, onContinue, continueLabel = 'Prove Transfer' }: CustomCausalLabProps) {
  const [driverMode, setDriverMode] = useState<'increase' | 'decrease'>('increase');
  const [predictions, setPredictions] = useState<Record<string, CausalDirection>>({});
  const [revealed, setRevealed] = useState(false);

  const allPredicted = spec.outcomes.every((o) => Boolean(predictions[o.id]));

  const correctCount = spec.outcomes.filter((o) => {
    const actual = driverMode === 'increase' ? o.whenDriverIncreases : o.whenDriverDecreases;
    return predictions[o.id] === actual;
  }).length;

  const switchDriver = (mode: 'increase' | 'decrease') => {
    setDriverMode(mode);
    setPredictions({});
    setRevealed(false);
  };

  return (
    <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl overflow-hidden">
      {/* Lab Header */}
      <div className="px-6 py-5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#64748B]">Predict · Observe · Explain</p>
          <h3 className="mt-1 font-display text-2xl font-normal text-[#0F172A]">
            {spec.title}
          </h3>
          <p className="mt-1 text-xs text-[#475569]">{spec.baselineSummary}</p>
        </div>

        <div className="inline-flex items-center p-1 bg-[#E2E8F0]/80 rounded-lg self-start shrink-0">
          <button
            type="button"
            onClick={() => switchDriver('increase')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap transition-colors ${
              driverMode === 'increase'
                ? 'bg-[#FFFFFF] text-[#0F172A] shadow-xs'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            <ArrowUp className="w-3.5 h-3.5 text-[#1D4ED8]" />
            Increase driver
          </button>
          <button
            type="button"
            onClick={() => switchDriver('decrease')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap transition-colors ${
              driverMode === 'decrease'
                ? 'bg-[#FFFFFF] text-[#0F172A] shadow-xs'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            <ArrowDown className="w-3.5 h-3.5 text-[#B91C1C]" />
            Decrease driver
          </button>
        </div>
      </div>

      {/* Active Driver Banner */}
      <div className="px-6 py-4 bg-[#EFF6FF]/60 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#0F172A]">
          <span className="font-semibold">Intervention: </span>
          {driverMode === 'increase' ? '↑ Increase ' : '↓ Decrease '}
          <strong className="font-semibold text-[#1E3A8A]">{spec.driverLabel}</strong>
          <span className="text-[#64748B] ml-2 text-xs">({spec.driverUnit})</span>
        </p>
        <p className="text-xs font-medium text-[#475569]">
          Predict each downstream effect before revealing.
        </p>
      </div>

      {/* Outcome Rows */}
      <div className="divide-y divide-[#E2E8F0]">
        {spec.outcomes.map((outcome) => {
          const picked = predictions[outcome.id];
          const actual =
            driverMode === 'increase'
              ? outcome.whenDriverIncreases
              : outcome.whenDriverDecreases;
          const why = driverMode === 'increase' ? outcome.whyIncrease : outcome.whyDecrease;
          const matched = revealed && picked === actual;
          const actualLabel =
            actual === 'up' ? 'Rises ↑' : actual === 'down' ? 'Falls ↓' : 'Stays same →';

          return (
            <div key={outcome.id} className="px-6 py-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[#0F172A]">{outcome.label}</p>
                  {revealed && (
                    <div className="rw-enter-up mt-2 flex items-start gap-2 text-xs leading-relaxed">
                      {matched ? (
                        <CheckCircle2 className="rw-pop w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="rw-pop w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" />
                      )}
                      <div>
                        <span
                          className={`font-semibold ${
                            matched ? 'text-[#065F46]' : 'text-[#991B1B]'
                          }`}
                        >
                          Actual: {actualLabel}
                          {!matched && ' · Good catch to revise'}
                        </span>
                        <p className="text-[#334155] mt-0.5">{why}</p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="inline-flex items-center gap-1.5 shrink-0">
                  {DIR_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const isPicked = picked === opt.value;
                    const isActual = revealed && actual === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={revealed}
                        onClick={() =>
                          setPredictions((prev) => ({ ...prev, [outcome.id]: opt.value }))
                        }
                        className={`inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg border whitespace-nowrap ${
                          isActual
                            ? 'rw-pop bg-[#ECFDF5] border-[#059669] text-[#065F46]'
                            : isPicked && revealed && !matched
                              ? 'bg-[#FEF2F2] border-[#B91C1C] text-[#991B1B]'
                              : isPicked
                                ? 'rw-pop bg-[#1D4ED8] border-[#1D4ED8] text-white shadow-xs'
                                : 'bg-[#FFFFFF] border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC] hover:border-[#94A3B8]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer action bar */}
      <div className="px-6 py-5 bg-[#F8FAFC] border-t border-[#E2E8F0] space-y-4">
        {!revealed ? (
          <div className="space-y-3">
            <div className="h-1.5 w-full bg-[#E2E8F0] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#1D4ED8] origin-left transition-transform duration-300 ease-out"
                style={{
                  transform: `scaleX(${spec.outcomes.length ? Object.keys(predictions).length / spec.outcomes.length : 0})`,
                }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-xs text-[#64748B] tabular-nums">
                {Object.keys(predictions).length} of {spec.outcomes.length} predictions locked in
              </p>
              <button
                type="button"
                disabled={!allPredicted}
                onClick={() => setRevealed(true)}
                className="rw-btn-primary px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-[#93C5FD] rounded-lg whitespace-nowrap"
              >
                Check Predictions & Reveal
              </button>
            </div>
          </div>
        ) : (
          <div className="rw-enter-scale space-y-4">
            <div className="p-4 bg-[#FFFFFF] border border-[#E2E8F0] rounded-lg">
              <p className="text-xs font-semibold text-[#0F172A] tabular-nums">
                Matched {correctCount} of {spec.outcomes.length} predictions · Full causal chain
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#334155]">
                {spec.mechanismChain}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setPredictions({});
                  setRevealed(false);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#334155] bg-[#FFFFFF] border border-[#CBD5E1] hover:bg-[#F1F5F9] rounded-lg"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Try opposite direction
              </button>

              {onContinue && (
                <button
                  type="button"
                  onClick={onContinue}
                  className="rw-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg whitespace-nowrap"
                >
                  {continueLabel}
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// --- Calculus Lab Simulation ---

interface CalculusSimProps {
  initialStage?: number;
}

type CurveId = 'cubic' | 'parabola' | 'sine';

const CURVES: Record<
  CurveId,
  {
    label: string;
    formula: string;
    f: (x: number) => number;
    df: (x: number) => number;
  }
> = {
  cubic: {
    label: 'Cubic',
    formula: 'f(x) = 0.25x³ − 0.9x + 1.4',
    f: (x) => 0.25 * x * x * x - 0.9 * x + 1.4,
    df: (x) => 0.75 * x * x - 0.9,
  },
  parabola: {
    label: 'Parabola',
    formula: 'f(x) = 0.35x² − 0.6',
    f: (x) => 0.35 * x * x - 0.6,
    df: (x) => 0.7 * x,
  },
  sine: {
    label: 'Sine Wave',
    formula: 'f(x) = 1.6 sin(x) + 1.2',
    f: (x) => 1.6 * Math.sin(x) + 1.2,
    df: (x) => 1.6 * Math.cos(x),
  },
};

const CALCULUS_STAGES = [
  {
    title: '1. Average Rate',
    x: 0.4,
    dx: 1.6,
    curve: 'cubic' as CurveId,
    insight:
      'With a wide interval (Δx = 1.6), the blue secant bridges two far-apart points. Notice how badly it represents the curve’s real steepness at x.',
  },
  {
    title: '2. Shrinking Interval',
    x: 0.4,
    dx: 0.55,
    curve: 'cubic' as CurveId,
    insight:
      'As Δx narrows, the rise-over-run triangle hugs the curve closely. Press Play to watch the secant slope lock onto the true instantaneous slope.',
  },
  {
    title: '3. Instantaneous Slope',
    x: 1.6,
    dx: 0.08,
    curve: 'cubic' as CurveId,
    insight:
      'Right next to the curve, Δx is almost zero and the secant becomes indistinguishable from the dark tangent line. This is the derivative f′(x).',
  },
  {
    title: '4. Turning Point',
    x: 1.1,
    dx: 0.12,
    curve: 'cubic' as CurveId,
    insight:
      'Where the curve bottoms out at x ≈ 1.10, slope crosses zero from negative to positive. Notice f(x) itself is NOT zero here, only its slope is!',
  },
];

export function CalculusSim({ initialStage = 0 }: CalculusSimProps) {
  const safeStage = Math.max(0, Math.min(CALCULUS_STAGES.length - 1, initialStage));
  const [stageIndex, setStageIndex] = useState(safeStage);
  const [curveId, setCurveId] = useState<CurveId>(CALCULUS_STAGES[safeStage].curve);
  const [xVal, setXVal] = useState(CALCULUS_STAGES[safeStage].x);
  const [dxVal, setDxVal] = useState(CALCULUS_STAGES[safeStage].dx);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const preset = CALCULUS_STAGES[Math.max(0, Math.min(CALCULUS_STAGES.length - 1, initialStage))];
    setStageIndex(Math.max(0, Math.min(CALCULUS_STAGES.length - 1, initialStage)));
    setCurveId(preset.curve);
    setXVal(preset.x);
    setDxVal(preset.dx);
    setPlaying(false);
  }, [initialStage]);

  // Animate Δx shrinking smoothly toward 0.04
  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      setDxVal((prev) => {
        const next = prev - dt * 0.65;
        if (next <= 0.04) {
          setPlaying(false);
          return 0.04;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing]);

  const curve = CURVES[curveId];
  const y1 = curve.f(xVal);
  const x2 = xVal + dxVal;
  const y2 = curve.f(x2);
  const secantSlope = (y2 - y1) / dxVal;
  const tangentSlope = curve.df(xVal);
  const slopeDiff = Math.abs(secantSlope - tangentSlope);

  // Coordinate mapping for SVG (640x380)
  const W = 640;
  const H = 380;
  const xMin = -3;
  const xMax = 3.5;
  const yMin = -2.2;
  const yMax = 4.2;

  const toSvgX = (x: number) => ((x - xMin) / (xMax - xMin)) * (W - 60) + 40;
  const toSvgY = (y: number) => H - 36 - ((y - yMin) / (yMax - yMin)) * (H - 64);

  // Sample curve path
  const curvePath = (() => {
    const pts: string[] = [];
    const steps = 140;
    for (let i = 0; i <= steps; i++) {
      const x = xMin + (i / steps) * (xMax - xMin);
      const y = curve.f(x);
      pts.push(`${i === 0 ? 'M' : 'L'} ${toSvgX(x).toFixed(1)} ${toSvgY(y).toFixed(1)}`);
    }
    return pts.join(' ');
  })();

  // Line endpoints spanning the plot
  const makeLine = (slope: number) => {
    const xL = xMin;
    const xR = xMax;
    const yL = y1 + slope * (xL - xVal);
    const yR = y1 + slope * (xR - xVal);
    return { x1: toSvgX(xL), y1: toSvgY(yL), x2: toSvgX(xR), y2: toSvgY(yR) };
  };

  const tangentLine = makeLine(tangentSlope);
  const secantLine = makeLine(secantSlope);

  const px1 = toSvgX(xVal);
  const py1 = toSvgY(y1);
  const px2 = toSvgX(x2);
  const py2 = toSvgY(y2);

  const applyStage = (idx: number) => {
    const s = CALCULUS_STAGES[idx];
    setStageIndex(idx);
    setCurveId(s.curve);
    setXVal(s.x);
    setDxVal(s.dx);
    setPlaying(false);
  };

  const handleReset = () => {
    applyStage(0);
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-stretch">
      {/* Left Interactive Stage */}
      <div className="lg:col-span-8 bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl overflow-hidden flex flex-col">
        <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3 bg-[#F8FAFC]">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="font-mono font-medium text-[#0F172A]">{curve.formula}</span>
            <span className="text-[#94A3B8]" aria-hidden="true">·</span>
            <span className="text-[#0284C7] font-medium">Secant (average)</span>
            <span className="text-[#0F172A] font-medium">Tangent (exact f′)</span>
          </div>

          <div className="inline-flex items-center p-0.5 bg-[#E2E8F0]/70 rounded-md">
            {(Object.keys(CURVES) as CurveId[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setCurveId(id);
                  setPlaying(false);
                }}
                className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap transition-colors ${
                  curveId === id
                    ? 'bg-[#FFFFFF] text-[#0F172A] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {CURVES[id].label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 p-3 sm:p-5 flex items-center justify-center bg-[#FFFFFF]">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full h-auto"
            role="img"
            aria-label="Interactive secant and tangent slope visualization"
          >
            {/* Coordinate grid */}
            {[-2, -1, 0, 1, 2, 3].map((gx) => (
              <line
                key={`gx-${gx}`}
                x1={toSvgX(gx)}
                y1={28}
                x2={toSvgX(gx)}
                y2={H - 36}
                stroke={gx === 0 ? '#64748B' : '#E2E8F0'}
                strokeWidth={gx === 0 ? 1.25 : 0.8}
              />
            ))}
            {[-2, -1, 0, 1, 2, 3, 4].map((gy) => (
              <line
                key={`gy-${gy}`}
                x1={40}
                y1={toSvgY(gy)}
                x2={W - 20}
                y2={toSvgY(gy)}
                stroke={gy === 0 ? '#64748B' : '#E2E8F0'}
                strokeWidth={gy === 0 ? 1.25 : 0.8}
              />
            ))}

            {/* Axis numbers */}
            {[-2, -1, 1, 2, 3].map((gx) => (
              <text
                key={`lx-${gx}`}
                x={toSvgX(gx)}
                y={H - 18}
                textAnchor="middle"
                className="fill-[#64748B] font-mono text-[10px]"
              >
                {gx}
              </text>
            ))}
            {[-2, -1, 1, 2, 3, 4].map((gy) => (
              <text
                key={`ly-${gy}`}
                x={32}
                y={toSvgY(gy) + 3}
                textAnchor="end"
                className="fill-[#64748B] font-mono text-[10px]"
              >
                {gy}
              </text>
            ))}

            {/* Rise & Run triangle */}
            <line
              x1={px1}
              y1={py1}
              x2={px2}
              y2={py1}
              stroke="#0284C7"
              strokeWidth={1.6}
              strokeDasharray="4 3"
            />
            <line
              x1={px2}
              y1={py1}
              x2={px2}
              y2={py2}
              stroke="#0284C7"
              strokeWidth={1.6}
              strokeDasharray="4 3"
            />

            {/* Tangent line (exact derivative) */}
            <line
              x1={tangentLine.x1}
              y1={tangentLine.y1}
              x2={tangentLine.x2}
              y2={tangentLine.y2}
              stroke="#0F172A"
              strokeWidth={1.8}
              strokeDasharray="6 4"
            />

            {/* Secant line */}
            <line
              x1={secantLine.x1}
              y1={secantLine.y1}
              x2={secantLine.x2}
              y2={secantLine.y2}
              stroke="#0284C7"
              strokeWidth={2.2}
            />

            {/* Main curve */}
            <path
              d={curvePath}
              fill="none"
              stroke="#1D4ED8"
              strokeWidth={2.8}
              strokeLinecap="round"
            />

            {/* Breathing focus halo on anchor point */}
            <circle
              cx={px1}
              cy={py1}
              r="11"
              fill="none"
              stroke="#1D4ED8"
              strokeWidth="1.5"
              className="rw-node-ring pointer-events-none"
            />
            {/* Anchor points */}
            <circle cx={px1} cy={py1} r="6" fill="#0F172A" stroke="#FFFFFF" strokeWidth="2" />
            <circle cx={px2} cy={py2} r="5.5" fill="#0284C7" stroke="#FFFFFF" strokeWidth="2" />

            {/* Compact labels near points */}
            <text
              x={px1 - 10}
              y={py1 - 12}
              textAnchor="end"
              className="fill-[#0F172A] font-mono text-[10px] font-medium"
            >
              x={xVal.toFixed(2)}
            </text>
            {dxVal > 0.25 && (
              <text
                x={px2 + 8}
                y={py2 - 8}
                className="fill-[#0284C7] font-mono text-[10px] font-medium"
              >
                x+Δx
              </text>
            )}
          </svg>
        </div>

        {/* Live numeric readout bar */}
        <div className="px-5 py-3.5 border-t border-[#E2E8F0] bg-[#F8FAFC] grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <p className="text-[11px] text-[#64748B]">Height f(x)</p>
            <p className="font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
              {y1.toFixed(2)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#64748B]">Secant slope Δy/Δx</p>
            <p className="font-mono text-sm font-semibold text-[#0284C7] tabular-nums">
              {secantSlope.toFixed(3)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#64748B]">Exact derivative f′(x)</p>
            <p className="font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
              {tangentSlope.toFixed(3)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#64748B]">Slope gap</p>
            <p
              className={`font-mono text-sm font-semibold tabular-nums ${
                slopeDiff < 0.08 ? 'text-[#059669]' : 'text-[#B45309]'
              }`}
            >
              {slopeDiff.toFixed(3)} {slopeDiff < 0.08 ? '· Aligned' : '· Wide'}
            </p>
          </div>
        </div>
      </div>

      {/* Right Control & Concept Deck */}
      <div className="lg:col-span-4 bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl p-6 flex flex-col justify-between gap-6">
        <div className="space-y-6">
          {/* Guided Stages */}
          <div>
            <p className="text-xs font-semibold text-[#64748B] mb-2.5">Guided discovery stages</p>
            <div className="grid grid-cols-2 gap-2">
              {CALCULUS_STAGES.map((s, idx) => (
                <button
                  key={s.title}
                  type="button"
                  onClick={() => applyStage(idx)}
                  className={`text-left px-3 py-2 text-xs font-medium rounded-lg border transition-colors ${
                    stageIndex === idx
                      ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1E3A8A]'
                      : 'bg-[#FFFFFF] border-[#E2E8F0] text-[#334155] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {s.title}
                </button>
              ))}
            </div>
          </div>

          {/* Sliders */}
          <div className="space-y-5">
            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <label htmlFor="calc-x-slider" className="font-medium text-[#0F172A]">
                  Focus position (x)
                </label>
                <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                  {xVal.toFixed(2)} units
                </span>
              </div>
              <input
                id="calc-x-slider"
                type="range"
                min={-2.0}
                max={2.0}
                step={0.05}
                value={xVal}
                onChange={(e) => {
                  setXVal(parseFloat(e.target.value));
                  setPlaying(false);
                }}
                className="studio-slider"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <label htmlFor="calc-dx-slider" className="font-medium text-[#0F172A]">
                  Interval width (Δx)
                </label>
                <span className="font-mono font-semibold text-[#0284C7] tabular-nums">
                  {dxVal.toFixed(2)} units
                </span>
              </div>
              <input
                id="calc-dx-slider"
                type="range"
                min={0.04}
                max={2.0}
                step={0.02}
                value={dxVal}
                onChange={(e) => {
                  setDxVal(parseFloat(e.target.value));
                  setPlaying(false);
                }}
                className="studio-slider"
              />
            </div>
          </div>

          {/* Playback controls */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (dxVal <= 0.06) {
                  setDxVal(1.6);
                }
                setPlaying((prev) => !prev);
              }}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors whitespace-nowrap"
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {playing ? 'Pause Limit' : 'Shrink Δx → 0'}
            </button>
            <button
              type="button"
              onClick={handleReset}
              aria-label="Reset calculus simulation"
              className="inline-flex items-center justify-center w-10 h-10 text-[#334155] bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded-lg transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg">
          <p className="text-xs font-semibold text-[#0F172A]">Concept insight</p>
          <p className="mt-1.5 text-xs leading-relaxed text-[#334155]">
            {CALCULUS_STAGES[stageIndex].insight}
          </p>
          <p className="mt-2 font-mono text-[11px] text-[#64748B] tabular-nums">
            Δy = {(y2 - y1).toFixed(3)} · Δx = {dxVal.toFixed(2)}
          </p>
        </div>
      </div>
    </div>
  );
}

// --- Mechanics Lab Simulation ---

interface MechanicsSimProps {
  initialStage?: number;
}

const MECHANICS_STAGES = [
  {
    title: '1. Constant Velocity',
    applied: 20,
    friction: 20,
    mass: 4,
    initialV: 4.5,
    insight:
      'Applied push matches friction exactly (F_net = 0 N). Notice the cart keeps gliding at steady speed. Motion does NOT need an unbalanced forward force!',
  },
  {
    title: '2. Accelerating',
    applied: 36,
    friction: 12,
    mass: 4,
    initialV: 1.0,
    insight:
      'Forward push exceeds friction (+24 N net). Acceleration stays positive, so velocity climbs steadily over time.',
  },
  {
    title: '3. Braking',
    applied: 6,
    friction: 26,
    mass: 4,
    initialV: 7.0,
    insight:
      'Velocity still points right, yet net force points LEFT (−20 N). Acceleration always follows net force, not current direction of motion.',
  },
  {
    title: '4. Static Balance',
    applied: 15,
    friction: 15,
    mass: 5,
    initialV: 0.0,
    insight:
      'Zero net force with zero initial speed keeps the cart at rest. Both stationary balance and steady cruising share ΣF = 0.',
  },
];

export function MechanicsSim({ initialStage = 0 }: MechanicsSimProps) {
  const safeStage = Math.max(0, Math.min(MECHANICS_STAGES.length - 1, initialStage));
  const [stageIndex, setStageIndex] = useState(safeStage);
  const [appliedForce, setAppliedForce] = useState(MECHANICS_STAGES[safeStage].applied);
  const [frictionForce, setFrictionForce] = useState(MECHANICS_STAGES[safeStage].friction);
  const [mass, setMass] = useState(MECHANICS_STAGES[safeStage].mass);
  const [velocity, setVelocity] = useState(MECHANICS_STAGES[safeStage].initialV);
  const [position, setPosition] = useState(140);
  const [playing, setPlaying] = useState(true);

  const velRef = useRef(MECHANICS_STAGES[safeStage].initialV);
  const posRef = useRef(140);

  const applyStage = (idx: number) => {
    const s = MECHANICS_STAGES[idx];
    setStageIndex(idx);
    setAppliedForce(s.applied);
    setFrictionForce(s.friction);
    setMass(s.mass);
    velRef.current = s.initialV;
    posRef.current = 110;
    setVelocity(s.initialV);
    setPosition(110);
    setPlaying(true);
  };

  useEffect(() => {
    applyStage(Math.max(0, Math.min(MECHANICS_STAGES.length - 1, initialStage)));
  }, [initialStage]);

  const netForce = appliedForce - frictionForce;
  const accel = netForce / mass;

  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.04, (now - lastTime) / 1000);
      lastTime = now;

      let nextV = velRef.current + accel * dt * 0.45;
      if (Math.abs(velRef.current) < 0.05 && appliedForce <= frictionForce && nextV < 0) {
        nextV = 0;
      }
      nextV = Math.max(-8, Math.min(12, nextV));
      velRef.current = nextV;

      let nextPos = posRef.current + nextV * dt * 22;
      if (nextPos > 560) nextPos = 60;
      if (nextPos < 60) nextPos = 560;
      posRef.current = nextPos;

      setVelocity(nextV);
      setPosition(nextPos);

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [playing, accel, appliedForce, frictionForce]);

  const motionLabel =
    Math.abs(accel) < 0.05
      ? Math.abs(velocity) < 0.08
        ? 'At rest (ΣF = 0)'
        : 'Steady glide (ΣF = 0)'
      : accel > 0
        ? 'Speeding up →'
        : velocity > 0.1
          ? 'Slowing down (a < 0)'
          : 'Reversing ←';

  const arrowScale = 1.9;
  const appLen = appliedForce * arrowScale;
  const fricLen = Math.min(frictionForce, Math.abs(velocity) < 0.08 ? appliedForce : frictionForce) * arrowScale;
  const netLen = Math.abs(netForce) * arrowScale;
  const cartCenterX = position;
  const trackY = 235;

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-stretch">
      {/* Interactive Stage */}
      <div className="lg:col-span-8 bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl overflow-hidden flex flex-col">
        <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3 bg-[#F8FAFC]">
          <span className="font-mono text-xs font-medium text-[#0F172A]">
            F_net = F_applied − F_friction = {netForce.toFixed(0)} N
          </span>
          <span className="text-xs font-semibold text-[#1D4ED8]">{motionLabel}</span>
        </div>

        <div className="flex-1 p-4 sm:p-6 flex items-center justify-center">
          <svg
            viewBox="0 0 640 320"
            className="w-full h-auto"
            role="img"
            aria-label="Live Newtonian force and motion cart simulator with free-body vector arrows"
          >
            {/* Subtle background distance ticks */}
            {[80, 160, 240, 320, 400, 480, 560].map((tx, idx) => (
              <g key={tx}>
                <line
                  x1={tx}
                  y1={trackY}
                  x2={tx}
                  y2={trackY + 12}
                  stroke="#94A3B8"
                  strokeWidth={1.2}
                />
                <text
                  x={tx}
                  y={trackY + 26}
                  textAnchor="middle"
                  className="fill-[#64748B] font-mono text-[10px]"
                >
                  {idx * 5}m
                </text>
              </g>
            ))}

            {/* Track surface */}
            <rect x={30} y={trackY} width={580} height={8} rx={4} fill="#CBD5E1" />

            {/* Cart Body */}
            <g transform={`translate(${cartCenterX - 42}, ${trackY - 62})`}>
              <rect
                x={0}
                y={0}
                width={84}
                height={48}
                rx={8}
                fill="#0F172A"
              />
              <text
                x={42}
                y={29}
                textAnchor="middle"
                className="fill-[#FFFFFF] font-mono text-[12px] font-semibold"
              >
                {mass} kg
              </text>
              <circle cx={20} cy={53} r={8} fill="#334155" stroke="#FFFFFF" strokeWidth={2} />
              <circle cx={64} cy={53} r={8} fill="#334155" stroke="#FFFFFF" strokeWidth={2} />
            </g>

            {/* Velocity Arrow (above cart) */}
            {Math.abs(velocity) > 0.15 && (
              <g>
                <line
                  x1={cartCenterX}
                  y1={trackY - 98}
                  x2={cartCenterX + velocity * 10}
                  y2={trackY - 98}
                  stroke="#059669"
                  strokeWidth={3}
                  strokeLinecap="round"
                />
                <polygon
                  points={
                    velocity >= 0
                      ? `${cartCenterX + velocity * 10},${trackY - 104} ${cartCenterX + velocity * 10 + 9},${trackY - 98} ${cartCenterX + velocity * 10},${trackY - 92}`
                      : `${cartCenterX + velocity * 10},${trackY - 104} ${cartCenterX + velocity * 10 - 9},${trackY - 98} ${cartCenterX + velocity * 10},${trackY - 92}`
                  }
                  fill="#059669"
                />
                <text
                  x={cartCenterX + velocity * 5}
                  y={trackY - 110}
                  textAnchor="middle"
                  className="fill-[#065F46] font-mono text-[10px] font-semibold"
                >
                  v = {velocity.toFixed(1)} m/s
                </text>
              </g>
            )}

            {/* Applied Force Arrow (rightward, cobalt) */}
            {appliedForce > 0 && (
              <g>
                <line
                  x1={cartCenterX + 42}
                  y1={trackY - 38}
                  x2={cartCenterX + 42 + appLen}
                  y2={trackY - 38}
                  stroke="#1D4ED8"
                  strokeWidth={3.5}
                />
                <polygon
                  points={`${cartCenterX + 42 + appLen},${trackY - 45} ${cartCenterX + 52 + appLen},${trackY - 38} ${cartCenterX + 42 + appLen},${trackY - 31}`}
                  fill="#1D4ED8"
                />
                <text
                  x={cartCenterX + 48 + appLen * 0.5}
                  y={trackY - 50}
                  textAnchor="middle"
                  className="fill-[#1D4ED8] font-mono text-[10px] font-semibold"
                >
                  Push {appliedForce}N
                </text>
              </g>
            )}

            {/* Friction Force Arrow (leftward, crimson) */}
            {fricLen > 2 && (
              <g>
                <line
                  x1={cartCenterX - 42}
                  y1={trackY - 38}
                  x2={cartCenterX - 42 - fricLen}
                  y2={trackY - 38}
                  stroke="#B91C1C"
                  strokeWidth={3.5}
                />
                <polygon
                  points={`${cartCenterX - 42 - fricLen},${trackY - 45} ${cartCenterX - 52 - fricLen},${trackY - 38} ${cartCenterX - 42 - fricLen},${trackY - 31}`}
                  fill="#B91C1C"
                />
                <text
                  x={cartCenterX - 48 - fricLen * 0.5}
                  y={trackY - 50}
                  textAnchor="middle"
                  className="fill-[#B91C1C] font-mono text-[10px] font-semibold"
                >
                  Drag {Math.round(fricLen / arrowScale)}N
                </text>
              </g>
            )}

            {/* Net Force summary indicator below track */}
            <g transform="translate(320, 290)">
              <text
                x={0}
                y={0}
                textAnchor="middle"
                className="fill-[#475569] text-[11px]"
              >
                {netLen < 1
                  ? 'Net force is balanced (0 N): velocity stays constant'
                  : netForce > 0
                    ? `Net force points right (+${netForce} N): accelerating rightward`
                    : `Net force points left (${netForce} N): accelerating leftward`}
              </text>
            </g>
          </svg>
        </div>

        <div className="px-5 py-3.5 border-t border-[#E2E8F0] bg-[#F8FAFC] grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <p className="text-[11px] text-[#64748B]">Net force</p>
            <p className="font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
              {netForce > 0 ? `+${netForce}` : netForce} N
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#64748B]">Mass</p>
            <p className="font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
              {mass} kg
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#64748B]">Acceleration (F/m)</p>
            <p className="font-mono text-sm font-semibold text-[#1D4ED8] tabular-nums">
              {accel >= 0 ? `+${accel.toFixed(2)}` : accel.toFixed(2)} m/s²
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#64748B]">Current velocity</p>
            <p className="font-mono text-sm font-semibold text-[#059669] tabular-nums">
              {velocity.toFixed(2)} m/s
            </p>
          </div>
        </div>
      </div>

      {/* Right Control Deck */}
      <div className="lg:col-span-4 bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl p-6 flex flex-col justify-between gap-6">
        <div className="space-y-6">
          <div>
            <p className="text-xs font-semibold text-[#64748B] mb-2.5">Guided discovery stages</p>
            <div className="grid grid-cols-2 gap-2">
              {MECHANICS_STAGES.map((s, idx) => (
                <button
                  key={s.title}
                  type="button"
                  onClick={() => applyStage(idx)}
                  className={`text-left px-3 py-2 text-xs font-medium rounded-lg border transition-colors ${
                    stageIndex === idx
                      ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1E3A8A]'
                      : 'bg-[#FFFFFF] border-[#E2E8F0] text-[#334155] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {s.title}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <label htmlFor="mech-applied" className="font-medium text-[#0F172A]">
                  Applied push force
                </label>
                <span className="font-mono font-semibold text-[#1D4ED8] tabular-nums">
                  {appliedForce} N
                </span>
              </div>
              <input
                id="mech-applied"
                type="range"
                min={0}
                max={50}
                step={2}
                value={appliedForce}
                onChange={(e) => setAppliedForce(Number(e.target.value))}
                className="studio-slider"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <label htmlFor="mech-friction" className="font-medium text-[#0F172A]">
                  Friction / drag force
                </label>
                <span className="font-mono font-semibold text-[#B91C1C] tabular-nums">
                  {frictionForce} N
                </span>
              </div>
              <input
                id="mech-friction"
                type="range"
                min={0}
                max={50}
                step={2}
                value={frictionForce}
                onChange={(e) => setFrictionForce(Number(e.target.value))}
                className="studio-slider"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <label htmlFor="mech-mass" className="font-medium text-[#0F172A]">
                  Cart mass (inertia)
                </label>
                <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                  {mass} kg
                </span>
              </div>
              <input
                id="mech-mass"
                type="range"
                min={1}
                max={12}
                step={1}
                value={mass}
                onChange={(e) => setMass(Number(e.target.value))}
                className="studio-slider"
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors"
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {playing ? 'Pause Cart' : 'Resume Cart'}
            </button>
            <button
              type="button"
              onClick={() => applyStage(stageIndex)}
              aria-label="Reset mechanics simulation"
              className="inline-flex items-center justify-center w-10 h-10 text-[#334155] bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded-lg transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg">
          <p className="text-xs font-semibold text-[#0F172A]">Concept insight</p>
          <p className="mt-1.5 text-xs leading-relaxed text-[#334155]">
            {MECHANICS_STAGES[stageIndex].insight}
          </p>
        </div>
      </div>
    </div>
  );
}

// --- Bohr Effect Lab Simulation ---

interface BohrEffectSimProps {
  initialStage?: number;
}

const BOHR_STAGES = [
  {
    title: '1. Resting State',
    pH: 7.4,
    pCO2: 40,
    musclePO2: 40,
    insight:
      'At normal resting blood pH (7.4), lungs saturate hemoglobin to ~97%, while resting tissue (pO₂ ≈ 40 mmHg) drops it to ~75%, delivering 22% of capacity.',
  },
  {
    title: '2. High Activity / Sprint',
    pH: 7.2,
    pCO2: 60,
    musclePO2: 25,
    insight:
      'Active muscle pumps out CO₂ and acid (pH drops to 7.2), shifting the curve RIGHT. Hemoglobin lets go of oxygen far more generously right where cells need it most.',
  },
  {
    title: '3. Extreme Demand',
    pH: 7.0,
    pCO2: 75,
    musclePO2: 20,
    insight:
      'At severe exercise intensity, the right shift raises P₅₀ sharply. Lung loading stays remarkably high thanks to the upper plateau, yet unloading surges!',
  },
  {
    title: '4. Alkalosis (Left Shift)',
    pH: 7.6,
    pCO2: 25,
    musclePO2: 35,
    insight:
      'When blood becomes alkaline (high pH), hemoglobin clings tightly to oxygen (left shift). Higher affinity sounds good, yet net oxygen delivery to tissues FALLS.',
  },
];

// Real Hill equation with pH & CO2 Bohr shift
function computeP50(pH: number, pCO2: number): number {
  const baseP50 = 26.8;
  const pHShift = (7.4 - pH) * 24;
  const co2Shift = (pCO2 - 40) * 0.11;
  return Math.max(15, Math.min(48, baseP50 + pHShift + co2Shift));
}

function hillSaturation(pO2: number, p50: number, n = 2.7): number {
  if (pO2 <= 0) return 0;
  const num = Math.pow(pO2, n);
  const den = num + Math.pow(p50, n);
  return (num / den) * 100;
}

export function BohrEffectSim({ initialStage = 0 }: BohrEffectSimProps) {
  const safeStage = Math.max(0, Math.min(BOHR_STAGES.length - 1, initialStage));
  const [stageIndex, setStageIndex] = useState(safeStage);
  const [pH, setPH] = useState(BOHR_STAGES[safeStage].pH);
  const [pCO2, setPCO2] = useState(BOHR_STAGES[safeStage].pCO2);
  const [musclePO2, setMusclePO2] = useState(BOHR_STAGES[safeStage].musclePO2);

  const applyStage = (idx: number) => {
    const s = BOHR_STAGES[idx];
    setStageIndex(idx);
    setPH(s.pH);
    setPCO2(s.pCO2);
    setMusclePO2(s.musclePO2);
  };

  useEffect(() => {
    applyStage(Math.max(0, Math.min(BOHR_STAGES.length - 1, initialStage)));
  }, [initialStage]);

  const refP50 = computeP50(7.4, 40);
  const liveP50 = computeP50(pH, pCO2);

  const lungPO2 = 100;
  const lungSat = hillSaturation(lungPO2, liveP50);
  const muscleSat = hillSaturation(musclePO2, liveP50);
  const delivered = Math.max(0, lungSat - muscleSat);

  const refDelivered = hillSaturation(lungPO2, refP50) - hillSaturation(musclePO2, refP50);
  const deltaDelivery = delivered - refDelivered;

  const shiftLabel =
    liveP50 > refP50 + 2
      ? 'Right Shift (Elevated Unloading)'
      : liveP50 < refP50 - 2
        ? 'Left Shift (Tight Binding)'
        : 'Nominal Resting Curve';

  // SVG chart coordinates
  const W = 640;
  const H = 370;
  const padL = 54;
  const padR = 26;
  const padT = 26;
  const padB = 46;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const sx = (po2: number) => padL + (po2 / 110) * plotW;
  const sy = (sat: number) => padT + (1 - sat / 100) * plotH;

  const makeCurve = (p50Val: number) => {
    const pts: string[] = [];
    for (let p = 0; p <= 110; p += 2) {
      pts.push(`${p === 0 ? 'M' : 'L'} ${sx(p).toFixed(1)} ${sy(hillSaturation(p, p50Val)).toFixed(1)}`);
    }
    return pts.join(' ');
  };

  const refPath = makeCurve(refP50);
  const livePath = makeCurve(liveP50);

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-stretch">
      {/* Left Visual Stage */}
      <div className="lg:col-span-8 bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl overflow-hidden flex flex-col">
        <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3 bg-[#F8FAFC]">
          <span className="font-mono text-xs font-medium text-[#0F172A]">
            Hb(O₂)₄ + H⁺ ⇌ HbH⁺ + 4 O₂
          </span>
          <span
            className={`text-xs font-semibold ${
              liveP50 > refP50 + 2
                ? 'text-[#B91C1C]'
                : liveP50 < refP50 - 2
                  ? 'text-[#0284C7]'
                  : 'text-[#059669]'
            }`}
          >
            {shiftLabel}
          </span>
        </div>

        <div className="flex-1 p-3 sm:p-5 flex items-center justify-center">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="w-full h-auto"
            role="img"
            aria-label="Interactive Oxygen-Hemoglobin Dissociation Curve demonstrating the Bohr effect"
          >
            {/* Grid */}
            {[0, 20, 40, 60, 80, 100].map((sat) => (
              <g key={`sat-${sat}`}>
                <line
                  x1={padL}
                  y1={sy(sat)}
                  x2={W - padR}
                  y2={sy(sat)}
                  stroke={sat === 0 ? '#64748B' : '#E2E8F0'}
                  strokeWidth={sat === 0 ? 1.2 : 0.8}
                />
                <text
                  x={padL - 8}
                  y={sy(sat) + 3}
                  textAnchor="end"
                  className="fill-[#64748B] font-mono text-[10px]"
                >
                  {sat}%
                </text>
              </g>
            ))}

            {[0, 20, 40, 60, 80, 100].map((p) => (
              <g key={`po2-${p}`}>
                <line
                  x1={sx(p)}
                  y1={padT}
                  x2={sx(p)}
                  y2={H - padB}
                  stroke={p === 0 ? '#64748B' : '#E2E8F0'}
                  strokeWidth={p === 0 ? 1.2 : 0.8}
                />
                <text
                  x={sx(p)}
                  y={H - padB + 16}
                  textAnchor="middle"
                  className="fill-[#64748B] font-mono text-[10px]"
                >
                  {p}
                </text>
              </g>
            ))}

            {/* Axis titles */}
            <text
              x={padL + plotW / 2}
              y={H - 10}
              textAnchor="middle"
              className="fill-[#334155] text-[11px] font-medium"
            >
              Oxygen partial pressure, pO₂ (mmHg)
            </text>
            <text
              transform={`translate(16, ${padT + plotH / 2}) rotate(-90)`}
              textAnchor="middle"
              className="fill-[#334155] text-[11px] font-medium"
            >
              O₂ saturation (%)
            </text>

            {/* Shaded net oxygen delivered band */}
            <rect
              x={sx(musclePO2) - 4}
              y={sy(lungSat)}
              width={8}
              height={Math.max(0, sy(muscleSat) - sy(lungSat))}
              rx={3}
              fill="#DBEAFE"
            />
            <line
              x1={sx(musclePO2)}
              y1={sy(lungSat)}
              x2={sx(lungPO2)}
              y2={sy(lungSat)}
              stroke="#94A3B8"
              strokeWidth={1.1}
              strokeDasharray="4 3"
            />

            {/* Reference curve (pH 7.4) */}
            <path
              d={refPath}
              fill="none"
              stroke="#94A3B8"
              strokeWidth={1.8}
              strokeDasharray="5 4"
            />

            {/* Live shifted curve */}
            <path
              d={livePath}
              fill="none"
              stroke={liveP50 > refP50 + 2 ? '#DC2626' : liveP50 < refP50 - 2 ? '#0284C7' : '#059669'}
              strokeWidth={3}
              strokeLinecap="round"
              style={{ transition: 'stroke 240ms ease' }}
            />
            {/* Animated oxygen flow trace */}
            <path
              d={livePath}
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.65"
              strokeWidth={1.5}
              strokeLinecap="round"
              className="rw-particle-flow pointer-events-none"
            />

            {/* P50 horizontal guide */}
            <line
              x1={padL}
              y1={sy(50)}
              x2={sx(liveP50)}
              y2={sy(50)}
              stroke="#64748B"
              strokeWidth={1}
              strokeDasharray="3 3"
            />
            <circle cx={sx(liveP50)} cy={sy(50)} r={4.5} fill="#0F172A" />
            <text
              x={sx(liveP50) + 8}
              y={sy(50) + 14}
              className="fill-[#0F172A] font-mono text-[10px] font-medium"
            >
              P₅₀ = {liveP50.toFixed(1)}
            </text>

            {/* Muscle delivery marker */}
            <line
              x1={sx(musclePO2)}
              y1={padT}
              x2={sx(musclePO2)}
              y2={H - padB}
              stroke="#DC2626"
              strokeWidth={1.2}
              strokeDasharray="3 3"
            />
            <circle
              cx={sx(musclePO2)}
              cy={sy(muscleSat)}
              r={11}
              fill="none"
              stroke="#DC2626"
              strokeWidth={1.5}
              className="rw-node-ring pointer-events-none"
            />
            <circle
              cx={sx(musclePO2)}
              cy={sy(muscleSat)}
              r={6}
              fill="#DC2626"
              stroke="#FFFFFF"
              strokeWidth={2}
            />
            <text
              x={sx(musclePO2) + 9}
              y={sy(muscleSat) - 8}
              className="fill-[#991B1B] font-mono text-[10px] font-semibold"
            >
              Muscle {muscleSat.toFixed(0)}%
            </text>

            {/* Lung loading marker */}
            <circle
              cx={sx(lungPO2)}
              cy={sy(lungSat)}
              r={10.5}
              fill="none"
              stroke="#0284C7"
              strokeWidth={1.4}
              className="rw-node-ring pointer-events-none"
            />
            <circle
              cx={sx(lungPO2)}
              cy={sy(lungSat)}
              r={6}
              fill="#0284C7"
              stroke="#FFFFFF"
              strokeWidth={2}
            />
            <text
              x={sx(lungPO2) - 8}
              y={sy(lungSat) - 10}
              textAnchor="end"
              className="fill-[#0369A1] font-mono text-[10px] font-semibold"
            >
              Lungs {lungSat.toFixed(0)}%
            </text>

            {/* Delivered label */}
            <text
              x={sx(musclePO2) - 10}
              y={(sy(lungSat) + sy(muscleSat)) / 2}
              textAnchor="end"
              className="fill-[#1D4ED8] font-mono text-[10px] font-semibold"
            >
              {delivered.toFixed(0)}% unloaded
            </text>
          </svg>
        </div>

        <div className="px-5 py-3.5 border-t border-[#E2E8F0] bg-[#F8FAFC] grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <p className="text-[11px] text-[#64748B]">Lung saturation</p>
            <p className="font-mono text-sm font-semibold text-[#0284C7] tabular-nums">
              {lungSat.toFixed(1)}%
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#64748B]">Muscle saturation</p>
            <p className="font-mono text-sm font-semibold text-[#B91C1C] tabular-nums">
              {muscleSat.toFixed(1)}%
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#64748B]">Net O₂ delivered</p>
            <p className="font-mono text-sm font-semibold text-[#1D4ED8] tabular-nums">
              {delivered.toFixed(1)}%
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[#64748B]">vs. resting pH 7.4</p>
            <p
              className={`font-mono text-sm font-semibold tabular-nums ${
                deltaDelivery >= 0 ? 'text-[#059669]' : 'text-[#B91C1C]'
              }`}
            >
              {deltaDelivery >= 0 ? `+${deltaDelivery.toFixed(1)}%` : `${deltaDelivery.toFixed(1)}%`}
            </p>
          </div>
        </div>
      </div>

      {/* Right Control Deck */}
      <div className="lg:col-span-4 bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl p-6 flex flex-col justify-between gap-6">
        <div className="space-y-6">
          <div>
            <p className="text-xs font-semibold text-[#64748B] mb-2.5">Guided physiological states</p>
            <div className="grid grid-cols-2 gap-2">
              {BOHR_STAGES.map((s, idx) => (
                <button
                  key={s.title}
                  type="button"
                  onClick={() => applyStage(idx)}
                  className={`text-left px-3 py-2 text-xs font-medium rounded-lg border transition-colors ${
                    stageIndex === idx
                      ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1E3A8A]'
                      : 'bg-[#FFFFFF] border-[#E2E8F0] text-[#334155] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {s.title}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <label htmlFor="bio-ph" className="font-medium text-[#0F172A]">
                  Blood pH
                </label>
                <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
                  pH {pH.toFixed(2)}
                </span>
              </div>
              <input
                id="bio-ph"
                type="range"
                min={6.8}
                max={7.6}
                step={0.05}
                value={pH}
                onChange={(e) => setPH(parseFloat(e.target.value))}
                className="studio-slider"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <label htmlFor="bio-co2" className="font-medium text-[#0F172A]">
                  CO₂ partial pressure
                </label>
                <span className="font-mono font-semibold text-[#B91C1C] tabular-nums">
                  {pCO2} mmHg
                </span>
              </div>
              <input
                id="bio-co2"
                type="range"
                min={20}
                max={80}
                step={5}
                value={pCO2}
                onChange={(e) => setPCO2(Number(e.target.value))}
                className="studio-slider"
              />
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <label htmlFor="bio-muscle" className="font-medium text-[#0F172A]">
                  Tissue / muscle pO₂
                </label>
                <span className="font-mono font-semibold text-[#0284C7] tabular-nums">
                  {musclePO2} mmHg
                </span>
              </div>
              <input
                id="bio-muscle"
                type="range"
                min={15}
                max={55}
                step={5}
                value={musclePO2}
                onChange={(e) => setMusclePO2(Number(e.target.value))}
                className="studio-slider"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => applyStage(0)}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#334155] bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded-lg transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Reset to Resting State
          </button>
        </div>

        <div className="p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg">
          <p className="text-xs font-semibold text-[#0F172A]">Concept insight</p>
          <p className="mt-1.5 text-xs leading-relaxed text-[#334155]">
            {BOHR_STAGES[stageIndex].insight}
          </p>
          <p className="mt-2 font-mono text-[11px] text-[#64748B] tabular-nums">
            P₅₀ = {liveP50.toFixed(1)} mmHg (baseline 26.8)
          </p>
        </div>
      </div>
    </div>
  );
}
