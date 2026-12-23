import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();

app.use(express.json({ limit: '8mb' }));

const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_IMAGE_BASE64_LENGTH = 5_500_000; // ~4 MB binary image

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function clampString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function extractValidImage(body: unknown): { mime_type: string; data: string } | null {
  if (!body || typeof body !== 'object') return null;
  const obj = body as { imageBase64?: unknown; imageMimeType?: unknown };
  const mime = typeof obj.imageMimeType === 'string' ? obj.imageMimeType.trim().toLowerCase() : '';
  const data = typeof obj.imageBase64 === 'string' ? obj.imageBase64.trim() : '';
  if (!mime || !data) return null;
  if (!ALLOWED_IMAGE_TYPES.has(mime)) return null;
  if (data.length > MAX_IMAGE_BASE64_LENGTH) return null;
  return { mime_type: mime, data };
}

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|API key not valid/i.test(raw)) {
    return { status: 400, message: 'The configured API key is invalid. Please check Settings > Secrets.' };
  }
  if (/PERMISSION_DENIED|403/i.test(raw)) {
    return { status: 403, message: 'API access was denied. Please check your key in Settings > Secrets.' };
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(raw)) {
    return { status: 429, message: 'Rate limit reached. Please wait a moment and try again.' };
  }
  return { status: 502, message: 'Unable to complete the analysis right now. Please try again.' };
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  });
});

