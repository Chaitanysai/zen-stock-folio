/**
 * Pre-parse safety guard for uploaded CSV/XLSX/XLS workbooks.
 *
 * Runs BEFORE SheetJS (`XLSX.read`) parses untrusted bytes so zip bombs,
 * unsupported binary formats, and oversized archive layouts are rejected
 * immediately without inflating arbitrary XML in browser memory.
 */

export const MAX_ZIP_ENTRIES = 128;
export const MAX_ZIP_UNCOMPRESSED_BYTES = 25 * 1024 * 1024;
export const MAX_ZIP_COMPRESSION_RATIO = 100;
export const ALLOWED_IMPORT_EXTENSIONS = new Set(["csv", "xlsx", "xls"]);

export interface WorkbookGuardResult {
  ok: true;
  kind: "csv" | "xlsx" | "xls";
}

export interface WorkbookGuardFailure {
  ok: false;
  reason: string;
}

const extensionOf = (fileName: string): string => {
  const dot = fileName.lastIndexOf(".");
  return dot >= 0 ? fileName.slice(dot + 1).toLowerCase() : "";
};

const isZipHeader = (bytes: Uint8Array): boolean =>
  bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;

const isOleHeader = (bytes: Uint8Array): boolean =>
  bytes.length >= 8 &&
  bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0 &&
  bytes[4] === 0xa1 && bytes[5] === 0xb1 && bytes[6] === 0x1a && bytes[7] === 0xe1;

const readU16 = (view: DataView, offset: number): number => view.getUint16(offset, true);
const readU32 = (view: DataView, offset: number): number => view.getUint32(offset, true);

/**
 * Inspect ZIP Central Directory headers (without decompressing any entry) to
 * bound entry count, total declared uncompressed size, and compression ratio.
 */
function checkZipBounds(buffer: ArrayBuffer): WorkbookGuardFailure | null {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  // End-of-Central-Directory record sits in the final 22..65557 bytes.
  const searchStart = Math.max(0, bytes.length - 65557);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= searchStart; i--) {
    if (
      bytes[i] === 0x50 && bytes[i + 1] === 0x4b &&
      bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06
    ) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) return { ok: false, reason: "Invalid or truncated XLSX archive." };

  const totalEntries = readU16(view, eocd + 10);
  const cdSize = readU32(view, eocd + 12);
  const cdOffset = readU32(view, eocd + 16);
  if (totalEntries > MAX_ZIP_ENTRIES) {
    return { ok: false, reason: `Workbook archive has too many entries (${totalEntries}; limit ${MAX_ZIP_ENTRIES}).` };
  }
  if (cdOffset + cdSize > bytes.length) {
    return { ok: false, reason: "Malformed XLSX central directory bounds." };
  }

  let cursor = cdOffset;
  let totalUncompressed = 0;
  let totalCompressed = 0;
  for (let i = 0; i < totalEntries; i++) {
    if (cursor + 46 > bytes.length || readU32(view, cursor) !== 0x02014b50) {
      return { ok: false, reason: "Malformed XLSX central directory entry." };
    }
    const compSize = readU32(view, cursor + 20);
    const uncompSize = readU32(view, cursor + 24);
    const nameLen = readU16(view, cursor + 28);
    const extraLen = readU16(view, cursor + 30);
    const commentLen = readU16(view, cursor + 32);

    // Reject zip64 sentinel values that could hide huge uncompressed sizes.
    if (compSize === 0xffffffff || uncompSize === 0xffffffff) {
      return { ok: false, reason: "ZIP64 XLSX archives are not supported for safety." };
    }
    if (compSize === 0 && uncompSize > 0) {
      return { ok: false, reason: "Invalid workbook entry: missing compressed data." };
    }
    totalCompressed += compSize;
    totalUncompressed += uncompSize;
    if (totalUncompressed > MAX_ZIP_UNCOMPRESSED_BYTES) {
      return { ok: false, reason: "Workbook uncompressed content exceeds the 25 MB safety limit." };
    }
    const nextCursor = cursor + 46 + nameLen + extraLen + commentLen;
    if (nextCursor > bytes.length) {
      return { ok: false, reason: "Malformed XLSX archive entry length." };
    }
    cursor = nextCursor;
  }

  if (totalCompressed > 0 && totalUncompressed / totalCompressed > MAX_ZIP_COMPRESSION_RATIO) {
    return { ok: false, reason: "Workbook compression ratio exceeds the safety limit." };
  }
  if (totalUncompressed === 0 && totalEntries > 0) {
    return { ok: false, reason: "Workbook archive contains no readable data." };
  }
  return null;
}

export function validateWorkbookBuffer(
  fileName: string,
  buffer: ArrayBuffer,
): WorkbookGuardResult | WorkbookGuardFailure {
  const ext = extensionOf(fileName);
  if (!ALLOWED_IMPORT_EXTENSIONS.has(ext)) {
    return { ok: false, reason: "Unsupported file type. Upload a .csv, .xlsx, or .xls file." };
  }
  const bytes = new Uint8Array(buffer);
  if (bytes.length === 0) {
    return { ok: false, reason: "File is empty." };
  }
  if (ext === "xlsx") {
    if (!isZipHeader(bytes)) {
      return { ok: false, reason: "File extension is .xlsx but the file is not a valid XLSX archive." };
    }
    const zipError = checkZipBounds(buffer);
    if (zipError) return zipError;
    return { ok: true, kind: "xlsx" };
  }
  if (ext === "xls") {
    // Allow legacy OLE2 BIFF or ZIP-wrapped mislabelled files only if bounded.
    if (isZipHeader(bytes)) {
      const zipError = checkZipBounds(buffer);
      if (zipError) return zipError;
      return { ok: true, kind: "xls" };
    }
    if (!isOleHeader(bytes)) {
      return { ok: false, reason: "File extension is .xls but the file is not a valid Excel workbook." };
    }
    return { ok: true, kind: "xls" };
  }
  // CSV must not contain binary NUL bytes before handing to the parser.
  if (bytes.includes(0)) {
    return { ok: false, reason: "File extension is .csv but appears to contain binary data." };
  }
  return { ok: true, kind: "csv" };
}
