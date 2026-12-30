/** Two-letter initials for avatars. Extra words and punctuation are ignored after the first two. */
export function initialsFromName(name: string): string {
  const parts = name
    .split(/[\s,]+/)
    .map((part) => part.replace(/[^\p{L}\p{N}]/gu, ""))
    .filter((part) => part.length > 0);

  if (parts.length === 0) {
    return "?";
  }

  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }

  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}
