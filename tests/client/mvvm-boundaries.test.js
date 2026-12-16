import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const allowed = {
  views: ["views", "assets"],
  viewmodels: ["viewmodels", "models", "services", "shared"],
  models: ["models", "shared"],
  services: ["services", "models", "shared"],
  shared: ["shared"],
};

test("MVVM dependency boundaries keep Views presentational and Models independent", () => {
  for (const [layer, dependencies] of Object.entries(allowed)) {
    const directory = resolve(
      root,
      layer === "shared" ? layer : `src/${layer}`,
    );
    for (const entry of readdirSync(directory, {
      recursive: true,
      withFileTypes: true,
    })) {
      if (!entry.isFile() || !/\.(js|jsx)$/.test(entry.name)) continue;
      const path = resolve(entry.parentPath, entry.name);
      const source = readFileSync(path, "utf8");
      const imports = [
        ...source.matchAll(/(?:\bfrom\s*|\bimport\s*\()\s*["']([^"']+)["']/g),
      ].map((match) => match[1]);
      for (const specifier of imports) {
        if (!specifier.startsWith(".")) {
          assert.ok(
            ["views", "viewmodels"].includes(layer) && specifier === "react",
            `${relative(root, path)} imports ${specifier}`,
          );
          continue;
        }
        const target = relative(root, resolve(dirname(path), specifier));
        const dependency = target.startsWith("src/")
          ? target.split("/")[1]
          : target.split("/")[0];
        assert.ok(
          dependencies.includes(dependency),
          `${relative(root, path)} cannot import ${target}`,
        );
      }
      if (layer === "views") {
        assert.doesNotMatch(
          source,
          /\b(?:fetch|useState|useEffect|useReducer)\s*\(|\b(?:localStorage|sessionStorage)\b/,
          `${entry.name} must receive data and commands from its ViewModel`,
        );
      }
    }
  }
});
