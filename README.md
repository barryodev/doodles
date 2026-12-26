# Doodles

Small graphical doodles that run in the browser. The goal is 100 of them by 31 December 2027.

## Run

You need Node.js 24 or later.

```
npm install
npm run dev
```

## Add a doodle

1. Make a folder in `doodles/` with an `index.html`. The folder name is the doodle's address, so `doodles/shape-drift/` appears at `/shape-drift/`.
2. Add it to `public/doodles.json` with its `folder`, `title` and `madeOn` date (`YYYY-MM-DD`). The home page reads this file.

Each doodle is its own page with its own code, and can use whatever tools suit it. Readers download only what that doodle needs.

## Check and deploy

`npm run build` checks the types, runs the tests and builds the site into `dist/`. It fails if a doodle is missing from `doodles.json`.

Vercel runs the same build for every push. A push to `main` goes live, and any other branch gets a preview.
