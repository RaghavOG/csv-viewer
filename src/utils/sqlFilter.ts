import { TableRow } from '@/types';

export interface CompiledFilter {
  mode: 'text' | 'sql';
  isValid: boolean;
  error?: string;
  predicate: (row: TableRow) => boolean;
}

type TokenType =
  | 'IDENT'
  | 'STRING'
  | 'NUMBER'
  | 'OP'
  | 'LPAREN'
  | 'RPAREN'
  | 'COMMA'
  | 'KEYWORD';

interface Token {
  type: TokenType;
  value: string;
}

const SQL_KEYWORDS = new Set([
  'WHERE',
  'AND',
  'OR',
  'NOT',
  'LIKE',
  'ILIKE',
  'IN',
  'IS',
  'NULL',
  'TRUE',
  'FALSE',
  'CONTAINS',
]);

const SQL_SIGNAL_REGEX =
  /^\s*where\b|(?:!=|<>|>=|<=|=|>|<)|\b(?:like|ilike|not\s+like|is\s+null|is\s+not\s+null|in\s*\(|contains)\b/i;

export function isSqlFilterQuery(query: string): boolean {
  return SQL_SIGNAL_REGEX.test(query);
}

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'LPAREN', value: '(' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'RPAREN', value: ')' });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'COMMA', value: ',' });
      i++;
      continue;
    }

    // Two-char operators
    const two = input.slice(i, i + 2);
    if (two === '>=' || two === '<=' || two === '!=' || two === '<>') {
      tokens.push({ type: 'OP', value: two });
      i += 2;
      continue;
    }

    // Single-char operators
    if (ch === '=' || ch === '>' || ch === '<') {
      tokens.push({ type: 'OP', value: ch });
      i++;
      continue;
    }

    // Quoted string ('...' or "...")
    if (ch === "'" || ch === '"') {
      const quote = ch;
      i++;
      let str = '';
      while (i < input.length) {
        if (input[i] === quote && input[i + 1] === quote) {
          str += quote;
          i += 2;
        } else if (input[i] === '\\' && i + 1 < input.length) {
          str += input[i + 1];
          i += 2;
        } else if (input[i] === quote) {
          i++;
          break;
        } else {
          str += input[i];
          i++;
        }
      }
      tokens.push({ type: 'STRING', value: str });
      continue;
    }

    // Backtick or bracket quoted column identifier (`Col Name` or [Col Name])
    if (ch === '`' || ch === '[') {
      const endChar = ch === '`' ? '`' : ']';
      i++;
      let ident = '';
      while (i < input.length && input[i] !== endChar) {
        ident += input[i];
        i++;
      }
      if (input[i] === endChar) i++;
      tokens.push({ type: 'IDENT', value: ident });
      continue;
    }

    // Number (including negative numbers)
    if (/[0-9]/.test(ch) || (ch === '-' && /[0-9]/.test(input[i + 1] ?? ''))) {
      let num = ch;
      i++;
      while (i < input.length && /[0-9.]/.test(input[i])) {
        num += input[i];
        i++;
      }
      tokens.push({ type: 'NUMBER', value: num });
      continue;
    }

    // Bare word / identifier / keyword
    let word = '';
    while (i < input.length && !/[\s(),=<>!'`"[\]]/.test(input[i])) {
      word += input[i];
      i++;
    }
    if (word) {
      const upper = word.toUpperCase();
      if (SQL_KEYWORDS.has(upper)) {
        tokens.push({ type: 'KEYWORD', value: upper });
      } else {
        tokens.push({ type: 'IDENT', value: word });
      }
    }
  }

  return tokens;
}

function toNumeric(val: unknown): number | null {
  if (typeof val === 'number') return isFinite(val) ? val : null;
  if (typeof val === 'boolean' || val === null || val === undefined) return null;
  const str = String(val).trim();
  if (!str) return null;
  const cleaned = str.replace(/[$,€£₹,\s]/g, '');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return isNaN(n) || !isFinite(n) ? null : n;
}

