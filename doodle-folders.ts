import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

export const DOODLES_ROOT = join(import.meta.dirname, "doodles");

/**
 * Finds every doodle, which is any folder in doodles/ with its own index.html.
 *
 * Returns the folder names, such as "001-ShapeDrift". Each one is also the
 * doodle's address on the site.
 */
export function findDoodleFolders(): string[] {
  const entries = readdirSync(DOODLES_ROOT, { withFileTypes: true });
  const folderNames = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  return folderNames.filter((folderName) => existsSync(join(DOODLES_ROOT, folderName, "index.html")));
}