// 1. Build a complete dynamic diagnostic session from ANY topic, pasted notes, problem, or uploaded photo
app.post('/api/build-session', async (req, res) => {
  const topic = clampString(req.body?.topic, 400);
  const sourceNotes = clampString(req.body?.sourceNotes, 4000);
  const imageBlock = extractValidImage(req.body);

  if (!topic && !sourceNotes && !imageBlock) {
    res.status(400).json({
      error: 'Please enter a topic, paste notes or a problem, or attach a clear image.',
    });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Live session generation is not configured yet. Please check your API key in Settings > Secrets.',
    });
    return;
  }

  const textPrompt = [
    topic ? `Target topic / question: ${topic}` : 'Infer the exact concept or question from the attached material.',
    sourceNotes ? `Student notes / problem context:\n"""${sourceNotes}"""` : '',
    '',
    'Build a rigorous conceptual mastery stress-test for a high school or early college student.',
    'Rules:',
    '- Return 5 connected prerequisite nodes ordered from foundational (level 0, 1–2 nodes) to bridge (level 1, 2 nodes) to target synthesis (level 2, 1–2 nodes). Use short stable ids like "n1", "n2", "n3", "n4", "n5". Every prereqs entry must reference an earlier node id.',
    '- Include realistic "buzzwordsToWatch" (technical terms students often drop to hide shaky understanding).',
    '- If the topic naturally matches Calculus derivatives/limits, Newtonian force/motion, or Oxygen-Hemoglobin Bohr effect, set builtinLab to "calculus", "mechanics", or "biochem" respectively; otherwise set builtinLab to "none".',
    '- Always build a vivid, scientifically accurate causalLab (Predict-Observe-Explain) with 1 controllable driver variable and 4 downstream effects whose directions ("up", "down", or "same") are strictly true when the driver INCREASES and when the driver DECREASES.',
    '- Make transferChallenge a genuinely novel scenario (different surface context from the original wording) that tests whether deep causal understanding survived.',
  ]
    .filter(Boolean)
    .join('\n');

  const inputPayload = imageBlock
    ? [
        { type: 'image' as const, mime_type: imageBlock.mime_type, data: imageBlock.data },
        { type: 'text' as const, text: textPrompt },
      ]
    : textPrompt;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are a world-class learning scientist and curriculum architect designing conceptual diagnostics that expose the Illusion of Competence (high grades without transferable understanding). Be concise, crystal clear, scientifically exact, and zero fluff.',
      input: inputPayload,
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Crisp title of the concept being stress-tested (max 7 words).' },
            domain: { type: 'string', description: 'Subject area, e.g. Physics, Economics, Biology, Computer Science.' },
            coreQuestion: { type: 'string', description: 'Compelling "why" question this session resolves.' },
            examTrapSummary: { type: 'string', description: 'How students commonly earn points here without true understanding (1-2 sentences).' },
            teachBackPrompt: { type: 'string', description: 'Prompt asking the learner to explain the core mechanism simply in their own words.' },
            builtinLab: {
              type: 'string',
              enum: ['none', 'calculus', 'mechanics', 'biochem'],
            },
            nodes: {
              type: 'array',
              minItems: 5,
              maxItems: 5,
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  title: { type: 'string' },
                  shortTitle: { type: 'string', description: 'Max 2-3 short words for graph node label.' },
                  level: { type: 'integer', description: '0 = foundation, 1 = bridge, 2 = target.' },
                  prereqs: { type: 'array', items: { type: 'string' } },
                  summary: { type: 'string' },
                  formulaOrRule: { type: 'string' },
                  commonMisconception: { type: 'string' },
                  buzzwordsToWatch: { type: 'array', items: { type: 'string' } },
                },
                required: [
                  'id',
                  'title',
                  'shortTitle',
                  'level',
                  'prereqs',
                  'summary',
                  'formulaOrRule',
                  'commonMisconception',
                  'buzzwordsToWatch',
                ],
              },
            },
            causalLab: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                driverLabel: { type: 'string', description: 'Name of the variable the learner adjusts, e.g. Central Bank Interest Rate.' },
                driverUnit: { type: 'string', description: 'Short context like "Higher vs Lower" or "pH 7.4 → 7.1".' },
                baselineSummary: { type: 'string' },
                mechanismChain: { type: 'string', description: 'Plain-language causal arrow explanation (2 sentences).' },
                outcomes: {
                  type: 'array',
                  minItems: 3,
                  maxItems: 4,
                  items: {
                    type: 'object',
                    properties: {
                      id: { type: 'string' },
                      label: { type: 'string' },
                      whenDriverIncreases: { type: 'string', enum: ['up', 'down', 'same'] },
                      whenDriverDecreases: { type: 'string', enum: ['up', 'down', 'same'] },
                      whyIncrease: { type: 'string', description: '1 concise causal sentence.' },
                      whyDecrease: { type: 'string', description: '1 concise causal sentence.' },
                    },
                    required: [
                      'id',
                      'label',
                      'whenDriverIncreases',
                      'whenDriverDecreases',
                      'whyIncrease',
                      'whyDecrease',
                    ],
                  },
                },
              },
              required: ['title', 'driverLabel', 'driverUnit', 'baselineSummary', 'mechanismChain', 'outcomes'],
            },
            transferChallenge: {
              type: 'object',
              properties: {
                contextLabel: { type: 'string', description: 'e.g. "Novel Engineering Scenario" or "Everyday Application".' },
                prompt: { type: 'string', description: 'Fresh scenario that tests the same root principle in an unfamiliar setting.' },
                hint: { type: 'string', description: 'Gentle nudge without revealing the answer.' },
                whatStrongAnswerCovers: { type: 'string', description: 'Key causal link a genuine explanation includes.' },
              },
              required: ['contextLabel', 'prompt', 'hint', 'whatStrongAnswerCovers'],
            },
          },
          required: [
            'title',
            'domain',
            'coreQuestion',
            'examTrapSummary',
            'teachBackPrompt',
            'builtinLab',
            'nodes',
            'causalLab',
            'transferChallenge',
          ],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'Empty session generated. Please try again.' });
      return;
    }

    const session = JSON.parse(rawText);
    res.json({ session });
  } catch (err) {
    const mapped = formatApiError(err);
    console.error('[api/build-session] Error:', err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// 2. Feynman Teach-Back & Sentence-Level Buzzword / Misconception X-Ray
app.post('/api/xray', async (req, res) => {
  const title = clampString(req.body?.title, 200);
  const domain = clampString(req.body?.domain, 120) || 'General';
  const promptAsked = clampString(req.body?.promptAsked, 600);
  const explanation = clampString(req.body?.explanation, 3000);
  const rawConf = Number(req.body?.statedConfidence);
  const statedConfidence = Number.isFinite(rawConf) ? Math.max(0, Math.min(100, Math.round(rawConf))) : 50;
  const nodes = Array.isArray(req.body?.nodes) ? req.body.nodes.slice(0, 6) : [];
  const imageBlock = extractValidImage(req.body);

  if ((!explanation || explanation.length < 15) && !imageBlock) {
    res.status(400).json({
      error: 'Please write at least a couple of sentences explaining how this works in your own words.',
    });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Live analysis is not configured yet. Please check your API key in Settings > Secrets.',
    });
    return;
  }

  const nodeSummary = nodes
    .map(
      (n: { id?: unknown; title?: unknown; commonMisconception?: unknown }) =>
        `- ${clampString(n?.id, 20)}: ${clampString(n?.title, 80)} (common trap: ${clampString(n?.commonMisconception, 180)})`
    )
    .join('\n');

  const prompt = [
    `Topic: ${title} (${domain})`,
    promptAsked ? `Prompt given to student: ${promptAsked}` : '',
    `Student stated confidence: ${statedConfidence}%`,
    nodeSummary ? `Available prerequisite graph nodes:\n${nodeSummary}` : '',
    explanation ? `Student's teach-back explanation:\n"""${explanation}"""` : 'Read the student’s handwritten explanation from the attached image.',
    '',
    'Perform a strict, fair, compassionate Teach-Back X-Ray:',
    '1. Estimate clarityScore (0-100) honestly based on causal completeness and accuracy (NOT effort, NOT vocabulary polish). A response packed with undefined jargon should score modest (30-55). A reversed causal claim should score low (10-35). A crystal-clear causal model should score high (80-95).',
    '2. Split the student’s actual words into 2-5 short quoted segments classified as "solid" (accurate causal reasoning), "buzzword" (named a technical term or rule without explaining HOW it works), or "misconception" (incorrect or reversed cause-and-effect).',
    '3. List specific buzzwordsDetected (terms dropped as hand-waving).',
    '4. Identify flaggedNodeId matching one of the available prerequisite graph node ids that most needs strengthening.',
    '5. Never give a harsh letter grade. Normalize mistakes warmly and give one sharp Socratic question.',
  ]
    .filter(Boolean)
    .join('\n');

  const inputPayload = imageBlock
    ? [
        { type: 'image' as const, mime_type: imageBlock.mime_type, data: imageBlock.data },
        { type: 'text' as const, text: prompt },
      ]
    : prompt;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are a perceptive learning scientist specializing in conceptual change and the Illusion of Competence. You spot when students hide fragile understanding behind textbook buzzwords. Always respond in clean JSON matching the requested schema.',
      input: inputPayload,
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            clarityScore: { type: 'integer', description: 'Honest causal clarity estimate 0-100.' },
            verdictHeadline: { type: 'string', description: 'Short plain-English summary (max 10 words).' },
            overallSummary: { type: 'string', description: '2 concise sentences explaining what they got right and where the model broke.' },
            flaggedNodeId: { type: 'string', description: 'Id of the prerequisite node most responsible for the gap.' },
            misconceptionLabel: { type: 'string', description: 'Short label for the primary misconception or "Sound causal model".' },
            buzzwordsDetected: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  term: { type: 'string' },
                  whyHollow: { type: 'string', description: '1 sentence explaining what mechanism was skipped behind this term.' },
                },
                required: ['term', 'whyHollow'],
              },
            },
            segments: {
              type: 'array',
              minItems: 1,
              maxItems: 5,
              items: {
                type: 'object',
                properties: {
                  quote: { type: 'string', description: 'Short verbatim or near-verbatim phrase from the student explanation.' },
                  status: { type: 'string', enum: ['solid', 'buzzword', 'misconception'] },
                  note: { type: 'string', description: 'Concise reason why this phrase was marked that way.' },
                },
                required: ['quote', 'status', 'note'],
              },
            },
            socraticQuestion: { type: 'string', description: 'One punchy question nudging them toward the real mechanism.' },
            labSuggestion: { type: 'string', description: 'What to test in the interactive lab right now.' },
          },
          required: [
            'clarityScore',
            'verdictHeadline',
            'overallSummary',
            'flaggedNodeId',
            'misconceptionLabel',
            'buzzwordsDetected',
            'segments',
            'socraticQuestion',
            'labSuggestion',
          ],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'The X-Ray analyzer returned an empty response.' });
      return;
    }

    const parsed = JSON.parse(rawText);
    const clarityScore = Math.max(0, Math.min(100, Math.round(Number(parsed.clarityScore) || 0)));
    const calibrationDelta = statedConfidence - clarityScore;
    const calibrationLabel =
      calibrationDelta >= 20
        ? 'Confident blind spot caught'
        : calibrationDelta <= -20
          ? 'Stronger than you felt'
          : 'Well calibrated';

    res.json({
      xray: {
        ...parsed,
        clarityScore,
        statedConfidence,
        calibrationDelta,
        calibrationLabel,
      },
    });
  } catch (err) {
    const mapped = formatApiError(err);
    console.error('[api/xray] Error:', err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// 3. Far-Transfer Verification Check (Before vs After Readiness Delta)
app.post('/api/check-transfer', async (req, res) => {
  const title = clampString(req.body?.title, 200);
  const transferPrompt = clampString(req.body?.transferPrompt, 1200);
  const keyLink = clampString(req.body?.keyLink, 800);
  const baselineExplanation = clampString(req.body?.baselineExplanation, 2000);
  const transferAnswer = clampString(req.body?.transferAnswer, 2500);
  const baselineClarity = Math.max(0, Math.min(100, Math.round(Number(req.body?.baselineClarity) || 0)));

  if (!transferAnswer || transferAnswer.length < 15) {
    res.status(400).json({ error: 'Please write at least a couple of sentences explaining your prediction.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Live transfer verification is not configured yet. Please check your API key in Settings > Secrets.',
    });
    return;
  }

  const prompt = [
    `Topic: ${title}`,
    `Far-transfer scenario: ${transferPrompt}`,
    keyLink ? `Core causal link expected: ${keyLink}` : '',
    baselineExplanation ? `Student's initial cold explanation: """${baselineExplanation}""" (clarity ${baselineClarity}/100)` : '',
    `Student's new transfer answer: """${transferAnswer}"""`,
    '',
    'Evaluate whether the learner genuinely transferred the underlying causal principle to this unfamiliar context (not just repeated memorized words). Compare directly with their initial cold explanation when available.',
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are a careful educational evaluator measuring far-transfer conceptual growth. Reward clear cause-and-effect reasoning applied to a novel setting. Return clean JSON.',
      input: prompt,
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            transferred: { type: 'string', enum: ['strong', 'partial', 'needs-work'] },
            postClarityScore: { type: 'integer', description: 'Updated causal clarity 0-100 on the novel scenario.' },
            headline: { type: 'string', description: 'Short plain verdict (max 9 words).' },
            evidenceSummary: { type: 'string', description: '2 sentences explaining exactly how well the concept transferred.' },
            growthComparison: { type: 'string', description: 'Specific shift from their cold baseline explanation to this transfer answer.' },
            nextStep: { type: 'string', description: 'One concise next action to lock it in or close the remaining link.' },
          },
          required: ['transferred', 'postClarityScore', 'headline', 'evidenceSummary', 'growthComparison', 'nextStep'],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'Transfer evaluation returned an empty response.' });
      return;
    }

    const parsed = JSON.parse(rawText);
    const postClarityScore = Math.max(0, Math.min(100, Math.round(Number(parsed.postClarityScore) || 0)));
    res.json({
      result: {
        ...parsed,
        postClarityScore,
        growthDelta: postClarityScore - baselineClarity,
      },
    });
  } catch (err) {
    const mapped = formatApiError(err);
    console.error('[api/check-transfer] Error:', err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// 4. Frustration-Aware Socratic Coach with 3-Level Hint Ladder
app.post('/api/tutor', async (req, res) => {
  const domain = clampString(req.body?.domain, 120) || 'Conceptual Understanding';
  const mood = clampString(req.body?.mood, 40) || 'curious';
  const hintLevel = Math.max(1, Math.min(3, Math.round(Number(req.body?.hintLevel) || 1)));
  const topic = clampString(req.body?.topic, 240) || 'General concept';
  const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];

  const sanitizedHistory = rawHistory
    .slice(-12)
    .map((entry: { role?: unknown; text?: unknown }) => ({
      role: entry?.role === 'assistant' ? 'assistant' : 'user',
      text: clampString(entry?.text, 1600),
    }))
    .filter((entry: { role: string; text: string }) => entry.text.length > 0);

  if (sanitizedHistory.length === 0) {
    res.status(400).json({ error: 'Please enter a message or question for your coach.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Live coaching is not configured yet. Please check your API key in Settings > Secrets.',
    });
    return;
  }

  const moodGuidance =
    mood === 'frustrated'
      ? 'The learner feels frustrated. Slow down, validate that this concept genuinely trips people up, keep sentences short and warm, and remove pressure.'
      : mood === 'stuck'
        ? 'The learner feels slightly stuck. Stay calm, supportive, and concrete.'
        : 'The learner feels curious and energized. Challenge their causal intuition warmly.';

  const ladderGuidance =
    hintLevel === 1
      ? 'HINT LEVEL 1 (Gentle Nudge): Do NOT explain the concept directly. Ask one crisp focusing question pointing to the missing causal link. Under 75 words.'
      : hintLevel === 2
        ? 'HINT LEVEL 2 (Concrete Analogy): Offer one vivid everyday analogy that exposes the mechanism, then ask how it maps back to the concept. Under 110 words.'
        : 'HINT LEVEL 3 (Step-by-Step Walkthrough): Walk cleanly through the cause-and-effect chain in 3 short numbered steps, then ask one quick check question so the learner puts it into their own words. Under 150 words.';

  const systemInstruction = [
    `You are a sharp, empathetic learning coach helping a student build genuine conceptual understanding in ${domain} (topic: ${topic}).`,
    moodGuidance,
    ladderGuidance,
    'Never mention grades or scores, never dump giant walls of text.',
  ].join(' ');

  const inputBlocks = sanitizedHistory.map((item: { role: string; text: string }) =>
    item.role === 'user'
      ? { type: 'user_input' as const, content: [{ type: 'text' as const, text: item.text }] }
      : { type: 'model_output' as const, content: [{ type: 'text' as const, text: item.text }] }
  );

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      input: inputBlocks,
      store: false,
      generation_config: { thinking_level: 'low' },
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      res.status(502).json({ error: 'No response was generated. Please try again.' });
      return;
    }

    res.json({ reply });
  } catch (err) {
    const mapped = formatApiError(err);
    console.error('[api/tutor] Error:', err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const srcAssets = path.resolve(__dirname, 'src/assets');

    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
    }
    if (fs.existsSync(srcAssets)) {
      app.use('/src/assets', express.static(srcAssets));
    }

    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found' });
        return;
      }
      const indexHtml = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Rootwork server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
