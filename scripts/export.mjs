import { copyFileSync, readdirSync } from "node:fs";
import { join, sep } from "node:path";
// Windows の静的出力と Next のブラウザ側のセグメント名を合わせる
if (process.platform === "win32") {
  for (const file of readdirSync("out", { recursive: true })) {
    const parts = file.split(sep);
    const start = parts.findIndex((x) => x.startsWith("__next."));
    if (start >= 0 && start < parts.length - 1 && file.endsWith(".txt")) {
      copyFileSync(
        join("out", file),
        join("out", ...parts.slice(0, start), parts.slice(start).join(".")),
      );
    }
  }
}
