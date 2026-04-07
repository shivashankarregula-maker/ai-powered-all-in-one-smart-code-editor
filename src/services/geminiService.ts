import type {
  AnalysisResult,
  DiagnosticIssue,
  ExecutionResult,
  Language,
} from '../types';
import { executeCode } from './judge0Service';

type HistoryItem = {
  role: 'user' | 'model';
  parts: Array<{ text: string }>;
};

type AIRequestOptions = {
  apiKey: string;
  model: string;
};

type GeminiPart = {
  text?: string;
};

type GeminiCandidate = {
  content?: {
    parts?: GeminiPart[];
  };
  finishReason?: string;
};

type GeminiResponse = {
  candidates?: GeminiCandidate[];
  promptFeedback?: {
    blockReason?: string;
  };
};

type RawIssue = {
  severity?: string;
  line?: number;
  column?: number;
  title?: string;
  message?: string;
  snippet?: string;
};

const DEFAULT_MODEL = 'gemini-2.5-flash';

const analysisSchema = {
  type: 'OBJECT',
  properties: {
    isValid: { type: 'BOOLEAN' },
    message: { type: 'STRING' },
    fixedCode: { type: 'STRING' },
    issues: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          severity: { type: 'STRING' },
          line: { type: 'INTEGER' },
          column: { type: 'INTEGER' },
          title: { type: 'STRING' },
          message: { type: 'STRING' },
          snippet: { type: 'STRING' },
        },
        required: ['severity', 'line', 'column', 'title', 'message', 'snippet'],
      },
    },
  },
  required: ['isValid', 'message', 'fixedCode', 'issues'],
};

const executionSchema = {
  type: 'OBJECT',
  properties: {
    summary: { type: 'STRING' },
    output: { type: 'STRING' },
    hasError: { type: 'BOOLEAN' },
    fixedCode: { type: 'STRING' },
    issues: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          severity: { type: 'STRING' },
          line: { type: 'INTEGER' },
          column: { type: 'INTEGER' },
          title: { type: 'STRING' },
          message: { type: 'STRING' },
          snippet: { type: 'STRING' },
        },
        required: ['severity', 'line', 'column', 'title', 'message', 'snippet'],
      },
    },
  },
  required: ['summary', 'output', 'hasError', 'fixedCode', 'issues'],
};

function parseIssuesFromText(text: string): DiagnosticIssue[] {
  if (!text.trim()) {
    return [];
  }

  const lines = text.split('\n');
  const issues: DiagnosticIssue[] = [];

  lines.forEach((line, index) => {
    const match = line.match(/(?::|line\s+)(\d+)(?::(\d+))?/i);
    const lineNumber = match ? Number(match[1]) : null;
    const columnNumber = match?.[2] ? Number(match[2]) : null;
    const severity: DiagnosticIssue['severity'] = /error|exception|traceback|failed/i.test(line)
      ? 'error'
      : /warning/i.test(line)
        ? 'warning'
        : 'info';

    if (severity === 'info' && !match) {
      return;
    }

    issues.push({
      id: `runtime-${index}`,
      severity,
      line: lineNumber,
      column: columnNumber,
      title: severity === 'error' ? 'Compiler or runtime issue' : 'Execution detail',
      message: line.trim(),
      snippet: '',
    });
  });

  return issues;
}

function detectUnclosedStringIssues(code: string): DiagnosticIssue[] {
  const issues: DiagnosticIssue[] = [];
  const lines = code.split('\n');

  lines.forEach((line, index) => {
    let singleCount = 0;
    let doubleCount = 0;
    let escaped = false;

    for (const char of line) {
      if (escaped) {
        escaped = false;
        continue;
      }

      if (char === '\\') {
        escaped = true;
        continue;
      }

      if (char === "'") {
        singleCount += 1;
      }

      if (char === '"') {
        doubleCount += 1;
      }
    }

    if (singleCount % 2 !== 0 || doubleCount % 2 !== 0) {
      issues.push({
        id: `local-string-${index + 1}`,
        severity: 'error',
        line: index + 1,
        column: null,
        title: 'Syntax Error: Unclosed String Literal',
        message: 'A string quote is opened but not closed on this line.',
        snippet: line,
      });
    }
  });

  return issues;
}