function likeToRegex(pattern: string): RegExp {
  let regexStr = '^';
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (ch === '%') {
      regexStr += '.*';
    } else if (ch === '_') {
      regexStr += '.';
    } else {
      regexStr += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
  }
  regexStr += '$';
  return new RegExp(regexStr, 'is');
}

function resolveColumnIndex(name: string, headers: string[]): number {
  const target = name.trim().toLowerCase();
  if (!target) return -1;

  // Exact case-insensitive match
  const exact = headers.findIndex((h) => h.trim().toLowerCase() === target);
  if (exact !== -1) return exact;

  // Match ignoring spaces/underscores (e.g. external_id -> External ID)
  const norm = (s: string) => s.trim().toLowerCase().replace(/[\s_]+/g, '');
  const normalizedTarget = norm(name);
  return headers.findIndex((h) => norm(h) === normalizedTarget);
}

type RowPredicate = (row: TableRow) => boolean;

/**
 * Compile a search query into either a fast substring filter or a SQL WHERE predicate.
 */
export function compileRowFilter(query: string, headers: string[]): CompiledFilter {
  const trimmed = query.trim();
  if (!trimmed) {
    return { mode: 'text', isValid: true, predicate: () => true };
  }

  if (!isSqlFilterQuery(trimmed)) {
    const q = trimmed.toLowerCase();
    return {
      mode: 'text',
      isValid: true,
      predicate: (row) =>
        row.some((cell) => cell !== null && cell !== undefined && String(cell).toLowerCase().includes(q)),
    };
  }

  try {
    const tokens = tokenize(trimmed);
    let pos = 0;

    if (tokens[pos]?.type === 'KEYWORD' && tokens[pos].value === 'WHERE') {
      pos++;
    }

    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    const parseColumnRef = (): number => {
      // Support multi-word bare column names (e.g. External ID > 100)
      const parts: string[] = [];
      while (pos < tokens.length) {
        const t = peek();
        if (!t || (t.type !== 'IDENT' && t.type !== 'STRING')) break;
        parts.push(t.value);
        consume();
        const candidate = parts.join(' ');
        if (resolveColumnIndex(candidate, headers) !== -1) {
          // Check if next token is also an IDENT that forms an even longer header
          const next = peek();
          if (next && next.type === 'IDENT' && resolveColumnIndex(`${candidate} ${next.value}`, headers) !== -1) {
            continue;
          }
          return resolveColumnIndex(candidate, headers);
        }
      }
      const full = parts.join(' ');
      const idx = resolveColumnIndex(full, headers);
      if (idx === -1) {
        throw new Error(`Unknown column "${full || '?'}"`);
      }
      return idx;
    };

    const parseLiteral = (): string | number | boolean | null => {
      const t = consume();
      if (!t) throw new Error('Expected value');
      if (t.type === 'NUMBER') return Number(t.value);
      if (t.type === 'STRING' || t.type === 'IDENT') return t.value;
      if (t.type === 'KEYWORD') {
        if (t.value === 'TRUE') return true;
        if (t.value === 'FALSE') return false;
        if (t.value === 'NULL') return null;
      }
      throw new Error(`Unexpected token "${t.value}"`);
    };

    const parseCondition = (): RowPredicate => {
      const colIdx = parseColumnRef();
      const next = peek();
      if (!next) throw new Error('Expected operator');

      // IS [NOT] NULL
      if (next.type === 'KEYWORD' && next.value === 'IS') {
        consume();
        let negate = false;
        if (peek()?.type === 'KEYWORD' && peek()?.value === 'NOT') {
          negate = true;
          consume();
        }
        const nullTok = consume();
        if (!nullTok || nullTok.type !== 'KEYWORD' || nullTok.value !== 'NULL') {
          throw new Error('Expected NULL after IS');
        }
        return (row) => {
          const v = row[colIdx];
          const isNull = v === null || v === undefined || String(v).trim() === '';
          return negate ? !isNull : isNull;
        };
      }

      // [NOT] LIKE / IN
      let negate = false;
      if (next.type === 'KEYWORD' && next.value === 'NOT') {
        negate = true;
        consume();
      }

      const opTok = peek();
      if (!opTok) throw new Error('Expected operator');

      if (opTok.type === 'KEYWORD' && (opTok.value === 'LIKE' || opTok.value === 'ILIKE')) {
        consume();
        const pattern = String(parseLiteral() ?? '');
        const regex = likeToRegex(pattern);
        return (row) => {
          const matched = regex.test(String(row[colIdx] ?? ''));
          return negate ? !matched : matched;
        };
      }

      if (opTok.type === 'KEYWORD' && opTok.value === 'CONTAINS') {
        consume();
        const needle = String(parseLiteral() ?? '').toLowerCase();
        return (row) => {
          const matched = String(row[colIdx] ?? '').toLowerCase().includes(needle);
          return negate ? !matched : matched;
        };
      }

      if (opTok.type === 'KEYWORD' && opTok.value === 'IN') {
        consume();
        if (consume()?.type !== 'LPAREN') throw new Error('Expected ( after IN');
        const list: (string | number | boolean | null)[] = [];
        while (pos < tokens.length && peek()?.type !== 'RPAREN') {
          list.push(parseLiteral());
          if (peek()?.type === 'COMMA') consume();
        }
        if (consume()?.type !== 'RPAREN') throw new Error('Expected )');
        const normalizedSet = new Set(list.map((v) => String(v ?? '').trim().toLowerCase()));
        return (row) => {
          const cellNorm = String(row[colIdx] ?? '').trim().toLowerCase();
          const matched = normalizedSet.has(cellNorm);
          return negate ? !matched : matched;
        };
      }

      if (opTok.type === 'OP') {
        consume();
        const rhs = parseLiteral();
        const op = opTok.value;
        const rhsNum = toNumeric(rhs);
        const rhsStr = String(rhs ?? '').trim().toLowerCase();

        return (row) => {
          const cell = row[colIdx];
          const cellNum = toNumeric(cell);

          if (rhsNum !== null && cellNum !== null) {
            switch (op) {
              case '=':
                return cellNum === rhsNum;
              case '!=':
              case '<>':
                return cellNum !== rhsNum;
              case '>':
                return cellNum > rhsNum;
              case '>=':
                return cellNum >= rhsNum;
              case '<':
                return cellNum < rhsNum;
              case '<=':
                return cellNum <= rhsNum;
            }
          }

          const cellStr = String(cell ?? '').trim().toLowerCase();
          switch (op) {
            case '=':
              return cellStr === rhsStr;
            case '!=':
            case '<>':
              return cellStr !== rhsStr;
            case '>':
              return cellStr > rhsStr;
            case '>=':
              return cellStr >= rhsStr;
            case '<':
              return cellStr < rhsStr;
            case '<=':
              return cellStr <= rhsStr;
            default:
              return false;
          }
        };
      }

      throw new Error(`Unexpected operator "${opTok.value}"`);
    };

    const parsePrimary = (): RowPredicate => {
      const t = peek();
      if (t?.type === 'LPAREN') {
        consume();
        const inner = parseOr();
        if (consume()?.type !== 'RPAREN') {
          throw new Error('Missing closing )');
        }
        return inner;
      }
      return parseCondition();
    };

    const parseNot = (): RowPredicate => {
      if (peek()?.type === 'KEYWORD' && peek()?.value === 'NOT') {
        consume();
        const inner = parseNot();
        return (row) => !inner(row);
      }
      return parsePrimary();
    };

    const parseAnd = (): RowPredicate => {
      let left = parseNot();
      while (peek()?.type === 'KEYWORD' && peek()?.value === 'AND') {
        consume();
        const right = parseNot();
        const prevLeft = left;
        left = (row) => prevLeft(row) && right(row);
      }
      return left;
    };

    const parseOr = (): RowPredicate => {
      let left = parseAnd();
      while (peek()?.type === 'KEYWORD' && peek()?.value === 'OR') {
        consume();
        const right = parseAnd();
        const prevLeft = left;
        left = (row) => prevLeft(row) || right(row);
      }
      return left;
    };

    if (pos >= tokens.length) {
      return { mode: 'sql', isValid: false, error: 'Incomplete SQL filter', predicate: () => true };
    }

    const predicate = parseOr();
    if (pos < tokens.length) {
      throw new Error(`Unexpected token "${tokens[pos].value}"`);
    }

    return { mode: 'sql', isValid: true, predicate };
  } catch (err) {
    return {
      mode: 'sql',
      isValid: false,
      error: err instanceof Error ? err.message : 'Invalid SQL filter',
      predicate: () => true,
    };
  }
}

