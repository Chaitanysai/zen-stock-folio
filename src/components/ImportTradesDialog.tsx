import { useConfirmedSave } from "@/hooks/useConfirmedSave";
import { captureStatement, type SourceSheet } from "@/lib/portfolio/headerClassification";
import type { StatementEvidence } from "@/lib/data/snapshotTypes";
import type { StatementParseResult, DetectedBroker, statementPreview } from "@/lib/statementImport";
import { useState, useRef } from "react";
import { PortfolioStock } from "@/data/sampleData";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Upload, FileSpreadsheet, AlertCircle, CheckCircle2, Download } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  formatBytes,
  MAX_IMPORT_BYTES,
  MAX_IMPORT_ROWS,
  classifyLayout,
  parseMatrix,
  SAMPLE_CSV,
  type CsvParseResult,
} from "@/lib/portfolio/csvImport";
import { validateWorkbookBuffer } from "@/lib/portfolio/workbookGuard";
import { formatNative } from "@/lib/portfolio/display";
import { transactionStatusLabel } from "@/lib/portfolio/transactionContract";

interface ImportTradesDialogProps {
  onImport: (stocks: PortfolioStock[], evidence?:StatementEvidence) => Promise<boolean>;
}

import { inspectHeaders } from "@/lib/portfolio/headerSchema";
import { preserveWorkbookCells } from "@/lib/portfolio/workbookCells";

