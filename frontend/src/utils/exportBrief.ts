import type { ChatMessage, WorkspaceRead } from "@/types/webmorph";

function triggerDownload(filename: string, mimeType: string, content: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function exportWorkspaceBriefMarkdown(
  workspace: WorkspaceRead,
  chatMessages: ChatMessage[]
): void {
  const kpis =
    (workspace.config.dataset_snapshot?.kpis as Array<Record<string, unknown>> | undefined) || [];
  const insights =
    (workspace.config.dataset_snapshot?.insights as Array<Record<string, unknown>> | undefined) ||
    [];
  const records =
    (workspace.config.dataset_snapshot?.records as Array<Record<string, unknown>> | undefined) ||
    [];

  const lines: string[] = [
    `# WebMorph Executive Brief — ${workspace.title}`,
    "",
    `- **Objective:** ${workspace.objective}`,
    `- **Domain:** ${workspace.intent_category.replace(/_/g, " ")}`,
    `- **Layout Strategy:** ${workspace.layout_mode.replace(/_/g, " ")}`,
    `- **AI Engine:** ${workspace.config.ai_mode} (${workspace.config.provider_name})`,
    `- **Generated:** ${new Date(workspace.created_at).toLocaleString()}`,
    "",
    "## Transformation Summary",
    workspace.config.explanation.summary,
    "",
  ];

  if (kpis.length > 0) {
    lines.push("## Key Metrics");
    for (const k of kpis) {
      lines.push(`- **${String(k.label)}:** ${String(k.value)} (${String(k.delta || "")})`);
    }
    lines.push("");
  }

  if (insights.length > 0) {
    lines.push("## Analytical Insights");
    for (const ins of insights) {
      lines.push(`- **${String(ins.title)}:** ${String(ins.summary)}`);
    }
    lines.push("");
  }

  if (records.length > 0) {
    lines.push(`## Sample Records (${records.length} total in snapshot)`);
    for (const r of records.slice(0, 10)) {
      lines.push(`- ${Object.entries(r).slice(0, 5).map(([k, v]) => `${k}: ${String(v)}`).join(" | ")}`);
    }
    lines.push("");
  }

  if (chatMessages.length > 0) {
    lines.push("## Gemini AI Co-Pilot Notes");
    for (const m of chatMessages) {
      lines.push(`- **${m.role === "user" ? "User" : `AI (${m.model_name})`}:** ${m.content}`);
    }
    lines.push("");
  }

  const slug = workspace.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 36);
  triggerDownload(`webmorph-brief-${slug || "workspace"}.md`, "text/markdown;charset=utf-8", lines.join("\n"));
}

export function exportWorkspaceRecordsCsv(
  workspace: WorkspaceRead,
  rows?: Array<Record<string, unknown>>
): void {
  const records =
    rows ||
    (workspace.config.dataset_snapshot?.records as Array<Record<string, unknown>> | undefined) ||
    [];
  if (records.length === 0) return;

  const headers = Array.from(
    records.reduce<Set<string>>((acc, row) => {
      Object.keys(row).forEach((k) => acc.add(k));
      return acc;
    }, new Set<string>())
  );

  const escapeCsv = (val: unknown): string => {
    const s = String(val ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };

  const csvRows = [
    headers.map(escapeCsv).join(","),
    ...records.map((r) => headers.map((h) => escapeCsv(r[h])).join(",")),
  ];

  const slug = workspace.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 36);
  triggerDownload(`webmorph-records-${slug || "data"}.csv`, "text/csv;charset=utf-8", csvRows.join("\n"));
}
