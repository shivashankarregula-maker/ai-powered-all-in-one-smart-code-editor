import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle,
  ChevronRight,
  Code,
  FileCode,
  Layout,
  MessageSquare,
  Moon,
  Play,
  Plus,
  Search,
  Settings,
  Sun,
  Terminal,
  Trash2,
  Wifi,
  WifiOff,
  X,
  XCircle,
} from 'lucide-react';
import { ChatMessage, CodeFile, DiagnosticIssue, Language, PracticeProblem } from './types';
import { analyzeCodeWithAI, chatWithCodeAssistant, runCodeWithAI } from './services/geminiService';
import { apiService } from './services/apiService';
import { EXECUTION_ENDPOINT_KEY, EXECUTION_TOKEN_KEY } from './services/judge0Service';

const AI_KEY = 'smartdev.ai.apiKey';
const AI_MODEL = 'smartdev.ai.model';
const AI_AUTO = 'smartdev.ai.autoDebug';
const AI_FIX = 'smartdev.ai.autoFix';
const DEFAULT_MODEL = 'gemini-2.5-flash';
const DEFAULT_EXECUTION_ENDPOINT = 'https://ce.judge0.com';
const ENV_GEMINI_KEY = import.meta.env.VITE_GEMINI_API_KEY || '';
const ENV_GEMINI_MODEL = import.meta.env.VITE_GEMINI_MODEL || DEFAULT_MODEL;
const ENV_EXECUTION_ENDPOINT = import.meta.env.VITE_EXECUTION_ENDPOINT || DEFAULT_EXECUTION_ENDPOINT;
const ENV_EXECUTION_TOKEN = import.meta.env.VITE_EXECUTION_AUTH_TOKEN || '';
const DEFAULT_DB_SCHEMA = `CREATE TABLE users (id INT PRIMARY KEY, username VARCHAR(50), role VARCHAR(20));`;
const DEFAULT_CODE: Record<Language, string> = {
  [Language.JAVASCRIPT]: `function main() {\n  console.log("Hello, SmartDev!");\n}\n\nmain();`,
  [Language.TYPESCRIPT]: `function main(): void {\n  console.log("Hello, SmartDev from TypeScript!");\n}\n\nmain();`,
  [Language.PYTHON]: `def main():\n    print("Hello, SmartDev!")\n\nif __name__ == "__main__":\n    main()`,
  [Language.JAVA]: `public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, SmartDev!");\n    }\n}`,
  [Language.C]: `#include <stdio.h>\n\nint main(void) {\n    printf("Hello, SmartDev!\\n");\n    return 0;\n}`,
  [Language.CPP]: `#include <iostream>\n\nint main() {\n    std::cout << "Hello, SmartDev!" << std::endl;\n    return 0;\n}`,
  [Language.CSHARP]: `using System;\n\nclass Program {\n    static void Main() {\n        Console.WriteLine("Hello, SmartDev!");\n    }\n}`,
  [Language.GO]: `package main\n\nimport "fmt"\n\nfunc main() {\n    fmt.Println("Hello, SmartDev!")\n}`,
  [Language.RUST]: `fn main() {\n    println!("Hello, SmartDev!");\n}`,
  [Language.SQL]: `SELECT * FROM users;`,
  [Language.PHP]: `<?php\necho "Hello, SmartDev!\\n";`,
  [Language.RUBY]: `puts "Hello, SmartDev!"`,
  [Language.KOTLIN]: `fun main() {\n    println("Hello, SmartDev!")\n}`,
  [Language.SWIFT]: `print("Hello, SmartDev!")`,
};
const PRACTICE_PROBLEMS: PracticeProblem[] = [
  {
    id: 'logic1',
    title: 'Prime Checker',
    difficulty: 'Medium',
    language: Language.PYTHON,
    description: 'Check whether a number is prime.',
    starterCode: `def is_prime(n):\n    if n <= 1:\n        return False\n    # add logic here\n    return True\n\nprint(is_prime(7))`,
  },
  {
    id: 'logic2',
    title: 'Fibonacci Series',
    difficulty: 'Medium',
    language: Language.JAVASCRIPT,
    description: 'Generate the first n Fibonacci numbers.',
    starterCode: `function generateFibonacci(n) {\n  if (n <= 0) return [];\n  if (n === 1) return [0];\n  const sequence = [0, 1];\n  return sequence;\n}\n\nconsole.log(generateFibonacci(6));`,
  },
];

