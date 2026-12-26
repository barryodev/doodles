import { join } from "node:path";
import { defineConfig } from "vitest/config";
import { DOODLES_ROOT, findDoodleFolders } from "./doodle-folders.ts";

const homePage = join(DOODLES_ROOT, "index.html");
const doodlePages = findDoodleFolders().map((folderName) => join(DOODLES_ROOT, folderName, "index.html"));

export default defineConfig({
  root: DOODLES_ROOT,
  publicDir: join(import.meta.dirname, "public"),
  build: {
    outDir: join(import.meta.dirname, "dist"),
    emptyOutDir: true,
    // One entry per page, so each doodle downloads only the code it uses.
    rollupOptions: { input: [homePage, ...doodlePages] },
  },
  test: { root: import.meta.dirname },
});
