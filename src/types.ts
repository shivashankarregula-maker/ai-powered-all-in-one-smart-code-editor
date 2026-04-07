export enum Language {
  JAVASCRIPT = 'JavaScript',
  TYPESCRIPT = 'TypeScript',
  PYTHON = 'Python',
  JAVA = 'Java',
  C = 'C',
  CPP = 'C++',
  CSHARP = 'C#',
  GO = 'Go',
  RUST = 'Rust',
  SQL = 'SQL',
  PHP = 'PHP',
  RUBY = 'Ruby',
  KOTLIN = 'Kotlin',
  SWIFT = 'Swift',
}

export interface CodeFile {
  id: string;
  name: string;
  language: Language;
  content: string;
  createdAt: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: number;
}

export interface PracticeProblem {
  id: string;
  title: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  language: Language;
  description: string;
  starterCode: string;
}

export interface DiagnosticIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  line: number | null;
  column: number | null;
  title: string;
  message: string;
  snippet?: string;
}

export interface AnalysisResult {
  isValid: boolean;
  message: string;
  fixedCode?: string;
  issues: DiagnosticIssue[];
}

export interface ExecutionResult {
  summary: string;
  output: string;
  hasError: boolean;
  issues: DiagnosticIssue[];
  fixedCode?: string;
}
