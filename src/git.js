import { spawnSync } from "node:child_process";

function git(cwd, args, failure) {
  const result = spawnSync("git", args, {
    cwd,
    maxBuffer: 8 * 1024 * 1024,
    windowsHide: true,
  });
  if (result.error?.code === "ENOENT") throw new Error("Git is required.");
  if (result.error || result.status !== 0) throw new Error(failure);
  return result.stdout;
}

export function repositoryRoot(cwd) {
  return git(cwd, ["rev-parse", "--show-toplevel"], "Run inside a Git working tree.")
    .toString("utf8").replace(/\r?\n$/, "");
}

export function readTemplate(root, ref, path, source) {
  const tree = git(root, ["rev-parse", "--verify", "--end-of-options", `${ref}^{tree}`],
    `Cannot resolve ${source} revision. Check the ref and fetch its history if needed.`)
    .toString("utf8").trim();

  const entry = git(root, ["ls-tree", "-z", tree, "--", `:(literal)${path}`],
    `Cannot inspect the template in the ${source} revision.`).toString("utf8");
  if (!entry) return null;

  const regularFile = /^100(?:644|755) blob ([a-f0-9]+)\t/.exec(entry);
  if (!regularFile) throw new Error(`The ${source} template must be a regular tracked file.`);
  return git(root, ["cat-file", "blob", regularFile[1]],
    `Cannot read the ${source} template.`);
}
