import { DragEvent, FormEvent, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FileSpreadsheet, Globe, Loader2, Sparkles, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useWorkspaceStore } from "@/store/useWorkspaceStore";
import { cn } from "@/utils/cn";

const SAMPLE_CSV = `id,region,product,revenue,deals,status
ACC-101,EMEA,Cloud Edge,48200,14,positive
ACC-102,APAC,AI Gateway,62400,21,positive
ACC-103,North America,Payment Mesh,79100,29,positive
ACC-104,LATAM,Edge Cache,18900,6,attention
ACC-105,EMEA,Zero Trust Vault,31500,11,attention
ACC-106,APAC,Quantum Router,54800,18,positive
`;

export function UploadDatasetModal() {
  const open = useWorkspaceStore((s) => s.uploadModalOpen);
  const setOpen = useWorkspaceStore((s) => s.setUploadModalOpen);
  const uploadDataset = useWorkspaceStore((s) => s.uploadDataset);
  const fetchDatasetUrl = useWorkspaceStore((s) => s.fetchDatasetUrl);
  const isMorphing = useWorkspaceStore((s) => s.isMorphing);

  const [sourceTab, setSourceTab] = useState<"file" | "url">("file");
  const [file, setFile] = useState<File | null>(null);
  const [apiUrl, setApiUrl] = useState("");
  const [objective, setObjective] = useState(
    "Analyze uploaded dataset KPIs, regional leaders, and anomalies."
  );
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) setFile(dropped);
  };

  const handleLoadSample = () => {
    const sampleFile = new File([SAMPLE_CSV], "sample-q4-telemetry.csv", { type: "text/csv" });
    setFile(sampleFile);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isMorphing) return;
    if (sourceTab === "file") {
      if (!file) return;
      await uploadDataset(file, objective);
      setFile(null);
    } else {
      const cleaned = apiUrl.trim();
      if (!cleaned) return;
      await fetchDatasetUrl(cleaned, objective);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0014]/70 px-4 backdrop-blur-md"
          onClick={() => setOpen(false)}
        >
          <motion.div
            role="dialog"
            aria-label="Import Custom CSV or JSON Dataset"
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="wm-glass-modal w-full max-w-lg rounded-3xl p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="wm-chrome-sphere h-8 w-8 shrink-0" aria-hidden="true" />
                <div>
                  <h2 className="text-base font-bold tracking-tight">Import Data Source</h2>
                  <p className="text-xs text-muted-foreground">
                    Upload local CSV/JSON or connect a live public REST JSON API endpoint.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close dataset importer"
                className="rounded-full p-1.5 text-muted-foreground hover:bg-[#A31AFF]/20 hover:text-foreground"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setSourceTab("file")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all",
                  sourceTab === "file"
                    ? "wm-glossy-tab-active"
                    : "wm-glossy-pill text-muted-foreground hover:text-foreground"
                )}
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                CSV / JSON File
              </button>
              <button
                type="button"
                onClick={() => setSourceTab("url")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all",
                  sourceTab === "url"
                    ? "wm-glossy-tab-active"
                    : "wm-glossy-pill text-muted-foreground hover:text-foreground"
                )}
              >
                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                Live REST JSON URL
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              {sourceTab === "file" ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={handleDrop}
                  onClick={() => inputRef.current?.click()}
                  className={cn(
                    "flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-8 text-center transition-all",
                    dragging
                      ? "border-[#E082FF] bg-[#A31AFF]/20"
                      : "border-[var(--wm-glass-border)] bg-[var(--wm-glass-base)] hover:border-[#E082FF]/60"
                  )}
                >
                  <input
                    ref={inputRef}
                    type="file"
                    accept=".csv,.json,text/csv,application/json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setFile(f);
                    }}
                  />
                  {file ? (
                    <>
                      <FileSpreadsheet className="h-8 w-8 text-[#E082FF]" aria-hidden="true" />
                      <p className="mt-2 text-sm font-semibold">{file.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {(file.size / 1024).toFixed(1)} KB • Click to replace
                      </p>
                    </>
                  ) : (
                    <>
                      <Upload className="h-8 w-8 text-[#E082FF]" aria-hidden="true" />
                      <p className="mt-2 text-sm font-semibold">Drop CSV or JSON file here</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Or click to browse local spreadsheets (max 2 MB)
                      </p>
                    </>
                  )}
                </div>
              ) : (
                <div className="space-y-2 rounded-2xl border border-[var(--wm-glass-border)] bg-[var(--wm-glass-base)] p-4">
                  <label htmlFor="live-json-url" className="text-xs font-medium">
                    Public HTTPS JSON / CSV Endpoint
                  </label>
                  <Input
                    id="live-json-url"
                    type="url"
                    value={apiUrl}
                    onChange={(e) => setApiUrl(e.target.value)}
                    placeholder="https://api.example.com/metrics.json"
                    className="h-10 rounded-full px-4 text-xs"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Accepts JSON arrays or objects with <code>records</code> / <code>data</code> arrays
                    (internal/loopback URLs blocked).
                  </p>
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="upload-objective" className="text-xs font-medium">
                  Analysis Objective
                </label>
                <Input
                  id="upload-objective"
                  value={objective}
                  onChange={(e) => setObjective(e.target.value)}
                  className="h-10 rounded-full px-4 text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {sourceTab === "file" ? (
                  <Button type="button" variant="outline" size="sm" onClick={handleLoadSample}>
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Load Sample CSV
                  </Button>
                ) : (
                  <span className="text-[11px] text-muted-foreground">Auto-profiles schema safely</span>
                )}

                <div className="flex items-center gap-2">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={isMorphing || (sourceTab === "file" ? !file : !apiUrl.trim())}
                  >
                    {isMorphing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Profiling...
                      </>
                    ) : (
                      "Build Adaptive Workspace"
                    )}
                  </Button>
                </div>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
