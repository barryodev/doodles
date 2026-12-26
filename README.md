# Doodles

Small graphical doodles that run in the browser. The goal is 100 of them by 31 December 2027.

## Run

You need Node.js 24 or later.

```
npm install
npm run dev
```

## Add a doodle

1. Make a folder in `doodles/` with an `index.html`. Name it with the next number and a title with a capital for every word, such as `002-MountainScape`. The name is also the doodle's address, so `doodles/001-ShapeDrift/` appears at `/001-ShapeDrift/`. Capitals matter in addresses.
2. Add it to `public/doodles.json` with its `name` and `madeOn` date (`YYYY-MM-DD`). The home page and the header read this file.
3. Add the shared header by putting this in the page's `<head>`. It shows the doodle's name, with `<<` and `>>` links to the doodles on either side.

   ```html
   <script type="module" src="../shared/header.ts"></script>
   ```

Each doodle is its own page with its own code, and can use whatever tools suit it. Readers download only what that doodle needs.

## Check and deploy

`npm run build` checks the types, runs the tests and builds the site into `dist/`. It fails if a doodle is missing from `doodles.json`, or if the numbers have a gap or a repeat.

Vercel runs the same build for every push. A push to `main` goes live, and any other branch gets a preview.
