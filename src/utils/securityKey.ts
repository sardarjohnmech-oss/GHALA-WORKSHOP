const LEGACY_STORAGE_KEY = 'ghala_ws_security_key_hash';
const PERMANENT_SHA256_HASH =
  '85d83c0b636d8d92952ce0325d64f59dfad17f8e4f759cb7dfffef174e3d9827';
const PERMANENT_FALLBACK_HASH = '1595f85dfba065';

function fallbackHash(input: string): string {
  // Deterministic non-crypto fallback only if Web Crypto is unavailable
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}

function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function clearLegacySecurityKey(): void {
  try {
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // Ignore storage access issues
  }
}

export async function verifySecurityKey(passcode: string): Promise<boolean> {
  clearLegacySecurityKey();
  const normalized = `ghala-sts:${passcode}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(normalized);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return constantTimeEquals(hex, PERMANENT_SHA256_HASH);
  }
  return constantTimeEquals(fallbackHash(normalized), PERMANENT_FALLBACK_HASH);
}
