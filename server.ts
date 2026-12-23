import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import {
  SIMULATED_HEADER_TARGETS,
  analyzeHttpHeaders,
  analyzeUrlStatic,
} from './server/analyzers.ts';
import { generateExecutiveSummary, runAssistantChat } from './server/gemini.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));

// Baseline defensive headers for API responses
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Health endpoint
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'tracelab-api' });
});

// Simulated HTTP Header lab targets (safe offline exercises)
app.get('/api/targets/headers', (_req, res) => {
  res.json({ targets: SIMULATED_HEADER_TARGETS });
});

const HeaderAnalyzeSchema = z.object({
  mode: z.enum(['simulated', 'manual']),
  targetId: z.string().max(80).optional(),
  targetLabel: z.string().max(200).optional(),
  rawHeaders: z.string().max(16000).optional(),
});

app.post('/api/analyze/headers', (req, res) => {
  const parsed = HeaderAnalyzeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid header analysis request.', details: parsed.error.flatten() });
    return;
  }

  const { mode, targetId, targetLabel, rawHeaders } = parsed.data;

  if (mode === 'simulated') {
    const simulated = SIMULATED_HEADER_TARGETS.find((t) => t.id === targetId);
    if (!simulated) {
      res.status(404).json({ error: 'Simulated target not found.' });
      return;
    }
    const result = analyzeHttpHeaders({
      target: simulated.hostname,
      sourceMode: 'simulated',
      rawHeaders: simulated.rawHeaders,
    });
    res.json({ result });
    return;
  }

  const cleanedRaw = (rawHeaders ?? '').trim();
  if (!cleanedRaw || cleanedRaw.length < 5) {
    res.status(400).json({ error: 'Please paste at least one HTTP response header (e.g., Content-Security-Policy: ...).' });
    return;
  }

  const label = (targetLabel ?? '').trim() || 'manual-headers.local';
  const result = analyzeHttpHeaders({
    target: label,
    sourceMode: 'manual',
    rawHeaders: cleanedRaw,
  });

  if (result.headerCount === 0) {
    res.status(400).json({ error: 'No valid headers were recognized. Use "Header-Name: value" format or a JSON object.' });
    return;
  }

  res.json({ result });
});

const UrlAnalyzeSchema = z.object({
  url: z.string().min(3, 'Enter a URL to inspect.').max(2000, 'URL exceeds maximum length.'),
});

app.post('/api/analyze/url', (req, res) => {
  const parsed = UrlAnalyzeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid URL input.' });
    return;
  }

  try {
    const result = analyzeUrlStatic(parsed.data.url);
    res.json({ result });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to parse URL.';
    res.status(400).json({ error: message });
  }
});

const AssistantSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().min(1).max(4000),
      }),
    )
    .min(1)
    .max(20),
  contextSummary: z.string().max(2500).optional(),
});

app.post('/api/assistant/chat', async (req, res) => {
  const parsed = AssistantSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid chat message payload.' });
    return;
  }

  const lastMessage = parsed.data.messages[parsed.data.messages.length - 1];
  if (lastMessage.role !== 'user') {
    res.status(400).json({ error: 'The latest message must come from the user.' });
    return;
  }

  try {
    const reply = await runAssistantChat(parsed.data);
    res.json({ reply });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'AI assistant request failed.';
    const status = msg.includes('not configured') ? 503 : msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') ? 429 : 502;
    res.status(status).json({ error: msg });
  }
});

const SummarySchema = z.object({
  title: z.string().min(3).max(160),
  targetEnvironment: z.string().min(2).max(160),
  scope: z.string().min(5).max(1000),
  overallRisk: z.enum(['Critical', 'High', 'Medium', 'Low', 'Minimal']),
  counts: z.object({
    critical: z.number().int().min(0).max(1000),
    high: z.number().int().min(0).max(1000),
    medium: z.number().int().min(0).max(1000),
    low: z.number().int().min(0).max(1000),
  }),
  topFindings: z
    .array(
      z.object({
        title: z.string().max(160),
        severity: z.enum(['Critical', 'High', 'Medium', 'Low']),
        asset: z.string().max(200),
      }),
    )
    .max(20),
});

app.post('/api/reports/executive-summary', async (req, res) => {
  const parsed = SummarySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid report summary payload.' });
    return;
  }

  try {
    const executiveSummary = await generateExecutiveSummary(parsed.data);
    res.json({ executiveSummary });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to generate executive summary.';
    const status = msg.includes('not configured') ? 503 : 502;
    res.status(status).json({ error: msg });
  }
});

// Unknown API routes return JSON 404
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TraceLab server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TraceLab server:', err);
  process.exit(1);
});
