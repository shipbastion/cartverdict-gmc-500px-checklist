#!/usr/bin/env node
/**
 * CartVerdict — Zero-Dependency Product Image 500x500px Auditor
 * MIT License · https://github.com/shipbastion/cartverdict-gmc-500px-checklist
 *
 * Audits product image URLs against Google Merchant Center's universal
 * 500 x 500 px minimum (effective January 31, 2027) by reading only the
 * initial file header bytes (PNG, JPEG, GIF, WebP, AVIF/HEIF) — zero
 * third-party npm packages required (Node 18+).
 *
 * Usage:
 *   node templates/check-image-dimensions.mjs https://example.com/p1.jpg https://example.com/p2.webp
 *   node templates/check-image-dimensions.mjs --file urls.txt
 *   node templates/check-image-dimensions.mjs --csv products-feed.csv --column image_link
 *   node templates/check-image-dimensions.mjs --file urls.txt --min 500 --json
 *
 * Online zero-signup storefront check:
 *   https://cartverdict.shipbastion.com/tools/image-500-check
 */

import { readFile } from 'node:fs/promises';
import { argv, exit, stdout, stderr } from 'node:process';

const DEFAULT_MIN_PX = 500;
const RANGE_BYTES = 65535;
const TIMEOUT_MS = 12000;
const DEFAULT_CONCURRENCY = 6;

function printUsage() {
  stdout.write(`CartVerdict 500x500px Product Image Auditor (Node 18+, zero dependencies)

Usage:
  node check-image-dimensions.mjs <url1> [url2 ...]
  node check-image-dimensions.mjs --file <urls.txt>
  node check-image-dimensions.mjs --csv <feed.csv> [--column image_link]

Options:
  --min <px>          Minimum width & height in pixels (default: 500)
  --concurrency <n>   Max parallel requests (default: 6)
  --json              Output machine-readable JSON
  --help, -h          Show this help text

Exit codes:
  0  All audited images meet >= min x min px
  1  One or more images failed the minimum size check or could not be fetched
  2  Invalid CLI usage
`);
}

/**
 * Parse width & height from PNG, JPEG, GIF, WebP, or ISOBMFF (AVIF/HEIF) header bytes.
 * @param {Uint8Array} buf
 * @returns {{ format: string, width: number, height: number } | null}
 */
export function parseImageDimensions(buf) {
  if (!buf || buf.length < 12) return null;
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);

  // 1. PNG: 89 50 4E 47 0D 0A 1A 0A + IHDR at byte 16
  if (
    buf.length >= 24 &&
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
  ) {
    const width = view.getUint32(16, false);
    const height = view.getUint32(20, false);
    if (width > 0 && height > 0) return { format: 'PNG', width, height };
  }

  // 2. GIF: GIF87a / GIF89a
  if (
    buf.length >= 10 &&
    buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38 &&
    (buf[4] === 0x37 || buf[4] === 0x39) && buf[5] === 0x61
  ) {
    const width = view.getUint16(6, true);
    const height = view.getUint16(8, true);
    if (width > 0 && height > 0) return { format: 'GIF', width, height };
  }

  // 3. WebP: RIFF....WEBP (VP8, VP8L, VP8X)
  if (
    buf.length >= 30 &&
    buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
    buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
  ) {
    const chunk = String.fromCharCode(buf[12], buf[13], buf[14], buf[15]);
    if (chunk === 'VP8X' && buf.length >= 30) {
      const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
      const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
      if (width > 0 && height > 0) return { format: 'WebP', width, height };
    }
    if (chunk === 'VP8 ' && buf.length >= 30 && buf[23] === 0x9d && buf[24] === 0x01 && buf[25] === 0x2a) {
      const width = view.getUint16(26, true) & 0x3fff;
      const height = view.getUint16(28, true) & 0x3fff;
      if (width > 0 && height > 0) return { format: 'WebP', width, height };
    }
    if (chunk === 'VP8L' && buf.length >= 25 && buf[20] === 0x2f) {
      const b0 = buf[21], b1 = buf[22], b2 = buf[23], b3 = buf[24];
      const width = 1 + (((b1 & 0x3f) << 8) | b0);
      const height = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
      if (width > 0 && height > 0) return { format: 'WebP', width, height };
    }
  }

  // 4. JPEG: FF D8 ... SOF0..SOF15 (excluding DHT C4, JPG C8, DAC CC)
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let offset = 2;
    while (offset + 4 < buf.length) {
      if (buf[offset] !== 0xff) {
        offset++;
        continue;
      }
      while (offset < buf.length && buf[offset] === 0xff) offset++;
      if (offset >= buf.length) break;
      const marker = buf[offset++];
      if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
        continue;
      }
      if (offset + 2 > buf.length) break;
      const segmentLen = view.getUint16(offset, false);
      if (segmentLen < 2) break;
      const isSof =
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf);
      if (isSof && offset + 7 <= buf.length) {
        const height = view.getUint16(offset + 3, false);
        const width = view.getUint16(offset + 5, false);
        if (width > 0 && height > 0) return { format: 'JPEG', width, height };
      }
      offset += segmentLen;
    }
  }

  // 5. AVIF / HEIF (ISOBMFF): search for 'ftyp' + 'ispe' full-box
  if (buf.length >= 24 && buf[4] === 0x66 && buf[5] === 0x74 && buf[6] === 0x79 && buf[7] === 0x70) {
    for (let i = 12; i + 16 <= buf.length; i++) {
      if (buf[i] === 0x69 && buf[i + 1] === 0x73 && buf[i + 2] === 0x70 && buf[i + 3] === 0x65) {
        const width = view.getUint32(i + 8, false);
        const height = view.getUint32(i + 12, false);
        if (width > 0 && height > 0 && width < 65536 && height < 65536) {
          return { format: 'AVIF/HEIF', width, height };
        }
      }
    }
  }

  return null;
}

