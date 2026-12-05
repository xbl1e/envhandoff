import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../bin/envhandoff.js", import.meta.url));

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), "envhandoff-"));
  t.after(() => rmSync(cwd, { force: true, recursive: true }));

  function git(...args) {
    const result = spawnSync("git", args, { cwd, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  }

  git("init", "--quiet");
  git("config", "user.name", "Env Handoff Tests");
  git("config", "user.email", "test@example.invalid");
  git("config", "commit.gpgsign", "false");
  git("commit", "--allow-empty", "-qm", "Initial commit");

  return {
    write(path, content) {
      writeFileSync(join(cwd, path), content);
    },
    commit() {
      git("add", "--all");
      git("commit", "-qm", "Update fixture");
    },
    exec(...args) {
      return spawnSync(process.execPath, [cli, ...args], { cwd, encoding: "utf8" });
    },
  };
}

test("reports names only across two Git revisions and an untracked local file", (t) => {
  const repo = fixture(t);
  repo.write(".env.example", "UNCHANGED=first\nOLD=discarded");
  repo.commit();
  repo.write(".env.example", "\uFEFF# Template\r\nUNCHANGED=second\r\n"
    + "export NEW = \"fake_value_a\r\nMUST_NOT_APPEAR=inside_quote\" # comment\r\n"
    + "KEY=`fake_value_c\r\nALSO_HIDDEN=inside_backticks`\r\n");
  repo.commit();
  repo.write(".env", "KEY=fake_value_b\n");

  const result = repo.exec("HEAD~1", "--local", ".env", "--format", "json", "--fail-on-missing");
  assert.equal(result.status, 1, result.stderr);
  assert.equal(result.stderr, "");
  assert.deepEqual(JSON.parse(result.stdout), {
    added: ["KEY", "NEW"],
    removed: ["OLD"],
    missingLocally: ["NEW"],
  });
  assert.doesNotMatch(result.stdout, /fake_value_[abc]|MUST_NOT_APPEAR|ALSO_HIDDEN/);

  const markdown = repo.exec("HEAD~1", "HEAD", "--format", "markdown");
  assert.equal(markdown.status, 0, markdown.stderr);
  assert.match(markdown.stdout, /- \[ \] \`NEW\`/);
});

test("handles a template introduced or removed in one revision", (t) => {
  const repo = fixture(t);
  const path = "service.env.sample";
  repo.write(path, "PORT=");
  repo.commit();
  const added = repo.exec("HEAD~1", "--template", path);
  assert.equal(added.status, 0, added.stderr);
  assert.match(added.stdout, /Added keys: PORT/);
  const removed = repo.exec("HEAD", "HEAD~1", "--template", path);
  assert.equal(removed.status, 0, removed.stderr);
  assert.match(removed.stdout, /Removed keys: PORT/);
});

test("reports errors without printing malformed input or Git arguments", (t) => {
  const repo = fixture(t);
  repo.write(".env.example", "malformed_fixture_value");
  repo.commit();

  const malformed = repo.exec("HEAD~1");
  assert.equal(malformed.status, 2);
  assert.match(malformed.stderr, /Head template, line 1/);
  const ref = repo.exec("missing_fixture_ref");
  assert.equal(ref.status, 2);
  assert.match(ref.stderr, /Cannot resolve base revision/);
  assert.doesNotMatch(malformed.stderr + ref.stderr, /malformed_fixture_value|missing_fixture_ref/);
});
