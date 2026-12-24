// Consolidated types, local persistence, presets, and lab metadata.

// --- Types ---

export type DomainId = 'calculus' | 'mechanics' | 'biochem';

export type AppView = 'studio' | 'labs' | 'coach' | 'evidence';

export type StudioStage = 'teach' | 'map' | 'lab' | 'transfer';

export type LearnerMood = 'curious' | 'stuck' | 'frustrated';

export type HintLevel = 1 | 2 | 3;

export type CausalDirection = 'up' | 'down' | 'same';

export interface DynamicNode {
  id: string;
  title: string;
  shortTitle: string;
  level: number; // 0 = foundation, 1 = bridge, 2 = target
  prereqs: string[];
  summary: string;
  formulaOrRule: string;
  commonMisconception: string;
  buzzwordsToWatch: string[];
}

export interface CausalOutcome {
  id: string;
  label: string;
  whenDriverIncreases: CausalDirection;
  whenDriverDecreases: CausalDirection;
  whyIncrease: string;
  whyDecrease: string;
}

export interface CausalLabSpec {
  title: string;
  driverLabel: string;
  driverUnit: string;
  baselineSummary: string;
  mechanismChain: string;
  outcomes: CausalOutcome[];
}

export interface TransferChallenge {
  contextLabel: string;
  prompt: string;
  hint: string;
  whatStrongAnswerCovers: string;
}

export interface DiagnosticSession {
  id: string;
  title: string;
  domain: string;
  coreQuestion: string;
  examTrapSummary: string;
  teachBackPrompt: string;
  builtinLab: 'none' | DomainId;
  nodes: DynamicNode[];
  causalLab: CausalLabSpec;
  transferChallenge: TransferChallenge;
  sourcePreview?: string;
  sampleFlawedTeachBack?: {
    confidence: number;
    text: string;
  };
}

export interface XRaySegment {
  quote: string;
  status: 'solid' | 'buzzword' | 'misconception';
  note: string;
}

export interface BuzzwordHit {
  term: string;
  whyHollow: string;
}

export interface XRayResult {
  clarityScore: number;
  statedConfidence: number;
  calibrationDelta: number; // statedConfidence - clarityScore
  calibrationLabel: string;
  verdictHeadline: string;
  overallSummary: string;
  flaggedNodeId: string;
  misconceptionLabel: string;
  buzzwordsDetected: BuzzwordHit[];
  segments: XRaySegment[];
  socraticQuestion: string;
  labSuggestion: string;
}

export interface TransferResult {
  transferred: 'strong' | 'partial' | 'needs-work';
  postClarityScore: number;
  growthDelta: number;
  headline: string;
  evidenceSummary: string;
  growthComparison: string;
  nextStep: string;
}

export interface EvidenceRecord {
  id: string;
  createdAt: string;
  sessionTitle: string;
  domain: string;
  misconceptionLabel: string;
  flaggedNodeTitle: string;
  statedConfidence: number;
  baselineClarity: number;
  calibrationDelta: number;
  postClarity?: number;
  growthDelta?: number;
  transferred?: 'strong' | 'partial' | 'needs-work';
  buzzwords: string[];
  initialExplanation: string;
  transferAnswer?: string;
  keyTakeaway: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  mood?: LearnerMood;
  hintLevel?: HintLevel;
  timestamp: string;
}

export interface StoredAppState {
  evidence: EvidenceRecord[];
  activeLabDomain: DomainId;
}

export interface SavedSessionSnapshot {
  session: DiagnosticSession;
  stage: StudioStage;
  statedConfidence: number;
  teachText: string;
  xrayResult: XRayResult | null;
  transferText: string;
  transferResult: TransferResult | null;
  evidenceSavedId: string | null;
}

// Legacy compatibility types for handcrafted simulations / reference data
export interface ReasoningOption {
  id: string;
  label: string;
  rationale: string;
  surfaceCorrect: boolean;
  status: 'clear' | 'developing' | 'gap';
  misconceptionTag: string;
  feedback: string;
  rootNodeId?: string;
}