function parseCsvLine(line) {
  const fields = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  fields.push(cur.trim());
  return fields;
}

async function fetchHeaderBytes(url, useRange = true) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const headers = {
      'User-Agent': 'CartVerdict-500px-Checklist/1.0 (+https://github.com/shipbastion/cartverdict-gmc-500px-checklist)',
      Accept: 'image/avif,image/webp,image/png,image/jpeg,image/gif,*/*;q=0.8',
    };
    if (useRange) headers.Range = `bytes=0-${RANGE_BYTES}`;
    const res = await fetch(url, { headers, redirect: 'follow', signal: controller.signal });
    if (!res.ok && res.status !== 206) {
      return { error: `HTTP ${res.status}`, status: res.status };
    }
    const contentType = res.headers.get('content-type') || '';
    const reader = res.body?.getReader();
    if (!reader) {
      const ab = await res.arrayBuffer();
      return { bytes: new Uint8Array(ab), status: res.status, contentType };
    }
    const chunks = [];
    let total = 0;
    const maxBytes = useRange ? RANGE_BYTES + 1024 : 512 * 1024;
    while (total < maxBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.byteLength;
      if (total >= maxBytes) {
        await reader.cancel().catch(() => {});
        break;
      }
    }
    const out = new Uint8Array(total);
    let pos = 0;
    for (const c of chunks) {
      out.set(c, pos);
      pos += c.byteLength;
    }
    return { bytes: out, status: res.status, contentType };
  } catch (err) {
    return { error: err?.name === 'AbortError' ? 'Timeout' : String(err?.message || err) };
  } finally {
    clearTimeout(timer);
  }
}

async function auditUrl(url, minPx) {
  if (!/^https?:\/\//i.test(url)) {
    return { url, status: 'ERROR', reason: 'Unsupported URL scheme (must be http/https)' };
  }
  let res = await fetchHeaderBytes(url, true);
  if (res.error) return { url, status: 'ERROR', reason: res.error };

  let dims = parseImageDimensions(res.bytes);
  if (!dims && res.status === 206) {
    // Some JPEGs place large EXIF/ICC profiles before SOF; retry up to 512 KB.
    res = await fetchHeaderBytes(url, false);
    if (!res.error) dims = parseImageDimensions(res.bytes);
  }

  if (!dims) {
    const ct = res.contentType || 'unknown';
    const isSvg = ct.includes('svg') || url.toLowerCase().endsWith('.svg');
    return {
      url,
      status: 'FAIL',
      reason: isSvg
        ? 'SVG is not supported by Google Merchant Center (use JPEG, PNG, WebP, or GIF)'
        : `Could not parse dimensions (Content-Type: ${ct})`,
    };
  }

  const meetsMin = dims.width >= minPx && dims.height >= minPx;
  const isHttps = url.toLowerCase().startsWith('https://');
  const notes = [];
  if (!isHttps) notes.push('non-HTTPS URL');
  if (!meetsMin) notes.push(`below ${minPx}x${minPx}px minimum`);

  return {
    url,
    status: meetsMin ? 'PASS' : 'FAIL',
    format: dims.format,
    width: dims.width,
    height: dims.height,
    https: isHttps,
    reason: notes.length ? notes.join('; ') : 'Meets 2027-01-31 500x500px rule',
  };
}

