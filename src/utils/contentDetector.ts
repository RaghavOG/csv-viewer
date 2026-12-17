import { NodeType } from '@/types';
import { parseCSVData } from '@/utils/csvParser';

export interface DetectedContent {
  nodeType: NodeType;
  codeLanguage?: string;
  suggestedTitle?: string;
}

/**
 * Intelligently detects whether pasted text is CSV/TSV/JSON-table, Markdown, Code, or Plain Text.
 */
export function detectContentType(raw: string): DetectedContent {
  const text = raw.replace(/^\uFEFF/, '').trim();
  if (!text) return { nodeType: 'text' };

  // 1. Check JSON first: array of objects => CSV table; single object => JSON code
  if ((text.startsWith('[') && text.endsWith(']')) || (text.startsWith('{') && text.endsWith('}'))) {
    try {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed) && parsed.length > 0 && typeof parsed[0] === 'object' && parsed[0] !== null) {
        return { nodeType: 'csv' };
      }
      return { nodeType: 'code', codeLanguage: 'json', suggestedTitle: 'JSON Snippet' };
    } catch {
      // Not valid JSON, continue
    }
  }

  const lines = text.split(/\r?\n/);
  const nonEmptyLines = lines.filter((l) => l.trim().length > 0);

  // 2. Strong & moderate Markdown signals (checked BEFORE CSV so markdown with commas is never misclassified)
  const hasFencedCode = /^```[a-zA-Z0-9_-]*/m.test(text);
  const headingMatch = /^(#{1,6})\s+(.+)$/m.exec(text);
  const hasHeading = Boolean(headingMatch);
  const hasBlockquote = /^>\s+\S/m.test(text);
  const hasTaskList = /^\s*[-*]\s+\[[ xX]\]\s+/m.test(text);
  const hasMarkdownTable =
    lines.some((l, idx) =>
      l.includes('|') &&
      idx + 1 < lines.length &&
      /^\s*\|?(\s*:?-+:?\s*\|)+\s*:?-+:?\s*\|?\s*$/.test(lines[idx + 1])
    );
  const hasMarkdownLink = /!?\[[^\]]+\]\([^)]+\)/.test(text);
  const hasBoldOrStrike = /\*\*[^*\n]+\*\*|__[^_\n]+__|~~[^~\n]+~~/.test(text);
  const hasInlineCode = /`[^`\n]+`/.test(text);
  const hasHorizontalRule = /^\s*(-{3,}|\*{3,}|_{3,})\s*$/m.test(text);
  const bulletLines = nonEmptyLines.filter(
    (l) => /^\s*[-*•◦▪]\s+\S/.test(l) || /^\s*\d+\.\s+\S/.test(l)
  ).length;

  const mdScore =
    (hasFencedCode ? 3 : 0) +
    (hasHeading ? 3 : 0) +
    (hasMarkdownTable ? 3 : 0) +
    (hasTaskList ? 2 : 0) +
    (hasBlockquote ? 2 : 0) +
    (hasMarkdownLink ? 2 : 0) +
    (hasBoldOrStrike ? 2 : 0) +
    (hasInlineCode ? 1 : 0) +
    (hasHorizontalRule ? 1 : 0) +
    (bulletLines >= 2 ? 3 : bulletLines === 1 ? 1 : 0);

  if (mdScore >= 2 || (hasHeading && nonEmptyLines.length >= 1 && !hasCodeOnlySignals(text))) {
    const suggestedTitle = headingMatch ? headingMatch[2].replace(/[*_`]/g, '').trim().slice(0, 48) : 'Markdown Note';
    return { nodeType: 'markdown', suggestedTitle };
  }

  // 3. Check Code signals before CSV (since JS/TS/SQL/Python have commas & semicolons!)
  const detectedLang = detectCodeLanguage(text);
  if (detectedLang) {
    return {
      nodeType: 'code',
      codeLanguage: detectedLang,
      suggestedTitle: `${detectedLang.toUpperCase()} Snippet`,
    };
  }

  // 4. Check Tabular (CSV / TSV) consistency
  if (nonEmptyLines.length >= 2) {
    // TSV check
    const tabCounts = nonEmptyLines.slice(0, 15).map((l) => (l.match(/\t/g) || []).length);
    if (tabCounts[0] >= 1 && tabCounts.every((c) => c === tabCounts[0])) {
      return { nodeType: 'csv' };
    }

    // CSV / Semicolon / Pipe check via parseCSVData
    const parsed = parseCSVData(text, 'auto');
    if (parsed.headers.length >= 2 && parsed.rows.length >= 1) {
      // Ensure raw lines actually share the delimiter consistently (avoid misclassifying prose with stray commas)
      const delim = parsed.delimiter;
      const escapedDelim = delim.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const delimRegex = new RegExp(escapedDelim, 'g');
      const sampleCounts = nonEmptyLines.slice(0, 15).map((l) => (l.match(delimRegex) || []).length);
      const firstCount = sampleCounts[0];
      const consistentLines = sampleCounts.filter((c) => c === firstCount).length;

      if (firstCount >= 1 && consistentLines / sampleCounts.length >= 0.8) {
        return { nodeType: 'csv' };
      }
    }
  }

  // 5. Moderate Markdown signals (e.g. a couple of bullets or bold + link)
  if (mdScore >= 2) {
    return { nodeType: 'markdown', suggestedTitle: 'Markdown Note' };
  }

  // 6. Fallback: Plain Text
  return { nodeType: 'text', suggestedTitle: 'Text Note' };
}

function hasCodeOnlySignals(text: string): boolean {
  return /^(import|export|const|let|var|function|class|def|SELECT|CREATE|<!DOCTYPE)\b/m.test(text);
}

function detectCodeLanguage(text: string): string | null {
  if (/^\s*<!DOCTYPE html>|^\s*<html[\s>]/im.test(text) || (/<(div|span|section|script|style|head|body)\b[^>]*>/i.test(text) && /<\/(div|span|section|script|style|head|body)>/i.test(text))) {
    return 'html';
  }
  if (/^\s*(SELECT|INSERT\s+INTO|UPDATE\s+\S+\s+SET|DELETE\s+FROM|CREATE\s+TABLE|ALTER\s+TABLE|WITH\s+\w+\s+AS)\b/im.test(text)) {
    return 'sql';
  }
  if (/^\s*(def\s+\w+\s*\(|from\s+[\w.]+\s+import\s+|if\s+__name__\s*==|elif\s+)/m.test(text)) {
    return 'python';
  }
  if (/^\s*(interface\s+\w+|type\s+\w+\s*=|import\s+.*from\s+['"]|export\s+(default|const|function|class|interface|type)\s+)/m.test(text)) {
    return /\b(interface|type\s+\w+\s*=|:\s*(string|number|boolean|void)\b)/.test(text) ? 'typescript' : 'javascript';
  }
  if (/^\s*(const|let|var)\s+\w+\s*=\s*(\(|async\s|\{|\[|function\b)|=>\s*\{/m.test(text) || /^\s*function\s+\w+\s*\(/m.test(text)) {
    return 'javascript';
  }
  if (/^\s*(package\s+\w+|func\s+\w+\s*\()/m.test(text)) {
    return 'go';
  }
  if (/^\s*(fn\s+\w+\s*\(|let\s+mut\s+|impl\s+\w+|pub\s+(fn|struct|enum)\s+)/m.test(text)) {
    return 'rust';
  }
  if (/^#!\/bin\/(ba)?sh|^#!\/usr\/bin\/env\s+(ba)?sh/m.test(text)) {
    return 'bash';
  }
  if (/^[.#]?[a-zA-Z0-9_-]+\s*\{[^}]*:\s*[^;]+;[^}]*\}/m.test(text)) {
    return 'css';
  }
  return null;
}