export interface ConceptNode {
  id: string;
  domainId: DomainId;
  title: string;
  shortTitle: string;
  summary: string;
  formula?: string;
  x: number;
  y: number;
  prereqs: string[];
  questionPrompt: string;
  options: ReasoningOption[];
  simulationPreset: {
    label: string;
    stageIndex: number;
  };
  commonTrap: string;
}

export interface DomainMeta {
  id: DomainId;
  title: string;
  shortTitle: string;
  subtitle: string;
  image: string;
  imageAlt: string;
  coreQuestion: string;
  problemStatement: string;
  nodes: ConceptNode[];
}

export const LAB_DOMAINS: { id: DomainId; shortTitle: string }[] = [
  { id: 'calculus', shortTitle: 'Calculus' },
  { id: 'mechanics', shortTitle: 'Mechanics' },
  { id: 'biochem', shortTitle: 'Biochemistry' },
];

// --- Persistence & Export ---

const STORAGE_KEY = 'rootwork_evidence_v2';
const SESSION_KEY = 'rootwork_active_session_v1';

const DEFAULT_STATE: StoredAppState = {
  evidence: [],
  activeLabDomain: 'calculus',
};

export function loadAppState(): StoredAppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<StoredAppState>;

    const activeLabDomain: DomainId =
      parsed.activeLabDomain === 'calculus' ||
      parsed.activeLabDomain === 'mechanics' ||
      parsed.activeLabDomain === 'biochem'
        ? parsed.activeLabDomain
        : 'calculus';

    const evidence: EvidenceRecord[] = Array.isArray(parsed.evidence)
      ? parsed.evidence.slice(0, 60)
      : [];

    return { evidence, activeLabDomain };
  } catch {
    return DEFAULT_STATE;
  }
}

export function saveAppState(state: StoredAppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or privacy restrictions gracefully
  }
}

