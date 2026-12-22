/**
 * Copies text to the clipboard. Resolves false when the browser refuses (no
 * permission, or an insecure page where navigator.clipboard doesn't exist).
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
