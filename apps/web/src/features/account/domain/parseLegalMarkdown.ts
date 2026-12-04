export type LegalInline =
  { type: 'text'; value: string } | { type: 'strong'; value: string } | { type: 'email'; value: string };

export type LegalSection = {
  id: string;
  label: string;
};

export type LegalBlock =
  | { type: 'h2'; id: string; text: string }
  | { type: 'h3'; text: string }
  | { type: 'ul'; items: LegalInline[][] }
  | { type: 'table'; headers: LegalInline[][]; rows: LegalInline[][][] }
  | { type: 'paragraph'; lines: LegalInline[][] };

export type LegalDocumentAst = {
  title: string;
  metadata: string[];
  draftNotice: string | null;
  sections: LegalSection[];
  blocks: LegalBlock[];
};

const DEFAULT_TITLE = 'Văn bản pháp lý AN GEN';
const DRAFT_PREFIX = 'BẢN NHÁP CHƯA ĐƯỢC LUẬT SƯ DUYỆT';
const METADATA_PATTERN = /^(Phiên bản|Ngày có hiệu lực):\s*.+$/;
const EMAIL_TOKEN_PATTERN = /^<([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})>/;
const STRONG_TOKEN_PATTERN = /^\*\*([^*]+)\*\*/;
const SEPARATOR_CELL_PATTERN = /^:?-{3,}:?$/;

function appendText(tokens: LegalInline[], value: string) {
  if (!value) return;
  const last = tokens.at(-1);
  if (last?.type === 'text') last.value += value;
  else tokens.push({ type: 'text', value });
}

function parseInline(source: string): LegalInline[] {
  const tokens: LegalInline[] = [];
  let index = 0;
  while (index < source.length) {
    const slice = source.slice(index);
    const strong = slice.startsWith('**') ? STRONG_TOKEN_PATTERN.exec(slice) : null;
    if (strong?.[1]) {
      tokens.push({ type: 'strong', value: strong[1] });
      index += strong[0].length;
      continue;
    }
    const email = slice.startsWith('<') ? EMAIL_TOKEN_PATTERN.exec(slice) : null;
    if (email?.[1]) {
      tokens.push({ type: 'email', value: email[1] });
      index += email[0].length;
      continue;
    }
    const nextSpecial = source.slice(index + 1).search(/\*\*|</);
    const step = nextSpecial === -1 ? source.length - index : nextSpecial + 1;
    appendText(tokens, source.slice(index, index + step));
    index += step;
  }
  return tokens;
}

function isTableLine(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.startsWith('|') && trimmed.endsWith('|') && trimmed.length >= 2;
}

function splitTableCells(line: string): string[] {
  return line
    .trim()
    .slice(1, -1)
    .split('|')
    .map((cell) => cell.trim());
}

function isTableSeparator(cells: string[]): boolean {
  return cells.length > 0 && cells.every((cell) => SEPARATOR_CELL_PATTERN.test(cell));
}

function parseTableBlock(rawLines: string[]): LegalBlock | null {
  const rows = rawLines.map(splitTableCells).filter((cells) => !isTableSeparator(cells));
  const [headerRow, ...bodyRows] = rows;
  if (!headerRow) return null;
  return {
    type: 'table',
    headers: headerRow.map(parseInline),
    rows: bodyRows.map((row) => row.map(parseInline)),
  };
}

function skipBlankLines(lines: string[], start: number): number {
  let cursor = start;
  while (cursor < lines.length && lines[cursor]!.trim() === '') cursor++;
  return cursor;
}

function parseHeader(lines: string[]) {
  let cursor = skipBlankLines(lines, 0);
  let draftNotice: string | null = null;
  if (cursor < lines.length && lines[cursor]!.trim().startsWith(DRAFT_PREFIX)) {
    draftNotice = lines[cursor]!.trim();
    cursor = skipBlankLines(lines, cursor + 1);
  }
  let title = DEFAULT_TITLE;
  const metadata: string[] = [];
  if (cursor < lines.length && lines[cursor]!.startsWith('# ')) {
    title = lines[cursor]!.slice(2).trim() || DEFAULT_TITLE;
    cursor = skipBlankLines(lines, cursor + 1);
    while (cursor < lines.length && METADATA_PATTERN.test(lines[cursor]!.trim())) {
      metadata.push(lines[cursor]!.trim());
      cursor++;
    }
  }
  return { title, metadata, draftNotice, cursor };
}

function isBlockStarter(line: string): boolean {
  return line.startsWith('## ') || line.startsWith('### ') || line.startsWith('- ') || isTableLine(line);
}

export function parseLegalMarkdown(markdown: string): LegalDocumentAst {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  const { title, metadata, draftNotice, cursor: startCursor } = parseHeader(lines);
  const sections: LegalSection[] = [];
  const blocks: LegalBlock[] = [];
  let cursor = startCursor;

  while (cursor < lines.length) {
    cursor = skipBlankLines(lines, cursor);
    if (cursor >= lines.length) break;
    const line = lines[cursor]!;
    if (line.startsWith('## ')) {
      const text = line.slice(3).trim();
      const id = `muc-${sections.length + 1}`;
      sections.push({ id, label: text });
      blocks.push({ type: 'h2', id, text });
      cursor++;
    } else if (line.startsWith('### ')) {
      blocks.push({ type: 'h3', text: line.slice(4).trim() });
      cursor++;
    } else if (line.startsWith('- ')) {
      const items: LegalInline[][] = [];
      while (cursor < lines.length && lines[cursor]!.startsWith('- ')) {
        items.push(parseInline(lines[cursor]!.slice(2).trim()));
        cursor++;
      }
      blocks.push({ type: 'ul', items });
    } else if (isTableLine(line)) {
      const tableLines: string[] = [];
      while (cursor < lines.length && isTableLine(lines[cursor]!)) {
        tableLines.push(lines[cursor]!);
        cursor++;
      }
      const table = parseTableBlock(tableLines);
      if (table) blocks.push(table);
    } else {
      const paragraphLines: LegalInline[][] = [];
      while (cursor < lines.length && lines[cursor]!.trim() !== '' && !isBlockStarter(lines[cursor]!)) {
        paragraphLines.push(parseInline(lines[cursor]!.trim()));
        cursor++;
      }
      blocks.push({ type: 'paragraph', lines: paragraphLines });
    }
  }

  return { title, metadata, draftNotice, sections, blocks };
}