function issueClasses(severity: DiagnosticIssue['severity']) {
  if (severity === 'error') return 'border-red-500/40 bg-red-500/10 text-red-300';
  if (severity === 'warning') return 'border-yellow-500/40 bg-yellow-500/10 text-yellow-300';
  return 'border-blue-500/40 bg-blue-500/10 text-blue-300';
}

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [files, setFiles] = useState<CodeFile[]>([]);
  const [activeFileId, setActiveFileId] = useState<string | null>(null);
  const [output, setOutput] = useState('// Terminal Ready...');
  const [isRunning, setIsRunning] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'unsaved' | 'offline'>('saved');
  const [isOffline, setIsOffline] = useState(false);
  const [analysisMessage, setAnalysisMessage] = useState<string | null>(null);
  const [hasError, setHasError] = useState(false);
  const [issues, setIssues] = useState<DiagnosticIssue[]>([]);
  const [activeActivity, setActiveActivity] = useState<'files' | 'database'>('files');
  const [dbSchema, setDbSchema] = useState(DEFAULT_DB_SCHEMA);
  const [stdinValue, setStdinValue] = useState('');
  const [sidebarWidth, setSidebarWidth] = useState(260);
  const [searchQuery, setSearchQuery] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [outputHeight, setOutputHeight] = useState(220);
  const [showNewFileModal, setShowNewFileModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [newFileName, setNewFileName] = useState('');
  const [newFileLang, setNewFileLang] = useState<Language>(Language.JAVASCRIPT);
  const [aiApiKey, setAiApiKey] = useState('');
  const [aiModel, setAiModel] = useState(DEFAULT_MODEL);
  const [autoDebugEnabled, setAutoDebugEnabled] = useState(false);
  const [autoFixEnabled, setAutoFixEnabled] = useState(false);
  const [executionEndpoint, setExecutionEndpoint] = useState(DEFAULT_EXECUTION_ENDPOINT);
  const [executionAuthToken, setExecutionAuthToken] = useState('');
  const [activeIssueId, setActiveIssueId] = useState<string | null>(null);
  const [suggestedFixCode, setSuggestedFixCode] = useState('');
  const editorRef = useRef<HTMLTextAreaElement | null>(null);
  const lineGutterRef = useRef<HTMLDivElement | null>(null);
  const debounceFileSaveRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const debounceSchemaSaveRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoAnalyzeRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeFile = files.find((file) => file.id === activeFileId) || null;
  const lines = activeFile ? activeFile.content.split('\n') : [''];
  const aiConfigured = aiApiKey.trim().length > 0;

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('dark', 'light');
    root.classList.add(theme);
  }, [theme]);

  useEffect(() => {
    setAiApiKey(window.localStorage.getItem(AI_KEY) || ENV_GEMINI_KEY);
    setAiModel(window.localStorage.getItem(AI_MODEL) || ENV_GEMINI_MODEL);
    setAutoDebugEnabled(window.localStorage.getItem(AI_AUTO) === 'true');
    setAutoFixEnabled(window.localStorage.getItem(AI_FIX) === 'true');
    setExecutionEndpoint(window.localStorage.getItem(EXECUTION_ENDPOINT_KEY) || ENV_EXECUTION_ENDPOINT);
    setExecutionAuthToken(window.localStorage.getItem(EXECUTION_TOKEN_KEY) || ENV_EXECUTION_TOKEN);
    (async () => {
      const [filesRes, schemaRes] = await Promise.all([apiService.getFiles(), apiService.getSchema()]);
      const offline = filesRes.offline || schemaRes.offline;
      setIsOffline(offline);
      setSaveStatus(offline ? 'offline' : 'saved');
      if (filesRes.data?.length) {
        setFiles(filesRes.data);
        setActiveFileId(filesRes.data[0].id);
      } else {
        createFile('welcome.js', Language.JAVASCRIPT);
      }
      if (schemaRes.data) setDbSchema(schemaRes.data);
    })();
  }, []);

  useEffect(() => {
    window.localStorage.setItem(AI_KEY, aiApiKey);
    window.localStorage.setItem(AI_MODEL, aiModel);
    window.localStorage.setItem(AI_AUTO, String(autoDebugEnabled));
    window.localStorage.setItem(AI_FIX, String(autoFixEnabled));
    window.localStorage.setItem(EXECUTION_ENDPOINT_KEY, executionEndpoint);
    window.localStorage.setItem(EXECUTION_TOKEN_KEY, executionAuthToken);
  }, [aiApiKey, aiModel, autoDebugEnabled, autoFixEnabled, executionEndpoint, executionAuthToken]);

  useEffect(() => {
    if (!autoDebugEnabled || !activeFile || !aiConfigured || !activeFile.content.trim()) return;
    if (autoAnalyzeRef.current) clearTimeout(autoAnalyzeRef.current);
    autoAnalyzeRef.current = setTimeout(async () => {
      setIsAnalyzing(true);
      setAnalysisMessage('Auto debugging...');
      try {
        const result = await analyzeCodeWithAI(activeFile.content, activeFile.language, { apiKey: aiApiKey, model: aiModel });
        setIssues(result.issues);
        setHasError(!result.isValid || result.issues.some((issue) => issue.severity === 'error'));
        setAnalysisMessage(result.message);
        setSuggestedFixCode(result.fixedCode || '');
        if (autoFixEnabled && result.fixedCode && result.fixedCode !== activeFile.content) {
          applySuggestedFix(result.fixedCode);
        }
      } catch (error: any) {
        setAnalysisMessage(error.message || 'Auto debugging failed.');
      } finally {
        setIsAnalyzing(false);
      }
    }, 1500);
    return () => {
      if (autoAnalyzeRef.current) clearTimeout(autoAnalyzeRef.current);
    };
  }, [activeFile?.id, activeFile?.content, activeFile?.language, aiApiKey, aiConfigured, aiModel, autoDebugEnabled]);

  const createFile = (name: string, language: Language, content?: string) => {
    const newFile: CodeFile = { id: Date.now().toString(), name, language, content: content || DEFAULT_CODE[language], createdAt: Date.now() };
    setFiles((prev) => [...prev, newFile]);
    setActiveFileId(newFile.id);
    setOutput('// New file created.');
    setIssues([]);
    setSuggestedFixCode('');
    setAnalysisMessage(null);
    setSaveStatus('saving');
    apiService.saveFile(newFile).then((res) => {
      setIsOffline(res.offline);
      setSaveStatus(res.offline ? 'offline' : 'saved');
    });
  };

  const updateFileContent = (content: string) => {
    if (!activeFileId) return;
    setFiles((prev) => prev.map((file) => (file.id === activeFileId ? { ...file, content } : file)));
    setSaveStatus('unsaved');
    if (debounceFileSaveRef.current) clearTimeout(debounceFileSaveRef.current);
    debounceFileSaveRef.current = setTimeout(async () => {
      const currentFile = files.find((file) => file.id === activeFileId);
      if (!currentFile) return;
      const res = await apiService.saveFile({ ...currentFile, content });
      setIsOffline(res.offline);
      setSaveStatus(res.offline ? 'offline' : 'saved');
    }, 1000);
  };

  const applySuggestedFix = (code: string) => {
    if (!code.trim()) return;
    updateFileContent(code);
    setSuggestedFixCode('');
    setAnalysisMessage('Applied automatic fix suggestion.');
    setHasError(false);
  };

  const updateDbSchema = (value: string) => {
    setDbSchema(value);
    if (debounceSchemaSaveRef.current) clearTimeout(debounceSchemaSaveRef.current);
    debounceSchemaSaveRef.current = setTimeout(async () => {
      const res = await apiService.saveSchema(value);
      setIsOffline(res.offline);
    }, 1000);
  };

  const jumpToIssue = (issue: DiagnosticIssue) => {
    if (!activeFile || !editorRef.current || !issue.line) return;
    let start = 0;
    for (let i = 0; i < issue.line - 1; i += 1) start += lines[i].length + 1;
    const end = start + (lines[issue.line - 1] || '').length;
    editorRef.current.focus();
    editorRef.current.setSelectionRange(start, end);
    editorRef.current.scrollTop = Math.max(0, (issue.line - 3) * 24);
    setActiveIssueId(issue.id);
  };

  const requireAI = (message: string) => {
    setShowSettingsModal(true);
    setAnalysisMessage(message);
    setHasError(true);
  };

  const handleRun = async () => {
    if (!activeFile) return;
    if (!activeFile.content.trim()) return setOutput('// Error: File is empty.');
    setIsRunning(true);
    setHasError(false);
    setOutput('Running script...');
    try {
      const result = await runCodeWithAI(activeFile.content, activeFile.language, dbSchema, { apiKey: aiApiKey, model: aiModel }, stdinValue);
      setIssues(result.issues);
      setHasError(result.hasError);
      setAnalysisMessage(result.summary);
      setSuggestedFixCode(result.fixedCode || '');
      setOutput([result.summary, result.output, result.issues.map((issue) => `- ${issue.title} at line ${issue.line ?? '?'}: ${issue.message}`).join('\n')].filter(Boolean).join('\n\n'));
    } catch (error: any) {
      setOutput(`// System Error: ${error.message || 'Unknown error'}`);
      setHasError(true);
    } finally {
      setIsRunning(false);
    }
  };

  const handleAnalyze = async () => {
    if (!activeFile || !activeFile.content.trim()) return;
    if (!aiConfigured) return requireAI('Add your Gemini API key in Settings to enable auto debugging.');
    setIsAnalyzing(true);
    setAnalysisMessage('Analyzing...');
    try {
      const result = await analyzeCodeWithAI(activeFile.content, activeFile.language, { apiKey: aiApiKey, model: aiModel });
      setIssues(result.issues);
      setHasError(!result.isValid || result.issues.some((issue) => issue.severity === 'error'));
      setAnalysisMessage(result.message);
      setSuggestedFixCode(result.fixedCode || '');
      if (result.fixedCode && result.fixedCode !== activeFile.content && (autoFixEnabled || window.confirm('AI found a fix. Apply it?'))) {
        applySuggestedFix(result.fixedCode);
      }
    } catch (error: any) {
      setAnalysisMessage(error.message || 'Analysis failed.');
      setHasError(true);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleChatSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!chatInput.trim()) return;
    if (!aiConfigured) return requireAI('Add your Gemini API key in Settings before using AI chat.');
    const userMsg: ChatMessage = { id: Date.now().toString(), role: 'user', text: chatInput, timestamp: Date.now() };
    setChatMessages((prev) => [...prev, userMsg]);
    setChatInput('');
    setIsChatLoading(true);
    try {
      const history = chatMessages.map((message) => ({ role: message.role, parts: [{ text: message.text }] }));
      const text = await chatWithCodeAssistant(history, userMsg.text, activeFile?.content || '', dbSchema, { apiKey: aiApiKey, model: aiModel });
      setChatMessages((prev) => [...prev, { id: `${Date.now()}-ai`, role: 'model', text, timestamp: Date.now() }]);
    } catch (error: any) {
      setChatMessages((prev) => [...prev, { id: `${Date.now()}-ai`, role: 'model', text: `Error: ${error.message || 'AI request failed.'}`, timestamp: Date.now() }]);
    } finally {
      setIsChatLoading(false);
    }
  };

  const startResizingSidebar = (event: React.MouseEvent) => {
    event.preventDefault();
    const onMouseMove = (moveEvent: MouseEvent) => setSidebarWidth(Math.max(180, Math.min(moveEvent.clientX, 450)));
    const onMouseUp = () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  const startResizingOutput = (event: React.MouseEvent) => {
    event.preventDefault();
    const onMouseMove = (moveEvent: MouseEvent) => setOutputHeight(Math.max(120, Math.min(window.innerHeight - moveEvent.clientY, window.innerHeight - 260)));
    const onMouseUp = () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-ide-bg text-ide-text select-none font-sans">
      <div style={{ width: sidebarWidth }} className="flex-shrink-0 border-r border-ide-border bg-ide-sidebar flex flex-col">
        <div className="h-12 flex items-center justify-between px-4 border-b border-ide-border">
          <div className="flex items-center gap-2 font-bold"><Code size={20} className="text-ide-accent" /><span>SmartDev</span></div>
          <div className="flex items-center gap-1">
            <button onClick={() => setShowSettingsModal(true)} className={`p-1.5 rounded hover:bg-ide-hover ${aiConfigured ? 'text-green-400' : 'text-yellow-400'}`} title="AI settings"><Settings size={17} /></button>
            <button onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))} className="p-1.5 rounded hover:bg-ide-hover text-ide-textMuted hover:text-ide-text">{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</button>
          </div>
        </div>
        <div className="flex border-b border-ide-border">
          <button onClick={() => setActiveActivity('files')} className={`flex-1 py-2 text-xs font-medium ${activeActivity === 'files' ? 'text-ide-accent bg-ide-bg border-b-2 border-ide-accent' : 'text-ide-textMuted hover:text-ide-text hover:bg-ide-hover'}`}>Files</button>
          <button onClick={() => setActiveActivity('database')} className={`flex-1 py-2 text-xs font-medium ${activeActivity === 'database' ? 'text-ide-accent bg-ide-bg border-b-2 border-ide-accent' : 'text-ide-textMuted hover:text-ide-text hover:bg-ide-hover'}`}>Database</button>
        </div>
        <div className="flex-1 overflow-y-auto mt-2">
          {activeActivity === 'files' ? (
            <>
              <div className="px-2 pt-3 pb-1">
                <div className="relative group">
                  <Search className="absolute left-2.5 top-2 text-ide-textMuted group-focus-within:text-ide-accent" size={13} />
                  <input value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search files..." className="w-full bg-ide-input border border-ide-border rounded-md pl-8 pr-7 py-1.5 text-xs text-ide-text focus:border-ide-accent outline-none placeholder:text-ide-textMuted" />
                  {searchQuery && <button onClick={() => setSearchQuery('')} className="absolute right-2 top-2 text-ide-textMuted hover:text-ide-text"><XCircle size={12} fill="currentColor" className="opacity-50" /></button>}
                </div>
              </div>
              {!aiConfigured && <button onClick={() => setShowSettingsModal(true)} className="mx-2 mb-3 flex w-[calc(100%-1rem)] items-center gap-2 rounded-md border border-yellow-500/30 bg-yellow-500/10 px-3 py-2 text-left text-xs text-yellow-200"><AlertTriangle size={14} />Compiler works without AI. Add Gemini for auto-debug and smarter errors.</button>}
              <div className="px-4 py-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-ide-textMuted"><span>Project Files</span><button onClick={() => setShowNewFileModal(true)} className="hover:text-ide-text p-1"><Plus size={14} /></button></div>
              <div className="px-2 pb-2">
                {files.filter((file) => file.name.toLowerCase().includes(searchQuery.toLowerCase())).map((file) => (
                  <div key={file.id} onClick={() => setActiveFileId(file.id)} className={`flex items-center gap-2 px-3 py-1.5 text-sm cursor-pointer rounded-sm mb-0.5 ${activeFileId === file.id ? 'bg-ide-activity text-ide-textLight' : 'text-ide-textMuted hover:text-ide-text hover:bg-ide-hover'}`}>
                    <span className="text-blue-400"><FileCode size={14} /></span><span className="truncate flex-1">{file.name}</span>
                    {activeFileId === file.id && <button onClick={(event) => { event.stopPropagation(); setFiles((prev) => prev.filter((entry) => entry.id !== file.id)); apiService.deleteFile(file.id); }} className="hover:text-red-400"><X size={12} /></button>}
                  </div>
                ))}
              </div>
              <div className="mt-4 px-4 text-xs font-semibold uppercase tracking-wider text-ide-textMuted mb-2">Logic Building Questions</div>
              {PRACTICE_PROBLEMS.filter((problem) => problem.title.toLowerCase().includes(searchQuery.toLowerCase())).map((problem) => (
                <div key={problem.id} onClick={() => createFile(`Logic-${problem.title.replace(/\s/g, '')}`, problem.language, problem.starterCode)} className="px-4 py-2 cursor-pointer text-sm hover:bg-ide-hover text-ide-textMuted border-l-2 border-transparent hover:border-ide-accent">
                  <div className="flex justify-between items-center mb-1"><span className="font-medium text-ide-text">{problem.title}</span><span className="text-[10px] px-1.5 rounded-full bg-yellow-500/10 text-yellow-500">{problem.difficulty}</span></div>
                  <div className="text-xs opacity-70 truncate">{problem.description}</div>
                </div>
              ))}
            </>
          ) : (
            <div className="p-4 h-full flex flex-col"><textarea className="flex-1 bg-ide-input border border-ide-border p-2 text-xs code-font resize-none focus:border-ide-accent outline-none text-ide-text" value={dbSchema} onChange={(event) => updateDbSchema(event.target.value)} /></div>
          )}
        </div>
      </div>
      <div onMouseDown={startResizingSidebar} className="w-1 cursor-col-resize hover:bg-ide-accent transition-colors z-10" />
      <div className="flex-1 flex flex-col min-w-0 bg-ide-editor relative">
        <div className="h-9 flex bg-ide-sidebar border-b border-ide-border overflow-x-auto no-scrollbar">{files.map((file) => <div key={file.id} onClick={() => setActiveFileId(file.id)} className={`group flex items-center gap-2 px-3 min-w-[120px] max-w-[200px] border-r border-ide-border cursor-pointer text-xs ${activeFileId === file.id ? 'bg-ide-editor text-ide-textLight border-t-2 border-t-ide-accent' : 'bg-ide-sidebar text-ide-textMuted hover:bg-ide-hover'}`}><span className={`text-[10px] ${activeFileId === file.id ? 'text-ide-accent' : ''}`}>{file.language.toLowerCase()}</span><span className="truncate flex-1">{file.name}</span></div>)}</div>
        {activeFile ? <div className="h-11 border-b border-ide-border flex items-center justify-between px-4 bg-ide-editor gap-4"><div className="flex items-center gap-2 text-sm text-ide-textMuted min-w-0"><span>src</span><ChevronRight size={14} /><span className="text-ide-text truncate">{activeFile.name}</span>{analysisMessage && <span className={`flex items-center gap-1 text-xs ml-2 px-2 py-0.5 rounded ${hasError ? 'text-red-300 bg-red-500/10' : 'text-green-300 bg-green-500/10'}`}>{hasError ? <AlertTriangle size={11} /> : <CheckCircle size={11} />}{analysisMessage}</span>}</div><div className="flex items-center gap-2"><button onClick={() => setAutoDebugEnabled((prev) => !prev)} className={`px-2.5 py-1 rounded text-[11px] border ${autoDebugEnabled ? 'border-ide-accent text-ide-accent bg-ide-hover' : 'border-ide-border text-ide-textMuted hover:text-ide-text'}`}>Auto Debug {autoDebugEnabled ? 'On' : 'Off'}</button><button onClick={() => setAutoFixEnabled((prev) => !prev)} className={`px-2.5 py-1 rounded text-[11px] border ${autoFixEnabled ? 'border-emerald-500 text-emerald-300 bg-emerald-500/10' : 'border-ide-border text-ide-textMuted hover:text-ide-text'}`}>Auto Fix {autoFixEnabled ? 'On' : 'Off'}</button>{suggestedFixCode && suggestedFixCode !== activeFile.content && <button onClick={() => applySuggestedFix(suggestedFixCode)} className="px-2.5 py-1 rounded text-[11px] border border-emerald-500 text-emerald-300 bg-emerald-500/10">Apply Fix</button>}<button onClick={handleAnalyze} disabled={isAnalyzing} className="p-1.5 hover:bg-ide-hover rounded text-ide-textMuted hover:text-ide-text"><CheckCircle size={16} className={isAnalyzing ? 'animate-pulse' : ''} /></button><button onClick={() => setIsChatOpen((prev) => !prev)} className={`p-1.5 rounded ${isChatOpen ? 'text-ide-accent bg-ide-hover' : 'text-ide-textMuted hover:text-ide-text hover:bg-ide-hover'}`}><MessageSquare size={16} /></button><button onClick={handleRun} disabled={isRunning} className={`flex items-center gap-2 px-3 py-1 text-white rounded text-xs font-medium ${isRunning ? 'bg-green-800 cursor-wait' : 'bg-green-700 hover:bg-green-600'}`}><Play size={12} fill="currentColor" />{isRunning ? 'Running...' : 'Run'}</button></div></div> : <div className="h-10 border-b border-ide-border bg-ide-editor" />}
        <div className="flex-1 relative flex min-h-0">
          {activeFile ? <div className="flex flex-1 min-h-0"><div ref={lineGutterRef} className="w-14 shrink-0 overflow-hidden border-r border-ide-border bg-ide-sidebar text-right code-font text-xs text-ide-textMuted py-4 px-2">{lines.map((_, index) => { const lineNumber = index + 1; const issue = issues.find((entry) => entry.line === lineNumber); return <button key={lineNumber} onClick={() => issue && jumpToIssue(issue)} className={`block w-full h-6 rounded-sm ${issue?.severity === 'error' ? 'text-red-300' : issue?.severity === 'warning' ? 'text-yellow-300' : issue ? 'text-blue-300' : 'text-ide-textMuted'} ${issue && activeIssueId === issue.id ? 'bg-red-500/10 font-semibold' : ''}`}>{lineNumber}</button>; })}</div><textarea ref={editorRef} className="flex-1 h-full p-4 resize-none outline-none bg-ide-editor text-ide-text code-font text-sm leading-6" value={activeFile.content} onChange={(event) => updateFileContent(event.target.value)} onScroll={(event) => { if (lineGutterRef.current) lineGutterRef.current.scrollTop = event.currentTarget.scrollTop; }} spellCheck={false} /></div> : <div className="flex-1 flex flex-col items-center justify-center text-ide-textMuted opacity-50"><Layout size={64} className="mb-4" strokeWidth={1} /><p>Select a file to edit</p></div>}
          {isChatOpen && <div className="w-80 border-l border-ide-border bg-ide-sidebar flex flex-col shadow-xl absolute right-0 top-0 bottom-0 z-30"><div className="p-3 border-b border-ide-border font-medium text-xs uppercase tracking-wider flex justify-between items-center text-ide-textMuted"><span>AI Assistant</span><button onClick={() => setIsChatOpen(false)}><X size={14} /></button></div><div className="flex-1 overflow-y-auto p-4 space-y-4">{chatMessages.length === 0 && <div className="text-center text-xs text-ide-textMuted mt-10">Ask me to debug, explain, or refactor your code.</div>}{chatMessages.map((message) => <div key={message.id} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[85%] p-3 rounded-lg text-xs leading-relaxed ${message.role === 'user' ? 'bg-ide-accent text-white' : 'bg-ide-activity text-ide-text border border-ide-border'}`}>{message.text}</div></div>)}{isChatLoading && <div className="text-xs text-ide-textMuted animate-pulse">AI is thinking...</div>}</div><form onSubmit={handleChatSubmit} className="p-3 border-t border-ide-border bg-ide-editor"><div className="relative"><input value={chatInput} onChange={(event) => setChatInput(event.target.value)} placeholder="Ask about code..." className="w-full bg-ide-input border border-ide-border rounded pl-3 pr-8 py-2 text-xs focus:border-ide-accent outline-none text-ide-text" /><button type="submit" className="absolute right-2 top-2 text-ide-textMuted hover:text-ide-accent"><ChevronRight size={14} /></button></div></form></div>}
        </div>
        <div className="border-t border-ide-border bg-ide-sidebar px-4 py-3">
          <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-ide-textMuted">
            <span>Program Input</span>
            <span>stdin</span>
          </div>
          <textarea value={stdinValue} onChange={(event) => setStdinValue(event.target.value)} placeholder="Input passed to the running program..." className="h-24 w-full resize-none rounded-md border border-ide-border bg-ide-input p-3 text-xs text-ide-text outline-none focus:border-ide-accent code-font" />
        </div>
        {issues.length > 0 && <div className="border-t border-ide-border bg-ide-sidebar max-h-44 overflow-y-auto"><div className="px-4 py-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ide-textMuted border-b border-ide-border"><AlertTriangle size={13} /><span>Diagnostics</span></div><div className="p-3 space-y-2">{issues.map((issue) => <button key={issue.id} onClick={() => jumpToIssue(issue)} className={`w-full text-left rounded-md border px-3 py-2 ${issueClasses(issue.severity)} ${activeIssueId === issue.id ? 'ring-1 ring-ide-accent' : ''}`}><div className="flex items-center justify-between gap-3 text-xs font-semibold"><span>{issue.title}</span><span>{issue.line ? `Line ${issue.line}${issue.column ? `:${issue.column}` : ''}` : 'Line unknown'}</span></div><div className="mt-1 text-xs leading-relaxed text-ide-text">{issue.message}</div>{issue.snippet && <pre className="mt-2 whitespace-pre-wrap text-[11px] text-ide-textMuted">{issue.snippet}</pre>}</button>)}</div></div>}
        <div onMouseDown={startResizingOutput} className="h-1 cursor-row-resize hover:bg-ide-accent transition-colors bg-ide-border z-10" />
        <div style={{ height: outputHeight }} className="flex-shrink-0 bg-ide-panel flex flex-col border-t border-ide-border"><div className="flex items-center justify-between px-4 py-2 bg-ide-sidebar border-b border-ide-border"><div className="flex items-center gap-2 text-xs font-bold text-ide-textMuted uppercase tracking-wider"><Terminal size={14} /><span>Console Output</span></div><div className="flex gap-2"><button onClick={() => setOutput('')} title="Clear Console" className="text-ide-textMuted hover:text-ide-text"><Trash2 size={14} /></button><button onClick={() => setOutputHeight(0)} title="Close Panel" className="text-ide-textMuted hover:text-ide-text"><X size={14} /></button></div></div><div className="flex-1 p-4 overflow-y-auto code-font text-sm"><pre className={`whitespace-pre-wrap ${hasError ? 'text-red-400' : 'text-ide-text'}`}>{output}</pre>{isRunning && <span className="animate-pulse text-ide-accent">_</span>}</div></div>
        <div className="h-6 bg-ide-activity border-t border-ide-border flex items-center justify-between px-3 text-[10px] text-ide-textMuted"><div className="flex items-center gap-4"><div className="flex items-center gap-1.5">{isOffline ? <WifiOff size={10} className="text-yellow-500" /> : <Wifi size={10} className="text-green-500" />}<span>{isOffline ? 'Offline Mode' : 'Connected'}</span></div><div className="flex items-center gap-1.5">{saveStatus === 'saving' && <span className="text-blue-400 animate-pulse">Saving...</span>}{saveStatus === 'saved' && <span className="text-green-500">All changes saved</span>}{saveStatus === 'offline' && <span className="text-yellow-500">Saved locally</span>}{saveStatus === 'unsaved' && <span>Unsaved changes</span>}</div></div><div className="flex items-center gap-4"><span>{aiConfigured ? `AI: ${aiModel}` : 'AI: optional'}</span><span>Runtime: {executionEndpoint.replace(/^https?:\/\//, '')}</span><span>{activeFile ? activeFile.language : 'Plain Text'}</span></div></div>
        {showNewFileModal && <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center backdrop-blur-sm"><div className="bg-ide-sidebar border border-ide-border rounded-lg shadow-2xl p-6 w-80"><h2 className="text-lg font-medium mb-4 text-ide-text">New File</h2><input autoFocus value={newFileName} onChange={(event) => setNewFileName(event.target.value)} placeholder="filename" className="w-full bg-ide-input border border-ide-border rounded p-2 text-ide-text text-sm mb-3 focus:border-ide-accent outline-none" /><select value={newFileLang} onChange={(event) => setNewFileLang(event.target.value as Language)} className="w-full bg-ide-input border border-ide-border rounded p-2 text-ide-text text-sm mb-6 outline-none">{Object.values(Language).map((lang) => <option key={lang} value={lang}>{lang}</option>)}</select><div className="flex justify-end gap-2"><button onClick={() => setShowNewFileModal(false)} className="px-3 py-1.5 text-xs text-ide-textMuted hover:text-ide-text">Cancel</button><button onClick={() => { if (newFileName.trim()) { createFile(newFileName.trim(), newFileLang); setShowNewFileModal(false); setNewFileName(''); } }} className="px-3 py-1.5 text-xs bg-ide-accent text-white rounded">Create</button></div></div></div>}
        {showSettingsModal && <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center backdrop-blur-sm"><div className="bg-ide-sidebar border border-ide-border rounded-lg shadow-2xl p-6 w-[460px] max-w-[94vw]"><div className="flex items-center justify-between mb-4"><h2 className="text-lg font-medium text-ide-text">Compiler + AI Settings</h2><button onClick={() => setShowSettingsModal(false)} className="text-ide-textMuted hover:text-ide-text"><X size={16} /></button></div><div className="space-y-4"><div><label className="block text-xs font-semibold uppercase tracking-wider text-ide-textMuted mb-2">Judge0 Endpoint</label><input type="text" value={executionEndpoint} onChange={(event) => setExecutionEndpoint(event.target.value)} className="w-full bg-ide-input border border-ide-border rounded p-2 text-ide-text text-sm focus:border-ide-accent outline-none" /><p className="mt-2 text-[11px] text-ide-textMuted">Default compiler runtime is Judge0 CE. Change this only if you use your own instance.</p></div><div><label className="block text-xs font-semibold uppercase tracking-wider text-ide-textMuted mb-2">Judge0 Auth Token</label><input type="password" value={executionAuthToken} onChange={(event) => setExecutionAuthToken(event.target.value)} placeholder="Optional" className="w-full bg-ide-input border border-ide-border rounded p-2 text-ide-text text-sm focus:border-ide-accent outline-none" /></div><div><label className="block text-xs font-semibold uppercase tracking-wider text-ide-textMuted mb-2">Gemini API Key</label><input type="password" value={aiApiKey} onChange={(event) => setAiApiKey(event.target.value)} placeholder="Optional but recommended for auto-debugging" className="w-full bg-ide-input border border-ide-border rounded p-2 text-ide-text text-sm focus:border-ide-accent outline-none" /><p className="mt-2 text-[11px] text-ide-textMuted">Compiler works without Gemini. Add Gemini to get smarter error explanations, fixes, and auto-debugging.</p></div><div><label className="block text-xs font-semibold uppercase tracking-wider text-ide-textMuted mb-2">Gemini Model</label><input type="text" value={aiModel} onChange={(event) => setAiModel(event.target.value)} className="w-full bg-ide-input border border-ide-border rounded p-2 text-ide-text text-sm focus:border-ide-accent outline-none" /></div><label className="flex items-center gap-3 rounded-md border border-ide-border bg-ide-input px-3 py-2 text-sm text-ide-text"><input type="checkbox" checked={autoDebugEnabled} onChange={(event) => setAutoDebugEnabled(event.target.checked)} /><span>Automatically analyze code after typing pauses</span></label><label className="flex items-center gap-3 rounded-md border border-ide-border bg-ide-input px-3 py-2 text-sm text-ide-text"><input type="checkbox" checked={autoFixEnabled} onChange={(event) => setAutoFixEnabled(event.target.checked)} /><span>Automatically apply returned fixes when possible</span></label></div><div className="mt-6 flex justify-between gap-2"><button onClick={() => { setAiApiKey(''); setAiModel(DEFAULT_MODEL); setAutoDebugEnabled(false); setAutoFixEnabled(false); setExecutionEndpoint(DEFAULT_EXECUTION_ENDPOINT); setExecutionAuthToken(''); }} className="px-3 py-1.5 text-xs text-red-300 hover:text-red-200">Reset settings</button><button onClick={() => setShowSettingsModal(false)} className="px-3 py-1.5 text-xs bg-ide-accent text-white rounded">Close</button></div></div></div>}
      </div>
    </div>
  );
}