export function loadSessionSnapshot(): SavedSessionSnapshot | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedSessionSnapshot;
    if (!parsed || !parsed.session || !Array.isArray(parsed.session.nodes)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveSessionSnapshot(snapshot: SavedSessionSnapshot | null): void {
  try {
    if (!snapshot) {
      window.localStorage.removeItem(SESSION_KEY);
      return;
    }
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota or privacy restrictions gracefully
  }
}

export function exportEvidenceMarkdown(evidence: EvidenceRecord[]): string {
  const lines = [
    '# Rootwork Understanding & Readiness Brief',
    '',
    `Generated ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`,
    '',
  ];

  if (evidence.length === 0) {
    lines.push('No diagnostic sessions completed yet.');
    return lines.join('\n');
  }

  for (const item of evidence) {
    lines.push(`## ${item.sessionTitle} (${item.domain})`);
    lines.push(
      `Confidence: ${item.statedConfidence}% | Baseline clarity: ${item.baselineClarity}% | Calibration gap: ${item.calibrationDelta >= 0 ? `+${item.calibrationDelta}` : item.calibrationDelta} pts`
    );
    if (typeof item.postClarity === 'number') {
      lines.push(
        `Far-transfer clarity: ${item.postClarity}% (${item.growthDelta !== undefined && item.growthDelta >= 0 ? `+${item.growthDelta}` : item.growthDelta ?? 0} pt shift · ${item.transferred ?? 'completed'})`
      );
    }
    lines.push(`Root concept flagged: ${item.flaggedNodeTitle}: ${item.misconceptionLabel}`);
    if (item.buzzwords.length > 0) {
      lines.push(`Buzzwords unpacked: ${item.buzzwords.join(', ')}`);
    }
    lines.push('');
    lines.push(`**Cold baseline explanation:** ${item.initialExplanation}`);
    if (item.transferAnswer) {
      lines.push('');
      lines.push(`**Far-transfer response:** ${item.transferAnswer}`);
    }
    lines.push('');
    lines.push(`**Key takeaway:** ${item.keyTakeaway}`);
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  return lines.join('\n');
}

// --- Diagnostic Presets ---

export const PRESET_SESSIONS: DiagnosticSession[] = [
  {
    id: 'preset-econ-rates',
    title: 'Why Interest Rates Cool Inflation',
    domain: 'Macroeconomics',
    coreQuestion: 'When the central bank raises interest rates, what actually slows rising prices?',
    examTrapSummary:
      'Students memorize "higher rates = lower inflation" for AP Econ exams without tracing how borrowing costs ripple into household demand, wages, and pricing power.',
    teachBackPrompt:
      'Imagine explaining to a curious friend why raising interest rates makes everyday groceries and rent stop rising as fast, without just saying "it slows the economy."',
    builtinLab: 'none',
    sampleFlawedTeachBack: {
      confidence: 85,
      text: 'Raising interest rates cools inflation because of monetary tightening. When the Fed increases the rate, banks make everything more expensive, so grocery stores immediately lower their sticker prices back to what they were before.',
    },
    nodes: [
      {
        id: 'n1',
        title: 'Cost of Borrowing',
        shortTitle: 'Borrowing Cost',
        level: 0,
        prereqs: [],
        summary: 'Higher policy rates raise mortgage, auto, and business loan payments across the economy.',
        formulaOrRule: '↑ Policy rate ⇒ ↑ Loan interest cost',
        commonMisconception: 'Thinking banks directly change grocery prices when interest rates move.',
        buzzwordsToWatch: ['monetary tightening', 'cost of capital'],
      },
      {
        id: 'n2',
        title: 'Incentive to Save vs. Spend',
        shortTitle: 'Save vs. Spend',
        level: 0,
        prereqs: [],
        summary: 'Higher returns on savings reward waiting, pulling discretionary cash out of immediate spending.',
        formulaOrRule: '↑ Opportunity cost of spending now',
        commonMisconception: 'Assuming people only change behavior when they want to borrow money.',
        buzzwordsToWatch: ['opportunity cost', 'liquidity'],
      },
      {
        id: 'n3',
        title: 'Aggregate Demand Cooling',
        shortTitle: 'Demand Cooling',
        level: 1,
        prereqs: ['n1', 'n2'],
        summary: 'Households buy fewer big-ticket items and firms postpone expansion, shrinking total demand pressure.',
        formulaOrRule: 'AD = C + I + G + (X − M) ↓',
        commonMisconception: 'Confusing slower inflation (prices rising slower) with deflation (prices falling back down).',
        buzzwordsToWatch: ['aggregate demand', 'cooling'],
      },
      {
        id: 'n4',
        title: 'Pricing Power & Wage Pressure',
        shortTitle: 'Pricing Power',
        level: 1,
        prereqs: ['n1'],
        summary: 'When customers hesitate to pay more, businesses lose the ability to pass along steep price hikes.',
        formulaOrRule: 'Weaker sales ⇒ Smaller markups',
        commonMisconception: 'Forgetting that businesses keep raising prices only while buyers keep absorbing them.',
        buzzwordsToWatch: ['wage-price spiral', 'pricing power'],
      },
      {
        id: 'n5',
        title: 'Slower Inflation Rate (Disinflation)',
        shortTitle: 'Disinflation',
        level: 2,
        prereqs: ['n3', 'n4'],
        summary: 'Prices typically still rise, just at a noticeably smaller annual percentage than before.',
        formulaOrRule: 'π: 7% → 3% (still > 0%)',
        commonMisconception: 'Expecting higher rates to roll prices back to what they cost three years ago.',
        buzzwordsToWatch: ['disinflation', 'price stability'],
      },
    ],
    causalLab: {
      title: 'Interest Rate Transmission Simulator',
      driverLabel: 'Central Bank Interest Rate',
      driverUnit: 'Policy Rate Change',
      baselineSummary: 'Assume inflation is elevated at 6% while unemployment is low and consumer borrowing is strong.',
      mechanismChain:
        'A higher policy rate raises loan costs and rewards saving, reducing spending and business expansion. Softer demand weakens firms’ pricing power, slowing the pace of future price increases.',
      outcomes: [
        {
          id: 'o1',
          label: 'New mortgages & business loans',
          whenDriverIncreases: 'down',
          whenDriverDecreases: 'up',
          whyIncrease: 'Higher monthly interest payments price out marginal borrowers and delay expansions.',
          whyDecrease: 'Cheaper financing lets more households and firms borrow and invest.',
        },
        {
          id: 'o2',
          label: 'Yield earned on savings accounts',
          whenDriverIncreases: 'up',
          whenDriverDecreases: 'down',
          whyIncrease: 'Banks pay more to attract deposits, making holding cash more attractive than spending it.',
          whyDecrease: 'Lower savings returns reduce the reward for delaying purchases.',
        },
        {
          id: 'o3',
          label: 'Firms’ ability to raise prices rapidly',
          whenDriverIncreases: 'down',
          whenDriverDecreases: 'up',
          whyIncrease: 'More cautious buyers push back against price hikes, forcing businesses to compete on price.',
          whyDecrease: 'Flush demand lets sellers pass costs straight to buyers without losing sales.',
        },
        {
          id: 'o4',
          label: 'Overall price level instantly next week',
          whenDriverIncreases: 'same',
          whenDriverDecreases: 'same',
          whyIncrease: 'Monetary policy works with long lags (months to quarters), so existing sticker prices rarely drop overnight.',
          whyDecrease: 'Lower rates take months to ripple through credit, hiring, and retail pricing.',
        },
      ],
    },
    transferChallenge: {
      contextLabel: 'Novel Scenario · Housing & Tuition',
      prompt:
        'Suppose a central bank cuts interest rates sharply after inflation stabilizes at 2%, expecting home prices to stay flat because "there are plenty of houses." Explain why home prices often surge anyway.',
      hint: 'Ask what changes about the monthly payment a buyer can afford, even if the sticker price looks the same.',
      whatStrongAnswerCovers:
        'Lower mortgage rates shrink monthly financing costs and lower the return on saving, boosting buyer purchasing power and bidding up home demand.',
    },
  },
  {
    id: 'preset-physics-force',
    title: 'Steady Motion & Zero Net Force',
    domain: 'Physics',
    coreQuestion: 'Does steady forward motion require an unbalanced forward force?',
    examTrapSummary:
      'Students ace F = ma plug-and-chug homework problems yet still believe moving objects carry an internal "push" that runs out over time.',
    teachBackPrompt:
      'A crate glides right across a warehouse floor at a completely constant speed while you push with 40 N and friction drags back with 40 N. Explain why it does NOT slow down.',
    builtinLab: 'mechanics',
    sampleFlawedTeachBack: {
      confidence: 80,
      text: 'Because of Newton’s first law and inertia, the crate keeps gliding for a little while using the leftover force from the initial push. Once 40 N of friction cancels out the 40 N push completely, the net force is zero so it will gradually stop.',
    },
    nodes: [
      {
        id: 'n1',
        title: 'Velocity vs. Acceleration',
        shortTitle: 'Vel. vs Accel.',
        level: 0,
        prereqs: [],
        summary: 'Velocity is how fast you move now; acceleration is only how fast velocity changes.',
        formulaOrRule: 'a = Δv / Δt',
        commonMisconception: 'Assuming non-zero velocity proves acceleration is non-zero.',
        buzzwordsToWatch: ['momentum', 'vector'],
      },
      {
        id: 'n2',
        title: 'Net (Unbalanced) Force',
        shortTitle: 'Net Force',
        level: 0,
        prereqs: [],
        summary: 'Opposing forces add as vectors; only the leftover difference changes motion.',
        formulaOrRule: 'F_net = F_push − F_friction',
        commonMisconception: 'Treating balanced forces as a signal that the object must come to rest.',
        buzzwordsToWatch: ['net force', 'cancel out'],
      },
      {
        id: 'n3',
        title: 'Inertia (First Law)',
        shortTitle: 'Inertia',
        level: 1,
        prereqs: ['n1', 'n2'],
        summary: 'Matter naturally preserves whatever velocity it already has unless an unbalanced force interferes.',
        formulaOrRule: 'ΣF = 0 ⇒ v stays constant',
        commonMisconception: 'Imagining objects store a leftover "impetus" from the hand or stick.',
        buzzwordsToWatch: ['inertia', 'Newton’s first law'],
      },
      {
        id: 'n4',
        title: 'Braking & Opposing Vectors',
        shortTitle: 'Braking Force',
        level: 1,
        prereqs: ['n1', 'n2'],
        summary: 'Slowing down means net force points opposite to velocity, not zero.',
        formulaOrRule: 'v > 0 and a < 0 ⇒ slowing',
        commonMisconception: 'Believing net force must always point the same direction the object moves.',
        buzzwordsToWatch: ['deceleration', 'resistance'],
      },
      {
        id: 'n5',
        title: 'Dynamic Equilibrium',
        shortTitle: 'Equilibrium',
        level: 2,
        prereqs: ['n3', 'n4'],
        summary: 'Zero net force covers both parked objects AND steadily cruising objects.',
        formulaOrRule: 'a = 0 ⇔ v = 0 OR v = const',
        commonMisconception: 'Equating equilibrium strictly with standing still.',
        buzzwordsToWatch: ['equilibrium', 'terminal velocity'],
      },
    ],
    causalLab: {
      title: 'Force & Motion Vector Check',
      driverLabel: 'Forward Applied Push',
      driverUnit: 'Compare against fixed 20 N friction',
      baselineSummary: 'A 4 kg cart is already gliding right at 4.5 m/s while friction pulls left at 20 N.',
      mechanismChain:
        'Only the unbalanced net force (Push − Friction) creates acceleration. Matching friction preserves speed; exceeding friction speeds up; dropping below friction slows the cart down.',
      outcomes: [
        {
          id: 'o1',
          label: 'Net force pointing right',
          whenDriverIncreases: 'up',
          whenDriverDecreases: 'down',
          whyIncrease: 'Adding push above friction creates positive leftover force rightward.',
          whyDecrease: 'Reducing push below friction flips the net force leftward.',
        },
        {
          id: 'o2',
          label: 'Cart acceleration',
          whenDriverIncreases: 'up',
          whenDriverDecreases: 'down',
          whyIncrease: 'Because a = F_net / m, extra forward force increases velocity each second.',
          whyDecrease: 'Negative net force creates leftward acceleration that drains forward speed.',
        },
        {
          id: 'o3',
          label: 'Cart mass (inertia)',
          whenDriverIncreases: 'same',
          whenDriverDecreases: 'same',
          whyIncrease: 'Pushing harder changes net force, not the amount of matter in the cart.',
          whyDecrease: 'Less push does not alter mass; it alters acceleration.',
        },
      ],
    },
    transferChallenge: {
      contextLabel: 'Novel Scenario · Space Probe',
      prompt:
        'A Voyager space probe has run out of forward thruster fuel billions of miles from Earth, yet it keeps coasting out of the solar system at 17 km/s. What keeps it moving, and what would happen if it fired a tiny engine straight backward?',
      hint: 'Ask what opposing force exists in deep vacuum to cancel its motion.',
      whatStrongAnswerCovers:
        'No forward force is needed to maintain velocity in near-frictionless space; firing backward creates a net force opposing velocity, slowing it down.',
    },
  },
  {
    id: 'preset-bio-bohr',
    title: 'Why Blood Drops Oxygen in Muscles',
    domain: 'Biochemistry',
    coreQuestion: 'Why does lower blood pH help active muscles get MORE oxygen instead of less?',
    examTrapSummary:
      'Pre-med and AP Bio students memorize "Bohr shifts right during exercise" while mistakenly thinking lower oxygen saturation means worse oxygen delivery.',
    teachBackPrompt:
      'Explain why a runner’s sprinting leg muscles receive MORE oxygen when rising CO₂ makes blood slightly more acidic and lowers hemoglobin’s oxygen affinity.',
    builtinLab: 'biochem',
    sampleFlawedTeachBack: {
      confidence: 85,
      text: 'When muscles sprint, CO₂ makes blood pH go up, causing an allosteric Bohr shift to the right. That lowers oxygen saturation, which means hemoglobin holds on tighter so the lungs can push more oxygen into the blood using diffusion.',
    },
    nodes: [
      {
        id: 'n1',
        title: 'Partial Pressure Gradients',
        shortTitle: 'pO₂ Gradient',
        level: 0,
        prereqs: [],
        summary: 'Oxygen unloads passively wherever surrounding tissue pO₂ falls well below lung pO₂.',
        formulaOrRule: 'Lungs ~100 → Muscle ~25 mmHg',
        commonMisconception: 'Thinking red blood cells actively pump O₂ into tissue using ATP.',
        buzzwordsToWatch: ['diffusion', 'gradient'],
      },
      {
        id: 'n2',
        title: 'CO₂ & Inverse pH Scale',
        shortTitle: 'CO₂ & pH',
        level: 0,
        prereqs: [],
        summary: 'Metabolic CO₂ forms carbonic acid and H⁺ ions, lowering blood pH from 7.4 toward 7.2.',
        formulaOrRule: 'CO₂ + H₂O ⇌ H⁺ + HCO₃⁻',
        commonMisconception: 'Confusing higher acidity (more H⁺) with a higher pH number.',
        buzzwordsToWatch: ['buffer', 'acidosis'],
      },
      {
        id: 'n3',
        title: 'Cooperative S-Curve Shape',
        shortTitle: 'S-Curve',
        level: 1,
        prereqs: ['n1'],
        summary: 'Hemoglobin stays nearly full on the lung plateau yet releases rapidly over steep tissue values.',
        formulaOrRule: 'Hb(O₂)₄ ⇌ Hb + 4 O₂',
        commonMisconception: 'Assuming tighter oxygen binding is always better for the body.',
        buzzwordsToWatch: ['cooperativity', 'sigmoidal'],
      },
      {
        id: 'n4',
        title: 'Allosteric Right Shift (Bohr)',
        shortTitle: 'Bohr Shift',
        level: 1,
        prereqs: ['n2', 'n3'],
        summary: 'Extra H⁺ stabilizes the low-affinity T-state, shifting the dissociation curve right.',
        formulaOrRule: '↓ pH ⇒ ↑ P₅₀ (right shift)',
        commonMisconception: 'Reading lower saturation at tissue exit as "less oxygen reached the muscle."',
        buzzwordsToWatch: ['allosteric', 'T-state'],
      },
      {
        id: 'n5',
        title: 'Net Delivery = Lungs − Tissue',
        shortTitle: 'Net Delivery',
        level: 2,
        prereqs: ['n4'],
        summary: 'Total O₂ unloaded equals how much saturation drops between leaving lungs and exiting tissue.',
        formulaOrRule: 'Delivered = S(lung) − S(tissue)',
        commonMisconception: 'Evaluating oxygen delivery from a single curve point instead of the vertical drop.',
        buzzwordsToWatch: ['saturation', 'affinity'],
      },
    ],
    causalLab: {
      title: 'Blood pH & Oxygen Unloading',
      driverLabel: 'Tissue CO₂ & Acidity (Lower pH)',
      driverUnit: 'Sprinting vs Resting',
      baselineSummary: 'Hemoglobin loads ~97% O₂ in lungs (pO₂ 100 mmHg) and passes muscle capillaries (pO₂ 25–40 mmHg).',
      mechanismChain:
        'More CO₂ raises H⁺ (lowering pH), loosening hemoglobin’s grip (higher P₅₀). Because the upper lung plateau stays high while muscle saturation drops sharply, the net cargo unloaded rises.',
      outcomes: [
        {
          id: 'o1',
          label: 'Blood pH number',
          whenDriverIncreases: 'down',
          whenDriverDecreases: 'up',
          whyIncrease: 'More H⁺ ions make blood more acidic, which drops pH below 7.4.',
          whyDecrease: 'Less CO₂/H⁺ raises pH toward alkalinity.',
        },
        {
          id: 'o2',
          label: 'Hemoglobin’s grip on O₂ (affinity)',
          whenDriverIncreases: 'down',
          whenDriverDecreases: 'up',
          whyIncrease: 'H⁺ stabilizes the tense (T) state so oxygen detaches more easily.',
          whyDecrease: 'Lower acidity keeps hemoglobin locked tightly in the relaxed (R) state.',
        },
        {
          id: 'o3',
          label: 'O₂ remaining bound leaving muscle',
          whenDriverIncreases: 'down',
          whenDriverDecreases: 'up',
          whyIncrease: 'More oxygen jumped off the carrier into the working muscle cells.',
          whyDecrease: 'Tighter binding traps oxygen on the protein so less leaves.',
        },
        {
          id: 'o4',
          label: 'Net O₂ delivered to muscle tissue',
          whenDriverIncreases: 'up',
          whenDriverDecreases: 'down',
          whyIncrease: 'A steeper drop from ~95% in lungs to ~28% in muscle unloads far more oxygen.',
          whyDecrease: 'A left shift shrinks the gap between lung loading and tissue unloading.',
        },
      ],
    },
    transferChallenge: {
      contextLabel: 'Novel Scenario · Fetal Hemoglobin',
      prompt:
        'Fetal hemoglobin has a LEFT-shifted oxygen curve compared to adult maternal hemoglobin. Why is that shift essential across the placenta, even though a left shift hurts adult sprinting muscles?',
      hint: 'In the placenta, the fetus must pull oxygen AWAY from the mother’s blood.',
      whatStrongAnswerCovers:
        'At the same placental pO₂, fetal hemoglobin’s higher affinity (left shift) lets it pull oxygen off maternal hemoglobin toward the fetus.',
    },
  },
  {
    id: 'preset-calc-deriv',
    title: 'Derivatives Beyond the Power Rule',
    domain: 'Calculus',
    coreQuestion: 'Why can a single frozen point on a smooth curve have a real slope?',
    examTrapSummary:
      'Students compute f′(x) effortlessly with algebraic rules yet confuse the height of a curve f(x) with its steepness f′(x), and get stuck at 0/0.',
    teachBackPrompt:
      'Explain why a curve sitting below the x-axis (negative value) can still have a positive derivative, and why we use a limit instead of plugging in Δx = 0.',
    builtinLab: 'calculus',
    sampleFlawedTeachBack: {
      confidence: 90,
      text: 'You just use the power rule to take the derivative, and since it is below the x-axis the slope should be negative too. We use limits instead of plugging in Δx = 0 just as a rounding approximation for really tiny numbers.',
    },
    nodes: [
      {
        id: 'n1',
        title: 'Average Rate (Secant)',
        shortTitle: 'Average Rate',
        level: 0,
        prereqs: [],
        summary: 'Slope of the straight bridge connecting two distinct points on a curve.',
        formulaOrRule: 'm = [f(x+Δx) − f(x)] / Δx',
        commonMisconception: 'Thinking average slope equals the slope at every point inside the interval.',
        buzzwordsToWatch: ['slope', 'secant'],
      },
      {
        id: 'n2',
        title: 'Limits Without Division by Zero',
        shortTitle: 'Limits',
        level: 0,
        prereqs: [],
        summary: 'Tracking what the secant ratio settles toward as Δx shrinks arbitrarily close to 0.',
        formulaOrRule: 'lim (Δx → 0)',
        commonMisconception: 'Assuming a limit is just an approximate guess or literally plugging in 0.',
        buzzwordsToWatch: ['approaches', 'infinitesimal'],
      },
      {
        id: 'n3',
        title: 'Local Linearity (Zooming In)',
        shortTitle: 'Local Linearity',
        level: 1,
        prereqs: ['n1', 'n2'],
        summary: 'Every smooth curve looks flat like a straight line once magnified enough.',
        formulaOrRule: 'Δy ≈ f′(x) · Δx',
        commonMisconception: 'Thinking every continuous graph (like sharp corner |x|) has a derivative.',
        buzzwordsToWatch: ['smooth', 'continuity'],
      },
      {
        id: 'n4',
        title: 'Height vs. Slope Sign',
        shortTitle: 'Height vs. Slope',
        level: 1,
        prereqs: ['n1'],
        summary: 'f(x) tracks vertical position; f′(x) tracks uphill/downhill direction regardless of position.',
        formulaOrRule: 'f(x) < 0 can have f′(x) > 0',
        commonMisconception: 'Linking negative y-values with negative derivatives.',
        buzzwordsToWatch: ['instantaneous', 'rate of change'],
      },
      {
        id: 'n5',
        title: 'Turning Points & Extrema',
        shortTitle: 'Turning Points',
        level: 2,
        prereqs: ['n3', 'n4'],
        summary: 'A zero derivative only marks a peak or valley if slope switches sign across that point.',
        formulaOrRule: 'f′(x*) = 0 and sign flips',
        commonMisconception: 'Assuming every solution to f′(x) = 0 must be a maximum or minimum.',
        buzzwordsToWatch: ['critical point', 'optimization'],
      },
    ],
    causalLab: {
      title: 'Secant-to-Tangent Interval Explorer',
      driverLabel: 'Interval Width (Δx)',
      driverUnit: 'From wide span → tiny zoom',
      baselineSummary: 'At a bending section of a smooth curve f(x), we compare a secant line against the true tangent line.',
      mechanismChain:
        'Wider Δx averages out curvature across far-apart points. Shrinking Δx locks both rise and run onto the curve’s local straightness until secant slope converges on exact f′(x).',
      outcomes: [
        {
          id: 'o1',
          label: 'Gap between secant & tangent slope',
          whenDriverIncreases: 'up',
          whenDriverDecreases: 'down',
          whyIncrease: 'A wider interval bridges over curvature, creating larger error.',
          whyDecrease: 'Zooming tighter makes the curve behave almost identically to a straight line.',
        },
        {
          id: 'o2',
          label: 'Denominator Δx',
          whenDriverIncreases: 'up',
          whenDriverDecreases: 'down',
          whyIncrease: 'The two sample points drift farther apart horizontally.',
          whyDecrease: 'Δx moves toward 0 without ever hitting literal 0/0.',
        },
        {
          id: 'o3',
          label: 'Exact derivative value f′(x) at the anchor',
          whenDriverIncreases: 'same',
          whenDriverDecreases: 'same',
          whyIncrease: 'The curve’s true steepness at x does not depend on how wide your secant was drawn.',
          whyDecrease: 'Shrinking Δx only reveals the fixed slope already present at x.',
        },
      ],
    },
    transferChallenge: {
      contextLabel: 'Novel Scenario · Battery Charge Graph',
      prompt:
        'Your phone battery graph shows charge level at 12% and rising steeply. Later at 95%, it climbs very slowly. Compare the value of the function and its derivative at both moments, and explain what happens if the graph hits a sharp V-shaped kink when unplugged.',
      hint: 'Separate "how full the battery is" from "how fast it is filling."',
      whatStrongAnswerCovers:
        'At 12%, value is low yet derivative (charging speed) is high; at 95%, value is high yet derivative is low. A sharp kink means left and right rates disagree so the derivative does not exist there.',
    },
  },
];

export const QUICK_STARTER_TOPICS = [
  'Why does recursion need a base case and not overflow the call stack?',
  'Why do seasons happen (hint: it is NOT distance from the Sun)?',
  'Why does increasing temperature speed up almost every chemical reaction?',
  'Explain p-values without saying "probability the null hypothesis is true."',
];
