import type { CodeFile } from '../types';

type Result<T> = {
  data: T;
  offline: boolean;
};

const FILES_KEY = 'smartdev.files';
const SCHEMA_KEY = 'smartdev.schema';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  window.localStorage.setItem(key, JSON.stringify(value));
}

export const apiService = {
  async getFiles(): Promise<Result<CodeFile[]>> {
    return { data: readJson<CodeFile[]>(FILES_KEY, []), offline: true };
  },

  async saveFile(file: CodeFile): Promise<Result<CodeFile>> {
    const files = readJson<CodeFile[]>(FILES_KEY, []);
    const next = [...files.filter((entry) => entry.id !== file.id), file];
    writeJson(FILES_KEY, next);
    return { data: file, offline: true };
  },

  async deleteFile(id: string): Promise<Result<boolean>> {
    const files = readJson<CodeFile[]>(FILES_KEY, []).filter((entry) => entry.id !== id);
    writeJson(FILES_KEY, files);
    return { data: true, offline: true };
  },

  async getSchema(): Promise<Result<string>> {
    return { data: readJson<string>(SCHEMA_KEY, ''), offline: true };
  },

  async saveSchema(schema: string): Promise<Result<string>> {
    writeJson(SCHEMA_KEY, schema);
    return { data: schema, offline: true };
  },
};
