# Env Handoff

See which environment variables a Git branch adds or removes. Turn changes to `.env.example` into a Markdown checklist for a pull request, and optionally see which new names are missing from your local `.env`.

```text
Added keys: QUEUE_URL, SENTRY_DSN
Removed keys: LEGACY_QUEUE
New keys missing locally: SENTRY_DSN
```

## Run it

You need Git and Node.js 22 or later. Clone the tool once.

```sh
git clone https://github.com/xbl1e/envhandoff.git
```

From inside the repository you want to inspect, run the CLI using its absolute path. Replace `origin/main` with your base branch or commit.

```sh
node /path/to/envhandoff/bin/envhandoff.js origin/main HEAD --format markdown
node /path/to/envhandoff/bin/envhandoff.js origin/main HEAD --local .env
```

On Windows, use a quoted path such as `"C:\tools\envhandoff\bin\envhandoff.js"`.

The CLI compares the two revisions you pass. To see the changes introduced on a branch that has diverged from its base, pass the merge-base SHA as the first argument.

```sh
git merge-base origin/main HEAD
node /path/to/envhandoff/bin/envhandoff.js MERGE_BASE_SHA HEAD --format markdown
```

## Options

| Option | Behavior |
| --- | --- |
| `--template apps/api/.env.example` | Read a tracked template at this repo-relative path in both revisions. |
| `--local .env` | List added keys that are absent from this file. The path is relative to the current directory. Empty assignments count as present. |
| `--format markdown` | Produce a checklist for a PR description. |
| `--format json` | Return sorted arrays in `added`, `removed`, and, with `--local`, `missingLocally`. |
| `--fail-on-missing` | With `--local`, exit with code 1 when an added key is missing. |

Exit code 2 means the command could not read or interpret an input. Passing only the base revision compares it with `HEAD`.

The parser accepts UTF-8 assignments, comments, optional `export`, and multiline values in single quotes, double quotes, or backticks. Keys use letters, digits, and underscores and start with a letter or underscore. Reports contain key names only. The CLI works offline with already-fetched revisions and reads files without modifying them.

## Contribute

Run `npm test` from this repository. The tests use temporary Git repositories and fixture values. When reporting an issue, share a small example with invented values.