function buildLocalStringFix(code: string): string {
  const lines = code.split('\n');

  const fixedLines = lines.map((line) => {
    let singleCount = 0;
    let doubleCount = 0;
    let escaped = false;

    for (const char of line) {
      if (escaped) {
        escaped = false;
        continue;
      }

      if (char === '\\') {
        escaped = true;
        continue;
      }

      if (char === "'") singleCount += 1;
      if (char === '"') doubleCount += 1;
    }

    if (doubleCount % 2 !== 0) {
      const match = line.match(/([)\]}:;,]\s*)$/);
      if (match && typeof match.index === 'number') {
        return `${line.slice(0, match.index)}"${match[1]}`;
      }
      return `${line}"`;
    }

    if (singleCount % 2 !== 0) {
      const match = line.match(/([)\]}:;,]\s*)$/);
      if (match && typeof match.index === 'number') {
        return `${line.slice(0, match.index)}'${match[1]}`;
      }
      return `${line}'`;
    }

    return line;
  });

  return fixedLines.join('\n');
}

function buildFallbackExecutionResult(runtime: Awaited<ReturnType<typeof executeCode>>): ExecutionResult {
  const runtimeText = [runtime.compileOutput, runtime.stderr, runtime.message].filter(Boolean).join('\n');
  const parsedIssues = [
    ...parseIssuesFromText(runtimeText),
  ];

  return {
    summary: runtime.ok ? runtime.status : `${runtime.status} (AI explanation unavailable)`,
    output: [runtime.stdout, runtimeText].filter(Boolean).join('\n\n'),
    hasError: !runtime.ok,
    fixedCode: '',
    issues: parsedIssues,
  };
}

function getEndpoint(model: string): string {
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model || DEFAULT_MODEL
  )}:generateContent`;
}

function normalizeIssue(issue: RawIssue, index: number): DiagnosticIssue {
  const severity =
    issue.severity === 'error' || issue.severity === 'warning' || issue.severity === 'info'
      ? issue.severity
      : 'info';

  return {
    id: `issue-${index}-${issue.line ?? 0}-${issue.column ?? 0}`,
    severity,
    line: typeof issue.line === 'number' && issue.line > 0 ? issue.line : null,
    column: typeof issue.column === 'number' && issue.column > 0 ? issue.column : null,
    title: issue.title?.trim() || 'Issue',
    message: issue.message?.trim() || 'No details were returned.',
    snippet: issue.snippet?.trim() || '',
  };
}

function ensureApiKey(apiKey: string): void {
  if (!apiKey.trim()) {
    throw new Error('Add your Gemini API key in Settings to use AI execution.');
  }
}

async function callGemini<T>(
  options: AIRequestOptions,
  systemInstruction: string,
  userPrompt: string,
  responseSchema?: Record<string, unknown>
): Promise<T> {
  ensureApiKey(options.apiKey);

  const response = await fetch(getEndpoint(options.model || DEFAULT_MODEL), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': options.apiKey.trim(),
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemInstruction }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: userPrompt }],
        },
      ],
      generationConfig: responseSchema
        ? {
            temperature: 0.2,
            responseMimeType: 'application/json',
            responseSchema,
          }
        : {
            temperature: 0.4,
          },
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Gemini request failed (${response.status}): ${body || response.statusText}`);
  }

  const payload = (await response.json()) as GeminiResponse;
  const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('') || '';

  if (!text.trim()) {
    const blockReason = payload.promptFeedback?.blockReason;
    throw new Error(blockReason ? `Gemini blocked the request: ${blockReason}` : 'Gemini returned an empty response.');
  }

  if (!responseSchema) {
    return text as T;
  }

  return JSON.parse(text) as T;
}

