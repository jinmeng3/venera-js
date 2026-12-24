# Repository instructions

## Venera source validation

- When adding or changing a Venera source, validate it with `venera-runtime` under Bun. Loading the source alone is insufficient: exercise the changed source paths and assert their returned data.
- For a source with browsing flows, cover category listing, search, comic details, and chapter loading when those features exist.
- Keep the runtime-provided Venera classes, HTML parser, and network API. If the Node adapter fails in Bun because `better-sqlite3` native bindings are unavailable, register a Bun adapter before first runtime use with `registerRuntimeAdapter`; delegate non-database capabilities to `createNodeAdapter()` and implement `openDatabase` with `bun:sqlite`. Then load the source using `loadVeneraConfigBySourceCode(sourceCode, createVeneraRuntime(), false)`. Do not replace `Network` with a test-only fetch shim when the Bun database adapter can run it.
- Report the exact Bun command and its result. Do not treat `node --check` or a browser-only selector check as a replacement for runtime validation.

## GitHub file links

- When sharing or importing a GitHub-hosted file, include the `gh.koful.cyou` accelerated URL when useful, in the form `https://gh.koful.cyou/https://github.com/OWNER/REPO/blob/BRANCH/PATH`. Keep the canonical GitHub URL available too. The mirror accelerates file downloads; use GitHub or its authenticated API for repository writes.