export interface SqlSuggestion {
  label: string;
  insertText: string;
  kind: 'column' | 'operator' | 'keyword';
}

const SQL_OPERATOR_SUGGESTIONS: SqlSuggestion[] = [
  { label: '=', insertText: '= ', kind: 'operator' },
  { label: '>=', insertText: '>= ', kind: 'operator' },
  { label: '<=', insertText: '<= ', kind: 'operator' },
  { label: '>', insertText: '> ', kind: 'operator' },
  { label: '<', insertText: '< ', kind: 'operator' },
  { label: '!=', insertText: '!= ', kind: 'operator' },
  { label: 'LIKE', insertText: "LIKE '%%'", kind: 'keyword' },
  { label: 'CONTAINS', insertText: "CONTAINS ''", kind: 'keyword' },
  { label: 'IN (...)', insertText: 'IN ()', kind: 'keyword' },
  { label: 'IS NOT NULL', insertText: 'IS NOT NULL ', kind: 'keyword' },
];

export function formatSqlColumnIdent(header: string): string {
  return /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(header) ? header : `[${header}]`;
}

/**
 * Context-aware SQL autocomplete suggestions based on the table's column headers.
 */
export function getSqlSuggestions(
  query: string,
  headers: string[]
): { suggestions: SqlSuggestion[]; replaceStart: number } {
  const raw = query;
  const trimmed = raw.trim();

  // Check if the user just finished typing a column name + space (suggest operators)
  const afterColMatch = raw.match(/(?:^|\b(?:where|and|or|not)\s+|\()\s*(\[[^\]]+\]|`[^`]+`|[a-zA-Z0-9_ ]+?)\s+$/i);
  if (afterColMatch) {
    const candidate = afterColMatch[1].replace(/^[[`]|[\]`]$/g, '').trim();
    if (resolveColumnIndex(candidate, headers) !== -1) {
      return { suggestions: SQL_OPERATOR_SUGGESTIONS, replaceStart: raw.length };
    }
  }

  // Extract the partial token being typed at the end (after whitespace, '(', '[', '`')
  const tokenMatch = raw.match(/(?:^|[\s(`\[])([^\s(`\[\]=<>!,'"]*)$/);
  const partial = (tokenMatch?.[1] ?? '').toLowerCase();
  const replaceStart = raw.length - (tokenMatch?.[1]?.length ?? 0);

  // If user just finished a value (e.g. `Overall >= 90 `), suggest AND / OR
  if (/(?:=|!=|<>|>=|<=|>|<|like\s+'[^']*'|in\s*\([^)]*\)|null)\s+$/i.test(raw) && !partial) {
    return {
      suggestions: [
        { label: 'AND', insertText: 'AND ', kind: 'keyword' },
        { label: 'OR', insertText: 'OR ', kind: 'keyword' },
      ],
      replaceStart: raw.length,
    };
  }

  // Suggest matching column names (or all columns if at start / after WHERE / AND / OR / ()
  const atClauseBoundary =
    trimmed === '' || /(?:^|\b(?:where|and|or|not)|[(])$/i.test(raw.slice(0, replaceStart).trim());

  if (!atClauseBoundary && !partial) {
    return { suggestions: [], replaceStart: raw.length };
  }

  const colSuggestions: SqlSuggestion[] = headers
    .filter((h) => !partial || h.toLowerCase().includes(partial))
    .slice(0, 8)
    .map((h) => ({
      label: h,
      insertText: `${formatSqlColumnIdent(h)} `,
      kind: 'column',
    }));

  // If they started typing `[` or `` ` ``, replace from that bracket/backtick too
  const bracketBefore = raw[replaceStart - 1];
  const adjustedStart = bracketBefore === '[' || bracketBefore === '`' ? replaceStart - 1 : replaceStart;

  return { suggestions: colSuggestions, replaceStart: adjustedStart };
}
