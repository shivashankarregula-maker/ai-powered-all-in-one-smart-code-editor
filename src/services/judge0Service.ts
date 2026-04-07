import { Language } from '../types';

export const EXECUTION_ENDPOINT_KEY = 'smartdev.exec.endpoint';
export const EXECUTION_TOKEN_KEY = 'smartdev.exec.authToken';

type Judge0Language = {
  id: number;
  name: string;
};

type Judge0SubmissionResponse = {
  stdout?: string | null;
  stderr?: string | null;
  compile_output?: string | null;
  message?: string | null;
  time?: string | null;
  memory?: number | null;
  status?: {
    id: number;
    description: string;
  };
};

export type RuntimeExecutionResult = {
  ok: boolean;
  status: string;
  stdout: string;
  stderr: string;
  compileOutput: string;
  message: string;
  time: string;
  memory: number | null;
};

function normalizeEndpoint(endpoint: string): string {
  return (endpoint || 'https://ce.judge0.com').trim().replace(/\/+$/, '');
}

export function getExecutionSettings(): { endpoint: string; authToken: string } {
  return {
    endpoint: normalizeEndpoint(window.localStorage.getItem(EXECUTION_ENDPOINT_KEY) || 'https://ce.judge0.com'),
    authToken: (window.localStorage.getItem(EXECUTION_TOKEN_KEY) || '').trim(),
  };
}

function getHeaders(authToken: string): HeadersInit {
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };

  if (authToken) {
    headers['X-Auth-Token'] = authToken;
  }

  return headers;
}

function matchesLanguage(language: Language, name: string): boolean {
  const lower = name.toLowerCase();

  switch (language) {
    case Language.JAVASCRIPT:
      return lower.includes('javascript') || lower.includes('node.js');
    case Language.TYPESCRIPT:
      return lower.includes('typescript');
    case Language.PYTHON:
      return lower.includes('python');
    case Language.JAVA:
      return lower.includes('java');
    case Language.C:
      return lower.startsWith('c (');
    case Language.CPP:
      return lower.includes('c++');
    case Language.CSHARP:
      return lower.includes('c#');
    case Language.GO:
      return lower.includes('go ');
    case Language.RUST:
      return lower.includes('rust');
    case Language.SQL:
      return lower.includes('sqlite');
    case Language.PHP:
      return lower.includes('php');
    case Language.RUBY:
      return lower.includes('ruby');
    case Language.KOTLIN:
      return lower.includes('kotlin');
    case Language.SWIFT:
      return lower.includes('swift');
    default:
      return false;
  }
}

async function resolveLanguageId(language: Language, endpoint: string, authToken: string): Promise<number> {
  const response = await fetch(`${endpoint}/languages`, {
    headers: getHeaders(authToken),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Could not load compiler languages (${response.status}): ${body || response.statusText}`);
  }

  const languages = (await response.json()) as Judge0Language[];
  const match = languages.find((entry) => matchesLanguage(language, entry.name));

  if (!match) {
    throw new Error(`No runtime is available for ${language} on the configured Judge0 endpoint.`);
  }

  return match.id;
}

export async function executeCode(
  language: Language,
  sourceCode: string,
  stdin = ''
): Promise<RuntimeExecutionResult> {
  const { endpoint, authToken } = getExecutionSettings();
  const languageId = await resolveLanguageId(language, endpoint, authToken);

  const response = await fetch(
    `${endpoint}/submissions/?base64_encoded=false&wait=true&fields=stdout,stderr,compile_output,message,status,time,memory`,
    {
      method: 'POST',
      headers: getHeaders(authToken),
      body: JSON.stringify({
        language_id: languageId,
        source_code: sourceCode,
        stdin,
      }),
    }
  );

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Execution request failed (${response.status}): ${body || response.statusText}`);
  }

  const result = (await response.json()) as Judge0SubmissionResponse;
  const status = result.status?.description || 'Unknown';
  const compileOutput = result.compile_output || '';
  const stderr = result.stderr || '';
  const stdout = result.stdout || '';
  const message = result.message || '';
  const ok = status.toLowerCase() === 'accepted' && !compileOutput && !stderr;

  return {
    ok,
    status,
    stdout,
    stderr,
    compileOutput,
    message,
    time: result.time || '',
    memory: typeof result.memory === 'number' ? result.memory : null,
  };
}
