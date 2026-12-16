import React from 'react';

export const CODE_LANGUAGES = [
  { id: 'typescript', label: 'TypeScript', ext: 'ts' },
  { id: 'javascript', label: 'JavaScript', ext: 'js' },
  { id: 'python', label: 'Python', ext: 'py' },
  { id: 'json', label: 'JSON', ext: 'json' },
  { id: 'sql', label: 'SQL', ext: 'sql' },
  { id: 'html', label: 'HTML', ext: 'html' },
  { id: 'css', label: 'CSS', ext: 'css' },
  { id: 'bash', label: 'Bash / Shell', ext: 'sh' },
  { id: 'yaml', label: 'YAML', ext: 'yml' },
  { id: 'go', label: 'Go', ext: 'go' },
  { id: 'rust', label: 'Rust', ext: 'rs' },
  { id: 'plain', label: 'Plain Text', ext: 'txt' },
] as const;

export function detectLanguageFromFilename(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase() ?? '';
  const map: Record<string, string> = {
    ts: 'typescript',
    tsx: 'typescript',
    js: 'javascript',
    jsx: 'javascript',
    mjs: 'javascript',
    py: 'python',
    json: 'json',
    sql: 'sql',
    html: 'html',
    htm: 'html',
    css: 'css',
    sh: 'bash',
    bash: 'bash',
    zsh: 'bash',
    yml: 'yaml',
    yaml: 'yaml',
    go: 'go',
    rs: 'rust',
  };
  return map[ext] || 'plain';
}

export function getExtensionForLanguage(lang: string): string {
  return CODE_LANGUAGES.find((l) => l.id === lang)?.ext || 'txt';
}

const KEYWORD_SETS: Record<string, Set<string>> = {
  common: new Set([
    'const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while', 'do',
    'switch', 'case', 'break', 'continue', 'default', 'try', 'catch', 'finally', 'throw',
    'new', 'class', 'extends', 'implements', 'interface', 'type', 'enum', 'import', 'from',
    'export', 'async', 'await', 'yield', 'def', 'elif', 'pass', 'with', 'as', 'lambda',
    'in', 'is', 'not', 'and', 'or', 'fn', 'pub', 'struct', 'impl', 'use', 'mod', 'mut',
    'match', 'package', 'func', 'defer', 'go', 'chan', 'select', 'range', 'struct',
  ]),
  sql: new Set([
    'SELECT', 'FROM', 'WHERE', 'JOIN', 'INNER', 'LEFT', 'RIGHT', 'OUTER', 'ON', 'AS',
    'GROUP', 'BY', 'ORDER', 'HAVING', 'LIMIT', 'OFFSET', 'INSERT', 'INTO', 'VALUES',
    'UPDATE', 'SET', 'DELETE', 'CREATE', 'TABLE', 'ALTER', 'DROP', 'INDEX', 'AND', 'OR',
    'NOT', 'IN', 'IS', 'NULL', 'LIKE', 'ILIKE', 'BETWEEN', 'DISTINCT', 'COUNT', 'SUM',
    'AVG', 'MIN', 'MAX', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'UNION', 'ALL',
  ]),
};

const LITERALS = new Set(['true', 'false', 'null', 'undefined', 'None', 'True', 'False', 'nil']);

/**
 * Lightweight zero-dependency syntax highlighter for a single line of code.
 */
export function highlightCodeLine(line: string, lang: string): React.ReactNode {
  if (!line) return ' ';
  if (lang === 'plain') return line;

  const isSql = lang === 'sql';
  const isPythonOrBashOrYaml = lang === 'python' || lang === 'bash' || lang === 'yaml';

  // Full-line or trailing comment detection
  const commentPrefix = isSql ? '--' : isPythonOrBashOrYaml ? '#' : '//';

  const tokens: React.ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < line.length) {
    // Line comment
    if (line.startsWith(commentPrefix, i)) {
      tokens.push(
        <span key={key++} className="text-slate-400 dark:text-slate-500 italic">
          {line.slice(i)}
        </span>
      );
      break;
    }

    // Strings: ", ', `
    const ch = line[i];
    if (ch === '"' || ch === "'" || ch === '`') {
      let j = i + 1;
      while (j < line.length) {
        if (line[j] === '\\') {
          j += 2;
          continue;
        }
        if (line[j] === ch) {
          j++;
          break;
        }
        j++;
      }
      const strToken = line.slice(i, j);
      const after = line.slice(j).trimStart();
      const isJsonKey = (lang === 'json' || lang === 'typescript' || lang === 'javascript') && ch === '"' && after.startsWith(':');
      tokens.push(
        <span
          key={key++}
          className={
            isJsonKey
              ? 'text-sky-600 dark:text-sky-400'
              : 'text-emerald-600 dark:text-emerald-400'
          }
        >
          {strToken}
        </span>
      );
      i = j;
      continue;
    }

    // Numbers
    if (/[0-9]/.test(ch) && (i === 0 || !/[a-zA-Z0-9_]/.test(line[i - 1]))) {
      let j = i;
      while (j < line.length && /[0-9._xXa-fA-F]/.test(line[j])) j++;
      tokens.push(
        <span key={key++} className="text-amber-600 dark:text-amber-400">
          {line.slice(i, j)}
        </span>
      );
      i = j;
      continue;
    }

    // Identifiers / keywords
    if (/[a-zA-Z_$]/.test(ch)) {
      let j = i;
      while (j < line.length && /[a-zA-Z0-9_$]/.test(line[j])) j++;
      const word = line.slice(i, j);
      const isKeyword = isSql
        ? KEYWORD_SETS.sql.has(word.toUpperCase())
        : KEYWORD_SETS.common.has(word);

      if (isKeyword) {
        tokens.push(
          <span key={key++} className="text-purple-600 dark:text-purple-400 font-semibold">
            {word}
          </span>
        );
      } else if (LITERALS.has(word)) {
        tokens.push(
          <span key={key++} className="text-rose-600 dark:text-rose-400 font-medium">
            {word}
          </span>
        );
      } else if (/^[A-Z][a-zA-Z0-9_]*$/.test(word)) {
        tokens.push(
          <span key={key++} className="text-indigo-600 dark:text-indigo-300">
            {word}
          </span>
        );
      } else {
        tokens.push(<span key={key++}>{word}</span>);
      }
      i = j;
      continue;
    }

    // Punctuation / whitespace
    let j = i + 1;
    while (
      j < line.length &&
      !line.startsWith(commentPrefix, j) &&
      !/["'`0-9a-zA-Z_$]/.test(line[j])
    ) {
      j++;
    }
    tokens.push(<span key={key++}>{line.slice(i, j)}</span>);
    i = j;
  }

  return tokens;
}