async function runPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let nextIdx = 0;
  async function next() {
    while (nextIdx < items.length) {
      const i = nextIdx++;
      results[i] = await worker(items[i]);
    }
  }
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, () => next());
  await Promise.all(runners);
  return results;
}

async function main() {
  const args = argv.slice(2);
  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    printUsage();
    exit(args.length === 0 ? 2 : 0);
  }

  let minPx = DEFAULT_MIN_PX;
  let concurrency = DEFAULT_CONCURRENCY;
  let jsonOut = false;
  let filePath = null;
  let csvPath = null;
  let csvColumn = 'image_link';
  const urls = [];

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--min' && args[i + 1]) {
      minPx = Math.max(1, Number.parseInt(args[++i], 10) || DEFAULT_MIN_PX);
    } else if (a === '--concurrency' && args[i + 1]) {
      concurrency = Math.max(1, Math.min(20, Number.parseInt(args[++i], 10) || DEFAULT_CONCURRENCY));
    } else if (a === '--json') {
      jsonOut = true;
    } else if (a === '--file' && args[i + 1]) {
      filePath = args[++i];
    } else if (a === '--csv' && args[i + 1]) {
      csvPath = args[++i];
    } else if (a === '--column' && args[i + 1]) {
      csvColumn = args[++i];
    } else if (!a.startsWith('--')) {
      urls.push(a);
    }
  }

  if (filePath) {
    const raw = await readFile(filePath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('#')) urls.push(trimmed);
    }
  }

  if (csvPath) {
    const raw = await readFile(csvPath, 'utf8');
    const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      stderr.write(`CSV file ${csvPath} has no data rows.\n`);
      exit(2);
    }
    const header = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
    const colIdx = header.indexOf(csvColumn.toLowerCase());
    if (colIdx === -1) {
      stderr.write(`Column "${csvColumn}" not found in ${csvPath}. Columns: ${header.join(', ')}\n`);
      exit(2);
    }
    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]);
      if (cols[colIdx]) urls.push(cols[colIdx]);
    }
  }

  const uniqueUrls = [...new Set(urls)];
  if (uniqueUrls.length === 0) {
    stderr.write('No image URLs provided.\n');
    exit(2);
  }

  const results = await runPool(uniqueUrls, concurrency, (u) => auditUrl(u, minPx));
  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;
  const errors = results.filter((r) => r.status === 'ERROR').length;

  if (jsonOut) {
    stdout.write(
      JSON.stringify(
        {
          tool: 'CartVerdict 500x500px Image Auditor',
          min_px: minPx,
          deadline: '2027-01-31',
          summary: { total: results.length, passed, failed, errors },
          results,
          online_checker: 'https://cartverdict.shipbastion.com/tools/image-500-check',
        },
        null,
        2,
      ) + '\n',
    );
  } else {
    stdout.write(`\nCartVerdict Product Image Audit (Minimum: ${minPx}x${minPx} px · Deadline: 2027-01-31)\n`);
    stdout.write(`${'='.repeat(78)}\n`);
    for (const r of results) {
      const dimsStr = r.width && r.height ? `${r.width}x${r.height} (${r.format})` : 'n/a';
      stdout.write(`[${r.status.padEnd(5)}] ${dimsStr.padEnd(20)} ${r.url}\n`);
      if (r.status !== 'PASS') stdout.write(`        -> ${r.reason}\n`);
    }
    stdout.write(`${'-'.repeat(78)}\n`);
    stdout.write(`Summary: ${passed} passed, ${failed} failed, ${errors} errors (${results.length} total)\n`);
    stdout.write(`Full 18-point storefront audit: https://cartverdict.shipbastion.com\n\n`);
  }

  exit(failed > 0 || errors > 0 ? 1 : 0);
}

const isDirectRun = argv[1] && import.meta.url.endsWith(argv[1].replace(/^.*\//, ''));
if (isDirectRun) {
  main().catch((err) => {
    stderr.write(`Fatal error: ${err.message}\n`);
    exit(1);
  });
}
