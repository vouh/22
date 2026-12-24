import { execFileSync } from "node:child_process";
import { readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const root = "C:/PROJECTS";
const ai = /claude|anthropic|cursoragent|@cursor\.com|grok build/i;

for (const name of readdirSync(root, { withFileTypes: true })) {
  if (!name.isDirectory()) continue;
  const repo = join(root, name.name);
  if (!existsSync(join(repo, ".git"))) continue;
  const log = execFileSync("git", ["log", "--all", "--format=%an <%ae>|%cn <%ce>"], {
    cwd: repo,
    encoding: "utf8",
    maxBuffer: 50 * 1024 * 1024,
  });
  const authors = new Map();
  for (const line of log.split(/\r?\n/).filter(Boolean)) {
    authors.set(line, (authors.get(line) || 0) + 1);
  }
  const aiAuthors = [...authors.entries()].filter(([line]) => ai.test(line));
  if (aiAuthors.length) {
    console.log(`AUTHORS ${name.name}`);
    for (const [line, count] of aiAuthors) console.log(`  ${count} ${line}`);
  }
  const dirty = execFileSync("git", ["status", "--porcelain"], { cwd: repo, encoding: "utf8" }).trim();
  if (dirty) console.log(`DIRTY ${name.name} ${dirty.split(/\r?\n/).length} paths`);
}