const ImportTradesDialog = ({ onImport }: ImportTradesDialogProps) => {
  const [open, setOpen] = useState(false);
  const [templateResult, setTemplateResult] = useState<CsvParseResult | null>(null);
  const [partialConfirmed, setPartialConfirmed] = useState(false);
  const [statement, setStatement] = useState<{
    report: StatementParseResult;
    build: typeof statementPreview;
    importedAt: string;
  } | null>(null);
  const [broker, setBroker] = useState<DetectedBroker>("unknown");
  const [venue, setVenue] = useState("");
  const selection = useRef(0);
  const source = useRef<{sheets:SourceSheet[];digest:string;report?:StatementParseResult} | null>(null);
  const [quarantine,setQuarantine]=useState(false);
  const [quarantineTemplate, setQuarantineTemplate] = useState(false);
  const { rows: preview, messages, admitted } = statement?.build(statement.report, broker, venue, statement.importedAt) ?? {
    rows: templateResult
      ? (templateResult.errors.length > 0 ? templateResult.eligibleIsolated : templateResult.parsed)
      : [],
    messages: [],
  };
  const [errors, setErrors] = useState<string[]>([]);
  const [fileName, setFileName] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const hasTemplateErrors = Boolean(templateResult && templateResult.errors.length > 0);
  const missingDateCount = preview.filter((row) => !row.entryDate?.trim()).length;
  const blockedTickers = templateResult?.blockedTickers ?? [];
  const statementQuarantine = Boolean(statement && preview.length === 0);
  const canImport = preview.length > 0 && (!hasTemplateErrors || partialConfirmed);

  const reset = () => {
    selection.current++;
    source.current=null;
    setQuarantine(false);
    setQuarantineTemplate(false);
    setStatement(null);
    setVenue("");
    setBroker("unknown");
    setTemplateResult(null);
    setPartialConfirmed(false);
    setErrors([]);
    setFileName("");
    if (fileRef.current) fileRef.current.value = "";
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    reset();
    const version = selection.current;
    const importedAt = new Date().toISOString();
    setFileName(file.name);

    // Reject before reading: file.size is available without touching the bytes.
    if (file.size > MAX_IMPORT_BYTES) {
      setErrors([`File is too large (${formatBytes(file.size)}). The limit is ${formatBytes(MAX_IMPORT_BYTES)}.`]);
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      if (version !== selection.current) return;
      const check = validateWorkbookBuffer(file.name, buffer);
      if ("reason" in check) {
        setErrors([check.reason]);
        return;
      }
      // xlsx is ~400 KB minified; load it only after pre-parse validation passes.
      const XLSX = await import("xlsx");
      if (version !== selection.current) return;
      const workbook = XLSX.read(buffer, {
        type: "array",
        raw: true,
        sheetRows: MAX_IMPORT_ROWS + 2,
        cellFormula: true,
        sheetStubs: true,
        cellHTML: false,
        cellStyles: false,
        WTF: false,
      });
      if (workbook.SheetNames.length > 64) throw new Error("Too many sheets.");

      let totalRows = 0;
      const sheets = workbook.SheetNames.map((name) => {
        const page = workbook.Sheets[name];
        const range = XLSX.utils.decode_range(page["!ref"] || "A1");
        if (range.e.c > 255 || range.e.r > MAX_IMPORT_ROWS + 1) {
          throw new Error("File exceeds the import limit.");
        }
        totalRows += range.e.r - range.s.r + 1;
        if (totalRows > MAX_IMPORT_ROWS + workbook.SheetNames.length) {
          throw new Error(
            `File has more than ${MAX_IMPORT_ROWS.toLocaleString()} rows. Split the file and import in parts.`,
          );
        }
        const matrix=XLSX.utils.sheet_to_json<unknown[]>(page,{header:1,raw:true,defval:"",blankrows:true});
        const diagnostics=preserveWorkbookCells(page,matrix,range.s,XLSX.utils.decode_cell);
        return {name,matrix,diagnostics};
      });

      const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",buffer)),n=>n.toString(16).padStart(2,"0")).join("");
      if(version!==selection.current)return;
      source.current={digest,sheets};
      const firstSheet = sheets[0];
      const headerRow = firstSheet?.matrix.find((row) => row.some((cell) => String(cell ?? "").trim() !== "")) ?? [];
      const layout=classifyLayout(headerRow,sheets.length);
      if (layout==="ambiguous") {
        setQuarantine(true);
        setErrors(["Ambiguous template and statement fields. Separate the formats before importing. "+inspectHeaders(headerRow).ambiguous.join(", ")]);
        return;
      }
      if (firstSheet && layout==="template") {
        if (firstSheet.diagnostics.length) {
          setQuarantine(true);
          setQuarantineTemplate(true);
          setErrors(firstSheet.diagnostics);
          return;
        }
        const dataRowCount = firstSheet.matrix.filter((row) => row.some((cell) => String(cell ?? "").trim() !== "")).length - 1;
        if (dataRowCount > MAX_IMPORT_ROWS) {
          setErrors([
            `File has ${dataRowCount.toLocaleString()} rows; the limit is ${MAX_IMPORT_ROWS.toLocaleString()}. Split the file and import in parts.`,
          ]);
          return;
        }
        const result = parseMatrix(firstSheet.matrix, { importedAt });
        if(!result.parsed.length&&result.errors.length){
          setQuarantine(true);
          setQuarantineTemplate(true);
        }
        setTemplateResult(result);
        setErrors(result.errors);
        if (result.parsed.length === 0 && result.errors.length === 0) {
          setErrors(["No valid rows found. Check your file format."]);
        }
        return;
      }

      const engine = await import("@/lib/statementImport");
      if (version !== selection.current) return;
      // Keep physical worksheet row numbers intact for source diagnostics.
      const statementSheets = sheets;
      const report = engine.parseStatementSheets(statementSheets, { fileName: file.name, consolidateSnapshots:true });
      source.current.report=report;
      report.warnings.unshift(...sheets.flatMap(s=>s.diagnostics.map(d=>s.name+" "+d)));
      if (!report.lots.length || engine.hasBlockingErrors(report)) {
        setQuarantine(true);
        setBroker(report.broker);
        setErrors(report.errors.length ? report.errors : ["No valid statement lots."]);
        return;
      }
      setStatement({ report, build: engine.statementPreview, importedAt });
      setBroker(report.broker);
    } catch (err) {
      if (version !== selection.current) return;
      setErrors([`Failed to read file: ${err instanceof Error ? err.message : "Unknown error"}`]);
      setTemplateResult(null);
    }
  };

  const { saving, error, confirm, setError } = useConfirmedSave();
  const handleImport = async () => {
    const saveQuarantine = quarantine || statementQuarantine;
    if ((!canImport && !saveQuarantine) || !source.current) return;
    const {digest,sheets,report}=source.current;
    const evidence=captureStatement(digest,sheets,report,(templateResult||quarantineTemplate)?"manual":broker,venue,
      saveQuarantine?"quarantine":statement?"statement":"template",
      saveQuarantine?(errors.length?errors:messages):errors,admitted,templateResult?.sourceRows,preview);
    if (!await confirm(() => onImport(saveQuarantine?[]:preview,evidence))) return;
    toast({
      title: saveQuarantine?"Evidence saved for review":hasTemplateErrors ? "Partial import successful" : "Import successful",
    });
    reset();
    setOpen(false);
  };

  const downloadTemplate = () => {
    const blob = new Blob([SAMPLE_CSV], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "trade_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (saving) return; setError(""); setOpen(v); if (!v) reset(); }}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5 text-xs border-border">
          <Upload className="h-3.5 w-3.5" /> Import CSV/XLSX
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl bg-card border-border max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-foreground flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-primary" /> Import statement file
          </DialogTitle>
          <DialogDescription className="text-muted-foreground text-xs">
            Choose a Groww or Zerodha equity statement, or use the portfolio template. Review the source, dates, and exchange before importing.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Upload area */}
          <div
            className="border-2 border-dashed border-border rounded-lg p-6 text-center cursor-pointer hover:border-primary/50 transition-colors"
            role="button" tabIndex={0}
            onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileRef.current?.click(); } }}
            onClick={() => fileRef.current?.click()}
          >
            <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              {fileName ? (
                <span className="text-foreground font-medium">{fileName}</span>
              ) : (
                <>Choose a trade file</>
              )}
            </p>
            <p className="text-xs text-muted-foreground mt-1">Supports .csv and .xlsx files</p>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={handleFile}
              className="hidden"
            />
          </div>

          {/* Download template */}
          <Button variant="ghost" size="sm" onClick={downloadTemplate} className="gap-1.5 text-xs text-muted-foreground">
            <Download className="h-3.5 w-3.5" /> Download template CSV
          </Button>

          {statement && <fieldset className="grid gap-3 text-sm" disabled={saving}>
            <legend className="font-semibold">Statement details</legend>
            {statement.report.broker !== "unknown" ? (
              <div className="c2-import-source"><span>Detected broker</span>
                <strong data-broker={broker}>{broker === "groww" ? "Groww" : "Zerodha"}</strong>
                <span>{[...new Set(preview.map(row => row.market))].join(" / ")}</span>
              </div>
            ) : <label>Broker
              <select className="ml-2 rounded-md border bg-background p-2" value={broker}
                onChange={event => setBroker(event.target.value as DetectedBroker)}>
                <option value="unknown">Choose broker</option><option value="groww">Groww</option><option value="zerodha">Zerodha</option>
              </select>
            </label>}
            <p>{statement.report.brokerEvidence.join(" · ") || "The file does not identify its broker. Confirm the source."}</p>
            <label>Exchange for ambiguous listings
              <select className="ml-2 rounded-md border bg-background p-2" value={venue} onChange={event => setVenue(event.target.value)}>
                <option value="">Skip unresolved</option><option>NSE</option><option>BSE</option>
              </select>
            </label>
            <p>We import confirmed trades. We may also save unverified opening balances for review, outside confirmed totals. Missing trade details, purchase dates and costs remain unknown. P&amp;L uses buy and sale prices before fees. Repeated lots are skipped.</p>
            {statement.report.charges!=null && <p>Reported charges ₹{statement.report.charges}
              {statement.report.grossRealizedPnl!=null && <> · Statement gross ₹{statement.report.grossRealizedPnl} · After charges ₹{statement.report.netRealizedPnl}</>}
              {statement.report.adjustments!=null && <> · Other credits less debits ₹{statement.report.adjustments}</>}</p>}
            {preview.filter(s=>s.statementBasis==="summary-open-unresolved").map((s,i)=>
              <p key={i} role="alert">{s.ticker} · {s.quantity} reported units · {s.statementSection} row {s.statementRow}.
                {s.statementValue!=null && <> Reported market value ₹{s.statementValue}.</>} Excluded from confirmed totals.</p>)}
            <div role="status">{messages.slice(0, 15).map((message, i) => <p key={i}>{message}</p>)}
              {messages.length > 15 && <details><summary>{messages.length - 15} more messages</summary>{messages.slice(15).map((message,i)=><p key={i}>{message}</p>)}</details>}</div>
          </fieldset>}

          {/* Errors */}
          {errors.length > 0 && (
            <div role="alert" className="bg-destructive/10 border border-destructive/30 rounded-lg p-3 space-y-1.5">
              {blockedTickers.length > 0 && (
                <p className="text-xs font-medium text-destructive">
                  Blocked ticker{blockedTickers.length === 1 ? "" : "s"} (not imported): {blockedTickers.join(", ")}
                </p>
              )}
              {errors.map((err, i) => (
                <div key={i} className="flex items-start gap-2 text-xs text-destructive">
                  <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                  <span>{err}</span>
                </div>
              ))}
              {hasTemplateErrors && preview.length === 0 && (
                <p className="text-xs text-destructive">Fix the errors above before importing.</p>
              )}
            </div>
          )}

          {(quarantine || statementQuarantine) && <div className="space-y-2 text-sm">
            <p>Excluded from holdings. Save the financial fields for review without adding a trade.</p>
            {!quarantineTemplate && !statement && <label>Broker <select value={broker} onChange={e=>setBroker(e.target.value as DetectedBroker)}>
              <option value="unknown">Choose broker</option><option value="groww">Groww</option><option value="zerodha">Zerodha</option>
            </select></label>}
            <Button disabled={saving||(!quarantineTemplate&&broker==="unknown")} onClick={handleImport}>Save evidence for review</Button>
            {error&&<p role="alert">{error}</p>}
          </div>}
          {/* Missing-date disclosure */}
          {missingDateCount > 0 && (
            <p role="status" className="text-xs text-muted-foreground">
              {missingDateCount} row{missingDateCount === 1 ? "" : "s"} have no purchase date; missing dates remain unknown and are never replaced with today&apos;s import date.
            </p>
          )}

          {/* Preview */}
          {preview.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-profit" />
                <span className="text-sm font-medium text-foreground">
                  {preview.length} {hasTemplateErrors ? "unrelated valid " : ""}trade{preview.length > 1 ? "s" : ""} ready to import
                </span>
              </div>
              <div className="border border-border rounded-lg overflow-x-auto max-h-60 overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent border-border">
                      <TableHead className="text-xs">Ticker</TableHead>
                      <TableHead className="text-xs">Name</TableHead>
                      <TableHead className="text-xs">Market</TableHead>
                      <TableHead className="text-xs">Entry date</TableHead>
                      <TableHead className="text-xs text-right">Entry</TableHead>
                      <TableHead className="text-xs text-right">CMP</TableHead>
                      <TableHead className="text-xs text-right">Qty</TableHead>
                      <TableHead className="text-xs">Status</TableHead>
                      {statement && <TableHead className="text-xs">Sale price</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {preview.map((s, i) => (
                      <TableRow key={i} className="border-border">
                        <TableCell className="font-mono text-xs text-primary">{s.ticker}</TableCell>
                        <TableCell className="text-xs truncate max-w-[120px]">{s.stockName}</TableCell>
                        <TableCell className="text-xs font-mono">{s.market ?? "NSE"} · {s.currency ?? "INR"}</TableCell>
                        <TableCell className="text-xs font-mono">{s.entryDate || "Unknown"}</TableCell>
                        <TableCell className="text-right font-mono text-xs">{s.costKnown===false ? "Unknown" : formatNative(s.entryPrice, s.currency, 2)}</TableCell>
                        <TableCell className="text-right font-mono text-xs">{s.cmp > 0 ? formatNative(s.cmp, s.currency, 2) : "—"}</TableCell>
                        <TableCell className="text-right font-mono text-xs">{s.quantity}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">
                            {s.statementBasis==="summary-open-unresolved" ? "Needs reconciliation" : s.status === "Active"
                              ? "Open"
                              : s.exitPrice === s.entryPrice
                                ? "Flat"
                                : s.status === "Sold"
                                  ? "Closed"
                                  : transactionStatusLabel(s.status)}
                          </Badge>
                        </TableCell>
                        {statement && <TableCell>{s.exitPrice ? formatNative(s.exitPrice, s.currency, 2) : "—"}</TableCell>}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              {hasTemplateErrors && (
                <label className="flex items-start gap-2 text-xs text-muted-foreground">
                  <Checkbox
                    checked={partialConfirmed}
                    onCheckedChange={(checked) => setPartialConfirmed(checked === true)}
                    aria-label="Confirm partial import of unrelated valid tickers"
                  />
                  <span>
                    Import only the {preview.length} valid row{preview.length === 1 ? "" : "s"} from unrelated tickers and skip blocked ticker{blockedTickers.length === 1 ? "" : "s"} ({blockedTickers.join(", ")}).
                  </span>
                </label>
              )}
              {error && <p role="alert">{error}</p>}
              {saving && <p role="status">Saving…</p>}
              <Button disabled={saving || !canImport} onClick={handleImport} className="w-full gap-2">
                <CheckCircle2 className="h-4 w-4" /> Import {preview.length} Trade{preview.length > 1 ? "s" : ""}
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ImportTradesDialog;
