const assignment = /^[ \t]*(?:export[ \t]+)?([A-Za-z_][A-Za-z0-9_]*)[ \t]*=[ \t]*/;
const blankOrComment = /^[ \t]*(?:#.*)?$/;

export function dotenvKeys(bytes, source) {
  let content;
  try {
    content = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error(`${source} must be a UTF-8 dotenv file.`);
  }
  if (content.includes("\0")) {
    throw new Error(`${source} contains a NUL byte.`);
  }

  const keys = new Set();
  const lines = content.split(/\r?\n/);
  let quote = "";

  for (const [index, line] of lines.entries()) {
    let value = line;
    if (!quote) {
      if (blankOrComment.test(line)) continue;
      const match = assignment.exec(line);
      if (!match) {
        throw new Error(`${source}, line ${index + 1}: expected NAME=value.`);
      }
      keys.add(match[1]);
      value = line.slice(match[0].length);
      if (!['"', "'", "`"].includes(value[0])) continue;
      quote = value[0];
      value = value.slice(1);
    }

    for (let position = 0; position < value.length; position += 1) {
      if (quote !== "'" && value[position] === "\\") {
        position += 1;
        continue;
      }
      if (value[position] !== quote) continue;
      if (!blankOrComment.test(value.slice(position + 1))) {
        throw new Error(`${source}, line ${index + 1}: unexpected text after quoted value.`);
      }
      quote = "";
      break;
    }
  }

  if (quote) throw new Error(`${source}: unclosed quoted value.`);
  return keys;
}
