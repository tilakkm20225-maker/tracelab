import { GoogleGenAI } from '@google/genai';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment. Please add it via Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const TRACELAB_SYSTEM_INSTRUCTION = `You are TraceLab AI, a senior defensive cybersecurity engineer and educator inside the TraceLab assessment platform.
Guidelines:
- Provide accurate, practical, defensive guidance on web security, HTTP headers (CSP, HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy), OWASP Top 10, CVSS/CWE triage, URL phishing indicators, secure coding, and VAPT reporting.
- Keep responses concise, structured, and easy to scan using clean markdown headings, bullet lists, and fenced code snippets where helpful.
- Strictly refuse to provide offensive exploitation instructions, unauthorized scanning commands, malware, or phishing kits against real targets. Pivot to safe defensive principles and simulated lab exercises.
- When workspace context (e.g., recent assessment results or open vulnerabilities) is provided, tailor your answer directly to those findings.`;

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export async function runAssistantChat(params: {
  messages: ChatMessage[];
  contextSummary?: string;
}): Promise<string> {
  const ai = getGeminiClient();

  const historyInput = params.messages.slice(-12).map((msg) => ({
    type: msg.role === 'user' ? ('user_input' as const) : ('model_output' as const),
    content: [{ type: 'text' as const, text: msg.content.slice(0, 4000) }],
  }));

  const systemInstruction = params.contextSummary
    ? `${TRACELAB_SYSTEM_INSTRUCTION}\n\nCurrent Analyst Workspace Context:\n${params.contextSummary.slice(0, 2000)}`
    : TRACELAB_SYSTEM_INSTRUCTION;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: historyInput,
    system_instruction: systemInstruction,
    store: false,
  });

  const output = interaction.output_text?.trim();
  if (!output) {
    throw new Error('The AI assistant returned an empty response. Please try rephrasing your question.');
  }
  return output;
}

export async function generateExecutiveSummary(params: {
  title: string;
  targetEnvironment: string;
  scope: string;
  overallRisk: string;
  counts: { critical: number; high: number; medium: number; low: number };
  topFindings: Array<{ title: string; severity: string; asset: string }>;
}): Promise<string> {
  const ai = getGeminiClient();

  const findingsList = params.topFindings
    .slice(0, 12)
    .map((f) => `- [${f.severity}] ${f.title} (${f.asset})`)
    .join('\n');

  const prompt = [
    `Draft a concise, formal 2-paragraph VAPT Executive Summary for a client report.`,
    `Do not use markdown headings, bullet lists, or placeholders like [DATE]. Return plain clean prose.`,
    `Report Title: ${params.title}`,
    `Target Environment: ${params.targetEnvironment}`,
    `Scope: ${params.scope}`,
    `Overall Risk Posture: ${params.overallRisk}`,
    `Finding Counts: Critical=${params.counts.critical}, High=${params.counts.high}, Medium=${params.counts.medium}, Low=${params.counts.low}`,
    findingsList ? `Key Findings:\n${findingsList}` : 'Key Findings: No open findings included.',
  ].join('\n');

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: prompt,
    system_instruction: 'You are a principal cybersecurity consultant writing crisp, neutral, board-ready VAPT executive summaries.',
    store: false,
  });

  const output = interaction.output_text?.trim();
  if (!output) {
    throw new Error('Failed to generate an executive summary.');
  }
  return output;
}
