import { CategoryKey } from '../types/product';
import { normalizeCategory } from './format';

export interface ParsedPosRow {
  code: string;
  name: string;
  barcode: string | null;
  category: CategoryKey;
  brand: string;
  stock_qty: number;
  price: number;
}

export interface CsvParseResult {
  rows: ParsedPosRow[];
  skippedCount: number;
  warnings: string[];
}

/**
 * Full RFC-4180 CSV parser supporting:
 * - Commas inside quoted fields
 * - Escaped double quotes ("")
 * - CRLF and LF line endings
 * - UTF-8 BOM stripping
 */
export function parseRfc4180Csv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, '');
  const records: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        currentRow.push(currentField);
        currentField = '';
      } else if (ch === '\r') {
        if (text[i + 1] === '\n') {
          i++;
        }
        currentRow.push(currentField);
        if (currentRow.some((cell) => cell.trim() !== '')) {
          records.push(currentRow);
        }
        currentRow = [];
        currentField = '';
      } else if (ch === '\n') {
        currentRow.push(currentField);
        if (currentRow.some((cell) => cell.trim() !== '')) {
          records.push(currentRow);
        }
        currentRow = [];
        currentField = '';
      } else {
        currentField += ch;
      }
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    if (currentRow.some((cell) => cell.trim() !== '')) {
      records.push(currentRow);
    }
  }

  return records;
}

function parseNumericValue(raw: string): number {
  const cleaned = (raw || '').replace(/[^\d.-]/g, '');
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function parsePosInventoryCsv(csvText: string): CsvParseResult {
  const matrix = parseRfc4180Csv(csvText);
  if (matrix.length < 2) {
    throw new Error('فایلی CSV بەتاڵە یان سەردێڕی تێدا نییە.');
  }

  const headers = matrix[0].map((h) => h.trim().toLowerCase());

  const findHeader = (candidates: string[]): number => {
    for (const candidate of candidates) {
      const exactIdx = headers.indexOf(candidate);
      if (exactIdx !== -1) return exactIdx;
    }
    for (const candidate of candidates) {
      const partialIdx = headers.findIndex((h) => h.includes(candidate));
      if (partialIdx !== -1) return partialIdx;
    }
    return -1;
  };

  const nameIdx = findHeader(['name', 'product name', 'title']);
  const codeIdx = findHeader(['code', 'sku', 'item code']);
  const barcodeIdx = findHeader(['barcode', 'bar code', 'ean']);
  const categoryIdx = findHeader(['category', 'cat', 'group']);
  const brandIdx = findHeader(['brand', 'manufacturer']);
  const stockIdx = findHeader(['in the warehouse', 'warehouse', 'stock_qty', 'stock', 'qty', 'quantity']);
  const priceIdx = findHeader(['price', 'sale price', 'unit price']);

  if (nameIdx === -1 || codeIdx === -1 || priceIdx === -1) {
    throw new Error('ستوونە سەرەکییەکانی CSV نەدۆزرانەوە (Name, Code, Price پێویستن).');
  }

  const dedupedByCode = new Map<string, ParsedPosRow>();
  let skippedCount = 0;
  const warnings: string[] = [];

  for (let r = 1; r < matrix.length; r++) {
    const cols = matrix[r];
    const name = (cols[nameIdx] ?? '').trim();
    const code = (cols[codeIdx] ?? '').trim();

    if (!name || !code) {
      skippedCount++;
      continue;
    }

    const barcode = barcodeIdx !== -1 ? (cols[barcodeIdx] ?? '').trim() || null : null;
    const category = normalizeCategory(categoryIdx !== -1 ? (cols[categoryIdx] ?? '') : 'clothes');
    const brand = brandIdx !== -1 ? (cols[brandIdx] ?? '').trim() || 'Mustafa Brand' : 'Mustafa Brand';
    const stock_qty = Math.max(0, Math.round(stockIdx !== -1 ? parseNumericValue(cols[stockIdx] ?? '0') : 0));
    const price = Math.max(0, Math.round(parseNumericValue(cols[priceIdx] ?? '0')));

    if (dedupedByCode.has(code)) {
      warnings.push(`کۆدی دووبارە لە فایلەکەدا (${code}) نوێکرایەوە.`);
    }

    // Explicitly omits any "Versions" or "On Garida" columns from POS CSV
    dedupedByCode.set(code, {
      code,
      name,
      barcode,
      category,
      brand,
      stock_qty,
      price,
    });
  }

  return {
    rows: Array.from(dedupedByCode.values()),
    skippedCount,
    warnings,
  };
}
