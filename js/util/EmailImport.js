// Decode exported RFC 822 messages without loading remote images or attachments.
function decodeBytes(bytes, charset = 'utf-8') {
  try {
    return new TextDecoder(charset).decode(bytes);
  } catch {
    return new TextDecoder().decode(bytes);
  }
}

function decodeTransfer(value, encoding, charset) {
  if (encoding.toLowerCase() === 'base64') {
    return decodeBytes(Uint8Array.from(atob(value.replace(/\s/g, '')), char => char.charCodeAt(0)), charset);
  }
  if (encoding.toLowerCase() !== 'quoted-printable') return value;
  const source = value.replace(/=\r?\n/g, '');
  const encoder = new TextEncoder();
  const bytes = [];
  for (const token of source.match(/=[\da-f]{2}|[^]/giu) || []) {
    if (/^=[\da-f]{2}$/iu.test(token)) bytes.push(parseInt(token.slice(1), 16));
    else bytes.push(...encoder.encode(token));
  }
  return decodeBytes(Uint8Array.from(bytes), charset);
}

function decodeHeader(value = '') {
  return value.replace(/(\?=)\s+(?==\?)/g, '$1')
    .replace(/=\?([^?]+)\?([BQ])\?([^?]*)\?=/gi, (_, charset, encoding, text) => (
      encoding.toUpperCase() === 'B'
        ? decodeTransfer(text, 'base64', charset)
        : decodeTransfer(text.replace(/_/g, ' '), 'quoted-printable', charset)
    ));
}

function splitMessage(raw) {
  const separator = /\r?\n\r?\n/.exec(raw);
  if (!separator) return { headers: {}, body: '' };
  const headers = Object.create(null);
  for (const line of raw.slice(0, separator.index).replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/)) {
    const colon = line.indexOf(':');
    if (colon > 0) headers[line.slice(0, colon).toLowerCase()] = line.slice(colon + 1).trim();
  }
  return { headers, body: raw.slice(separator.index + separator[0].length) };
}

function parameter(header, name) {
  const match = new RegExp('(?:^|;)\\s*' + name + '\\s*=\\s*(?:"([^"]*)"|([^;\\s]+))', 'i').exec(header);
  return match?.[1] ?? match?.[2];
}

function readParts({ headers, body }, depth = 0) {
  const contentType = headers['content-type'] || 'text/plain';
  const type = contentType.split(';')[0].trim().toLowerCase();
  if (depth > 12 || /^attachment\b/i.test(headers['content-disposition'] || '') ||
      parameter(headers['content-disposition'] || '', 'filename') || parameter(contentType, 'name')) return [];
  if (type.startsWith('multipart/')) {
    const boundary = parameter(contentType, 'boundary');
    if (!boundary) return [];
    const escaped = boundary.replace(/[.*+?^$\{\}()|[\]\\]/g, '\\$&');
    const parts = body.split(new RegExp('^--' + escaped + '(?:--)?[ \\t]*\\r?$', 'm'));
    return parts.slice(1, -1).flatMap(part => readParts(splitMessage(part.replace(/^\r?\n/, '')), depth + 1));
  }
  if (type !== 'text/plain' && type !== 'text/html') return [];
  return [{ type, text: decodeTransfer(body, headers['content-transfer-encoding'] || '', parameter(contentType, 'charset')) }];
}

export function parseExportedEmail(raw, htmlToText) {
  const message = splitMessage(raw);
  const { headers } = message;
  if (!headers.from || !(headers.subject || headers.date || headers.to)) throw new Error('Invalid email');
  const parts = readParts(message);
  const plain = parts.find(part => part.type === 'text/plain' && part.text.trim());
  const html = parts.find(part => part.type === 'text/html' && part.text.trim());
  return {
    subject: decodeHeader(headers.subject),
    from: decodeHeader(headers.from),
    to: decodeHeader(headers.to),
    cc: decodeHeader(headers.cc),
    bcc: decodeHeader(headers.bcc),
    occurredAt: Date.parse(headers.date),
    body: (plain?.text || (html ? htmlToText(html.text) : '')).trim()
  };
}
