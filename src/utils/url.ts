/**
 * Validates external URLs used in `<a href>` and `<img src>` to prevent
 * `javascript:`, `data:`, and `vbscript:` injection.
 */
export function sanitizeExternalUrl(
  rawUrl: string | null | undefined,
  options?: { allowBlob?: boolean; allowHttpInDev?: boolean }
): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  if (options?.allowBlob && trimmed.startsWith("blob:")) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:") {
      return parsed.toString();
    }
    if (
      parsed.protocol === "http:" &&
      (options?.allowHttpInDev ||
        parsed.hostname === "localhost" ||
        parsed.hostname === "127.0.0.1")
    ) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
