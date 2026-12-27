import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..", "..");
const require = createRequire(path.join(REPO_ROOT, "package.json"));
const ts = require("typescript");

function resolveTsTarget(specifier, fromFile) {
  let base;
  if (specifier.startsWith("@/")) {
    base = path.join(REPO_ROOT, "src", specifier.slice(2));
  } else if (specifier.startsWith(".")) {
    base = path.resolve(path.dirname(fromFile), specifier);
  } else {
    return null;
  }
  const candidates = [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts")];
  for (const c of candidates) {
    if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
  }
  throw new Error(`Cannot resolve TS module "${specifier}" from ${fromFile}`);
}

export function loadTsModule(relPath, mocks = {}) {
  const cache = new Map();

  function loadAbsolute(absPath) {
    if (cache.has(absPath)) return cache.get(absPath).exports;
    const src = fs.readFileSync(absPath, "utf8");
    const transpiled = ts.transpileModule(src, {
      fileName: absPath,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
        jsx: ts.JsxEmit.ReactJSX,
      },
    }).outputText;

    const mod = { exports: {} };
    cache.set(absPath, mod);

    const customRequire = (id) => {
      if (Object.prototype.hasOwnProperty.call(mocks, id)) {
        return mocks[id];
      }
      const resolvedAbs = resolveTsTarget(id, absPath);
      if (resolvedAbs) {
        const relKey = path.relative(REPO_ROOT, resolvedAbs).replace(/\\/g, "/");
        if (Object.prototype.hasOwnProperty.call(mocks, relKey)) {
          return mocks[relKey];
        }
        return loadAbsolute(resolvedAbs);
      }
      return require(id);
    };

    const fn = new Function("exports", "require", "module", "__filename", "__dirname", transpiled);
    fn(mod.exports, customRequire, mod, absPath, path.dirname(absPath));
    return mod.exports;
  }

  return loadAbsolute(path.resolve(REPO_ROOT, relPath));
}
