// Atom: URL of a file in client/public/, also when the game is served from a sub-folder.
export function publicUrl(path: string): string {
  return `${import.meta.env.BASE_URL}${path}`;
}
