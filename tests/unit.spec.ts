import { test, expect } from '@playwright/test';
import { parseCSVData, formatCellValue, calculateColumnStats, exportToCSV, exportToJSON } from '../src/utils/csvParser';
import { evaluateFormula } from '../src/utils/formulaEngine';
import { detectContentType } from '../src/utils/contentDetector';

test.describe('CSV Parser Unit Tests', () => {
  test('parses comma-separated values correctly', () => {
    const csv = `Name,Age,Role\nAlice,30,Developer\nBob,25,Designer`;
    const result = parseCSVData(csv);
    expect(result.headers).toEqual(['Name', 'Age', 'Role']);
    expect(result.rows.length).toBe(2);
    expect(result.rows[0][0]).toBe('Alice');
    expect(result.rows[0][1]).toBe(30);
  });

  test('parses tab-separated values from Excel/Google Sheets', () => {
    const tsv = `ID\tProduct\tPrice\n101\tLaptop\t1200\n102\tMouse\t45`;
    const result = parseCSVData(tsv);
    expect(result.headers).toEqual(['ID', 'Product', 'Price']);
    expect(result.rows.length).toBe(2);
    expect(result.delimiter).toBe('\t');
  });

  test('parses JSON array of objects into tabular format', () => {
    const json = JSON.stringify([
      { id: 1, name: 'Alice', active: true },
      { id: 2, name: 'Bob', active: false },
    ]);
    const result = parseCSVData(json);
    expect(result.headers).toContain('id');
    expect(result.headers).toContain('name');
    expect(result.rows.length).toBe(2);
  });

  test('calculates column stats accurately for numbers', () => {
    const stats = calculateColumnStats([10, 20, 30, 40]);
    expect(stats.isNumeric).toBe(true);
    if (stats.isNumeric) {
      expect(stats.sum).toBe(100);
      expect(stats.avg).toBe(25);
      expect(stats.min).toBe(10);
      expect(stats.max).toBe(40);
    }
  });

  test('exports to formatted CSV and JSON', () => {
    const headers = ['A', 'B'];
    const rows = [[1, 'One'], [2, 'Two']];
    const csv = exportToCSV(headers, rows);
    expect(csv).toContain('A,B');
    expect(csv).toContain('1,One');

    const json = exportToJSON(headers, rows);
    const parsed = JSON.parse(json);
    expect(parsed[0].A).toBe(1);
    expect(parsed[0].B).toBe('One');
  });
});

test.describe('Spreadsheet Formula Engine Unit Tests', () => {
  const headers = ['Product', 'Price', 'Tax'];
  const currentRow = ['Monitor', 300, 30];
  const allRows = [
    ['Monitor', 300, 30],
    ['Mouse', 50, 5],
    ['Keyboard', 150, 15],
  ];

  test('evaluates =SUM(Col)', () => {
    const res = evaluateFormula('=SUM(Price)', headers, currentRow, allRows);
    expect(res).toBe(500);
  });

  test('evaluates =AVG(Col)', () => {
    const res = evaluateFormula('=AVG(Price)', headers, currentRow, allRows);
    expect(res).toBe(166.67);
  });

  test('evaluates =COUNT(Col)', () => {
    const res = evaluateFormula('=COUNT(Product)', headers, currentRow, allRows);
    expect(res).toBe(3);
  });

  test('evaluates arithmetic expressions =Price + Tax', () => {
    const res = evaluateFormula('=Price + Tax', headers, currentRow, allRows);
    expect(res).toBe(330);
  });
});

test.describe('Content Type Detector Unit Tests', () => {
  test('detects CSV and TSV as csv', () => {
    expect(detectContentType('Name,Age,Role\nAlice,30,Dev\nBob,25,PM').nodeType).toBe('csv');
    expect(detectContentType('ID\tItem\n1\tBook\n2\tPen').nodeType).toBe('csv');
  });

  test('detects JSON array of objects as csv and single object as json code', () => {
    expect(detectContentType('[{"id":1,"name":"A"},{"id":2,"name":"B"}]').nodeType).toBe('csv');
    const objRes = detectContentType('{"app":"CSVee","version":1}');
    expect(objRes.nodeType).toBe('code');
    expect(objRes.codeLanguage).toBe('json');
  });

  test('detects Markdown headings, lists, and fenced blocks', () => {
    const md = detectContentType('# Release Notes\n\n- **Added** smart paste\n- [x] Tested');
    expect(md.nodeType).toBe('markdown');
    expect(md.suggestedTitle).toBe('Release Notes');

    const mdWithCommas = detectContentType('- First item, with comma\n- Second item, with comma');
    expect(mdWithCommas.nodeType).toBe('markdown');

    const unicodeBullets = detectContentType(
      '1. Column Number Reordering\n• Change Column Number / Reorder:\n• In each column menu, added Position'
    );
    expect(unicodeBullets.nodeType).toBe('markdown');
  });

  test('detects TypeScript, Python, and SQL code', () => {
    const ts = detectContentType('const sum = (a: number, b: number) => {\n  return a + b;\n};');
    expect(ts.nodeType).toBe('code');

    const py = detectContentType('def greet(name):\n    return f"Hello {name}"');
    expect(py.nodeType).toBe('code');
    expect(py.codeLanguage).toBe('python');

    const sql = detectContentType('SELECT id, name FROM users WHERE active = true;');
    expect(sql.nodeType).toBe('code');
    expect(sql.codeLanguage).toBe('sql');
  });

  test('falls back to plain text for prose with stray commas', () => {
    const txt = detectContentType('Hello team,\nPlease review the notes before 5pm.\nThanks!');
    expect(txt.nodeType).toBe('text');
  });
});
