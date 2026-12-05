export function compareTemplates(base, head, local) {
  const added = [...head].filter((key) => !base.has(key)).sort();
  const removed = [...base].filter((key) => !head.has(key)).sort();

  return {
    added,
    removed,
    ...(local ? { missingLocally: added.filter((key) => !local.has(key)) } : {}),
  };
}

export function renderReport(report, format) {
  if (format === "json") return JSON.stringify(report, null, 2);

  const sections = [
    ["Added keys", report.added],
    ["Removed keys", report.removed],
  ];
  if (report.missingLocally) {
    sections.push(["New keys missing locally", report.missingLocally]);
  }

  if (format === "markdown") {
    return [
      "## Environment changes",
      "",
      ...sections.flatMap(([label, keys]) => [
        `### ${label}`,
        "",
        ...(keys.length ? keys.map((key) => `- [ ] \`${key}\``) : ["None."]),
        "",
      ]),
    ].join("\n").trimEnd();
  }

  return sections.map(([label, keys]) => `${label}: ${keys.join(", ") || "none"}`).join("\n");
}