export async function runCodeWithAI(
  code: string,
  language: Language,
  dbSchema: string,
  options: AIRequestOptions,
  stdin = ''
): Promise<ExecutionResult> {
  const runtime = await executeCode(language, code, stdin);
  const runtimeText = [runtime.compileOutput, runtime.stderr, runtime.message].filter(Boolean).join('\n');

  if (!runtimeText.trim() || !options.apiKey.trim()) {
    return buildFallbackExecutionResult(runtime);
  }

  try {
    const result = await callGemini<{
      summary: string;
      output: string;
      hasError: boolean;
      fixedCode: string;
      issues: RawIssue[];
    }>(
      options,
      [
        'You are a strict coding runtime and debugging assistant.',
        'You are given actual compiler/runtime output from a real execution service.',
        'Return precise line numbers whenever possible.',
        'Do not invent extra errors that are not supported by the runtime output or the code.',
      ].join(' '),
      [
        `Language: ${language}`,
        '',
        'Database schema context:',
        dbSchema || 'No schema provided.',
        '',
        'User code:',
        '```',
        code,
        '```',
        '',
        'Actual execution status:',
        runtime.status,
        '',
        'Actual stdout:',
        runtime.stdout || '(empty)',
        '',
        'Provided stdin:',
        stdin || '(empty)',
        '',
        'Actual compiler/runtime diagnostics:',
        runtimeText || '(none)',
        '',
        'Convert the real execution result into a concise summary, terminal output, and structured issues.',
      ].join('\n'),
      executionSchema
    );

    const issues = Array.isArray(result.issues) ? result.issues.map(normalizeIssue) : parseIssuesFromText(runtimeText);

    return {
      summary: result.summary?.trim() || runtime.status,
      output: result.output?.trim() || [runtime.stdout, runtimeText].filter(Boolean).join('\n\n'),
      hasError: Boolean(result.hasError) || !runtime.ok || issues.some((issue) => issue.severity === 'error'),
      fixedCode: result.fixedCode?.trim() || '',
      issues,
    };
  } catch {
    return buildFallbackExecutionResult(runtime);
  }
}

export async function analyzeCodeWithAI(
  code: string,
  language: Language,
  options: AIRequestOptions
): Promise<AnalysisResult> {
  if (!code.trim()) {
    return {
      isValid: false,
      message: 'File is empty.',
      fixedCode: '',
      issues: [],
    };
  }

  try {
    const result = await callGemini<{
      isValid: boolean;
      message: string;
      fixedCode: string;
      issues: RawIssue[];
    }>(
      options,
      [
        'You are an expert static analyzer and debugger.',
        'Review the code carefully and return a concise summary plus an issues array.',
        'Each issue must include severity, line, column, title, message, and snippet.',
        'Only include a fixedCode value when a meaningful correction is possible.',
      ].join(' '),
      [
        `Language: ${language}`,
        '',
        'Code to inspect:',
        '```',
        code,
        '```',
        '',
        'Find syntax errors, runtime risks, incorrect logic, and code quality problems.',
      ].join('\n'),
      analysisSchema
    );

    const issues = Array.isArray(result.issues) ? result.issues.map(normalizeIssue) : [];

    return {
      isValid: Boolean(result.isValid) && !issues.some((issue) => issue.severity === 'error'),
      message: result.message?.trim() || 'Analysis complete.',
      fixedCode: result.fixedCode?.trim() || '',
      issues,
    };
  } catch {
    const localIssues = detectUnclosedStringIssues(code);
    return {
      isValid: localIssues.length === 0,
      message: localIssues.length
        ? 'Local syntax checks found an error. Gemini is temporarily unavailable.'
        : 'Gemini is temporarily unavailable. Local checks found no obvious syntax issue.',
      fixedCode: localIssues.length ? buildLocalStringFix(code) : '',
      issues: localIssues,
    };
  }
}

export async function chatWithCodeAssistant(
  history: HistoryItem[],
  prompt: string,
  code: string,
  dbSchema: string,
  options: AIRequestOptions
): Promise<string> {
  const transcript = history
    .map((item) => `${item.role.toUpperCase()}: ${item.parts.map((part) => part.text || '').join(' ')}`)
    .join('\n');

  return callGemini<string>(
    options,
    [
      'You are a collaborative coding assistant inside SmartDev.',
      'Give direct, actionable debugging help.',
      'When useful, mention the likely line numbers and concrete fixes.',
    ].join(' '),
    [
      'Conversation so far:',
      transcript || 'No earlier messages.',
      '',
      'Database schema:',
      dbSchema || 'No schema provided.',
      '',
      'Active file:',
      '```',
      code || 'No active file selected.',
      '```',
      '',
      `User request: ${prompt}`,
    ].join('\n')
  );
}
