import type { EvidenceLedger, StatementEvidence } from "../data/snapshotTypes";
import type { StatementLot, StatementParseResult } from "../statementImport";
import type { PortfolioStock } from "../../data/sampleData";
import { inspectHeaders, type CanonicalField } from "./headerSchema";

type Cell = string | number | boolean | null;
export type Observation = {
  number:number;
  values:Cell[];
  kind:"BUY"|"SELL"|"SUMMARY"|"BALANCE"|"UNKNOWN"|"AGGREGATE";
  errors:string[];
  links?:string[];
  reported?:number;
};
export type ObservationBlock = {
  sheet:string;
  header:number;
  columns:{raw:string;key:string;field:CanonicalField|null;meaning:string;index:number}[];
  rows:Observation[];
};
export type SourceSheet = {name:string;matrix:unknown[][]};

// Not a deduplication key. Link a physical source row to the economics it
// supplied, including fill identity but excluding live quotes and import time.
export const economicLink=(r:PortfolioStock)=>JSON.stringify([
  r.source??"manual",r.market??"NSE",r.isin||r.ticker,r.quantity,r.entryPrice,
  r.entryDate||null,r.exitPrice,r.exitDate||null,r.executionId,r.tradeId,r.transactionId,
  r.statementBasis,r.lotId,r.parentLotId,
]);

export class EvidenceConflictError extends Error {
  readonly code = "evidence_conflict" as const;
  constructor(message: string) {
    super(message);
    this.name = "EvidenceConflictError";
  }
}

export type AppendStatementResult =
  | { ok: true; ledger: EvidenceLedger }
  | { ok: false; code: "evidence_conflict"; error: string };

const sameOptionalNumber = (a: number | undefined, b: number | undefined): boolean =>
  (a ?? null) === (b ?? null);

export function tryAppendStatement(
  ledger: EvidenceLedger | undefined,
  item: StatementEvidence,
): AppendStatementResult {
  const statements = ledger?.statements ?? [];
  const found = statements.find((v) => v.id === item.id);
  if (found && ledger) {
    if (found.payload !== item.payload) {
      return {
        ok: false,
        code: "evidence_conflict",
        error: "Conflicting source evidence for this statement. Reimport the original file.",
      };
    }
    if (
      found.broker !== item.broker ||
      found.venue !== item.venue ||
      found.route !== item.route ||
      !sameOptionalNumber(found.charges, item.charges) ||
      !sameOptionalNumber(found.adjustments, item.adjustments)
    ) {
      return {
        ok: false,
        code: "evidence_conflict",
        error: "Conflicting statement charges, adjustments, or source metadata. Nothing was replaced.",
      };
    }
    return { ok: true, ledger };
  }
  return {
    ok: true,
    ledger: { version: 1, statements: [...statements, item].sort((a, b) => a.id.localeCompare(b.id)) },
  };
}

export function appendStatement(ledger:EvidenceLedger|undefined, item:StatementEvidence):EvidenceLedger {
  const result = tryAppendStatement(ledger, item);
  if ("error" in result) throw new EvidenceConflictError(result.error);
  return result.ledger;
}

// Never retain file names, account banners, credentials or unrelated metadata.
// File hash + route + broker + venue identifies a statement; sheet/header/row
// additionally identify a physical observation, independent of lot identity.
export function captureStatement(
  digest:string, sheets:SourceSheet[], report:StatementParseResult|undefined,
  broker:string, venue:string, route:StatementEvidence["route"], reasons:string[],
  admitted?:Map<StatementLot,PortfolioStock>,template?:Map<number,PortfolioStock>,
  preview:PortfolioStock[]=[],
):StatementEvidence {
  const blocks:ObservationBlock[]=[];
  sheets.forEach(({name,matrix},index)=>{
    const sheet=report?.sourceSheets?.find(v=>v.sheetIndex===index);
    const starts=sheet?.blocks.map(b=>b.headerRowNumber-1) ?? [matrix.findIndex(r=>r.some(v=>String(v??"").trim()))];
    for(const [i,start] of starts.entries()){
      if(start<0) continue;
      const schema=inspectHeaders(matrix[start]);
      const columns=schema.columns.filter(c=>
        !/password|secret|token|api ?key|account ?number|client ?id/i.test(c.key) &&
        (route==="quarantine" ? c.header.trim()!=="" : c.meaning!=="metadata" && c.field!=="remark"))
        .map(c=>({raw:c.header,key:c.key,index:c.index,field:c.field??null,meaning:c.meaning}));
      if(!columns.length) continue;
      const rows:Observation[]=[];
      const table=sheet?.blocks[i];
      const lots=new Map(table?.lots.map(l=>[l.rowNumber,l]));
      const byRow=new Map<number,PortfolioStock[]>();
      for(const lot of table?.lots??[]){
        const stock=admitted?.get(lot);
        if(stock&&lot.rowNumber)byRow.set(lot.rowNumber,[...(byRow.get(lot.rowNumber)??[]),stock]);
      }
      const exclusions=new Map(table?.exclusions.map(v=>[v.rowNumber,v.detail]));
      for(let r=start+1;r<(starts[i+1]??matrix.length);r++){
        const values=columns.map(c=>{
          const v=matrix[r]?.[c.index];
          return v==null?null:typeof v==="object"?String(v):v as Cell;
        });
        if(!values.some(v=>v!==null&&v!=="")) continue;
        const number=r+1, lot=lots.get(number), error=exclusions.get(number);
        const errors=route==="quarantine"?reasons:error?[error]:[];
        const kind=errors.length?"UNKNOWN":/scrip level/i.test(name)?"SUMMARY":
          lot?.aggregate?"AGGREGATE":lot?.balance?"BALANCE":lot?.closed?"SELL":lot?"BUY":
          route==="template"?(columns.some((c,j)=>c.field==="sellPrice"&&values[j])?"SELL":"BUY"):"UNKNOWN";
        const manual=template?.get(number);
        const linked=byRow.get(number)??(manual&&preview.includes(manual)?[manual]:[]);
        if(kind==="SUMMARY")linked.push(...preview.filter(r=>r.statementBasis==="summary-open-unresolved"&&r.statementRow===number));
        rows.push({number,values,kind,errors,...(linked.length&&{links:linked.map(economicLink)}),
          ...(lot?.realizedPnl!=null&&{reported:lot.realizedPnl})});
      }
      if (rows.length > 0) blocks.push({sheet:name,header:start+1,columns,rows});
    }
  });
  return {id:JSON.stringify([digest,broker,venue,route]),broker,venue,route,payload:JSON.stringify(blocks),
    ...(report?.charges!=null?{charges:report.charges}:{}),
    ...(report?.adjustments!=null?{adjustments:report.adjustments}:{})};
}
