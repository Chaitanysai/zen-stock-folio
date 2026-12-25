import type { PortfolioStock } from "../../data/sampleData";
import type { EvidenceLedger } from "../data/snapshotTypes";
import { economicLink, type ObservationBlock } from "./headerClassification";
import { effectiveQuantity, exclusionReasons, positionView, reconcileLots } from "./positions";
import { classifyTransactionStatus, isClosedPosition, isOpenPosition, transactionStatusLabel } from "./transactionContract";
import { isCostKnown, isValidPrice, portfolioTotals, rateFor, realisedPnlInr, saleEconomics } from "./valuation";
import { rowRef } from "./rowRef";

export function nativeAmounts(stock:PortfolioStock, units=stock.quantity){
  const price=isOpenPosition(stock)?stock.broker?.priceKnown===false?null:stock.cmp:
    isClosedPosition(stock)?stock.exitPrice:null;
  const cost=isCostKnown(stock)?stock.entryPrice*units:null;
  const value=isValidPrice(price)?price*units:null;
  return {cost,value,pnl:cost===null||value===null?null:value-cost};
}

function indexEvidence(ledger?:EvidenceLedger) {
  const references=new Map<string,string[]>();
  const reports=new Map<string,Set<number>>();
  const quarantine:{source:string;broker:string;sheet:string;row:number;fields:string;reason:string}[]=[];
  for(const statement of ledger?.statements??[]){
    const blocks:ObservationBlock[]=JSON.parse(statement.payload);
    for(const block of blocks){
      for(const row of block.rows){
        const ref=JSON.stringify([statement.id,block.sheet,block.header,row.number]);
        if(statement.route==="quarantine"){
          quarantine.push({source:statement.id,broker:statement.broker,sheet:block.sheet,row:row.number,
            fields:JSON.stringify(block.columns.map((c,i)=>[c.raw,row.values[i]])),reason:row.errors.join(" ")});
          continue;
        }
        for(const k of row.links??[]){
          if(row.reported!=null)reports.set(k,(reports.get(k)??new Set()).add(row.reported));
          const refs=references.get(k)??[];
          refs.push(ref);
          references.set(k,refs);
        }
      }
    }
  }
  return {references,quarantine,reports};
}

export type CountedModel=ReturnType<typeof project>;
export type CountedRow=CountedModel["rows"][number];

// Keep source order for edit references. Decisions use scoped evidence, never
// array order or import time. No component performs another lot allocation.
export function project(stocks:PortfolioStock[],usdInr:number|null,ledger?:EvidenceLedger,excluded?:ReadonlyMap<string,string>){
  const reconciliation=reconcileLots(stocks);
  const {references,quarantine,reports}=indexEvidence(ledger);
  const allowed=new Set([...reconciliation.activeIndexes,...reconciliation.closedIndexes]);
  const issues=new Map(reconciliation.issues.map(issue=>[issue.index,issue]));
  const exclusions=new Map<string,string>();
  const rows=stocks.map((stock,index)=>{
    const issue=issues.get(index);
    const ref=issue||excluded?.size?rowRef(stocks,index):"";
    const exclusion=excluded?.get(ref)??(issue&&!issue.historyOnly?exclusionReasons[issue.kind]:undefined);
    if(exclusion)exclusions.set(ref,exclusion);
    const counted=!exclusion&&allowed.has(index);
    const statusInfo=classifyTransactionStatus(stock.status);
    const isClosed=isClosedPosition(stock);
    const active=counted&&isOpenPosition(stock);
    const quantity=active?effectiveQuantity(reconciliation,index,stock):0;
    const partial=active&&quantity!==stock.quantity;
    const effective=positionView(stock,active?quantity:stock.quantity);
    const unresolved=!counted&&issue&&exclusionReasons[issue.kind]?.startsWith("Needs reconciliation");
    const status=!statusInfo.ok?transactionStatusLabel(stock.status)
      :partial?"Partially closed":issue?.kind==="superseded"?"Fully closed"
      :unresolved?"Needs reconciliation":!counted?"Excluded":active?"Active":isClosed?"Historical sale":"Invalid status";
    const reason=issue?.kind==="summary-corroborated"?exclusionReasons[issue.kind]
      :stock.statementBasis==="summary-open-unresolved"?stock.reconciliationReason??exclusion
      :partial?"Only the remaining quantity contributes to open value"
      :issue?.historyOnly?exclusionReasons[issue.kind]:exclusion;
    const original=nativeAmounts(stock),amounts=nativeAmounts(effective);
    const broker=stock.source??"manual",instrument=stock.isin??stock.ticker;
    const link=economicLink(stock);
    const evidenceRefs=references.get(link)??[];
    const rate=rateFor(stock,usdInr);
    const closedQuantity=active?stock.quantity-quantity:issue?.kind==="superseded"||isClosed&&counted?stock.quantity:0;
    const unresolvedQuantity=unresolved||!statusInfo.ok?stock.quantity:0;
    const claims=new Set(reports.get(link));
    if(stock.statementPnl!=null)claims.add(stock.statementPnl);
    const reportedValues=[...claims].sort((a,b)=>a-b);
    const reportedRealisedPnl=reportedValues.length===1?reportedValues[0]:null;
    const validation=saleEconomics({...stock,statementPnl:reportedRealisedPnl??undefined});
    if(reportedValues.length>1)validation.pnlValidation="MATERIAL_DIFFERENCE";
    return {stock,index,broker,instrument,evidenceRefs,original,effective,amounts,active,counted,validation,reportedValues,
      originalQuantity:stock.quantity,effectiveQuantity:quantity,confirmedQuantity:quantity,closedQuantity,unresolvedQuantity,
      acquisitionCost:counted?amounts.cost:null,marketValue:active?amounts.value:null,
      openValueInr:active&&amounts.value!==null&&isValidPrice(rate)?amounts.value*rate:null,
      saleProceeds:isClosed&&counted?amounts.value:null,reportedRealisedPnl,
      calculatedRealisedPnl:counted?validation.calculatedPnl:null,unrealisedPnl:active?amounts.pnl:null,
      reconciliationStatus:status,exclusion:reason??"",complete:counted&&amounts.pnl!==null,
      provenance:partial?"remaining linked units":stock.statementBasis??"position",
      inclusion:partial?"Partial":!counted?"No":active?"Yes":isClosed?"Historical":"No",
      quantities:{"Original Quantity":stock.quantity,"Effective Counted Quantity":quantity,
        "Closed Quantity":active||closedQuantity?closedQuantity:"","Unresolved Quantity":unresolvedQuantity,
        "Reconciliation Status":status}};
  });
  const counted=rows.filter(r=>r.counted).map(r=>r.effective);
  const active=rows.filter(r=>r.active).map(r=>r.effective);
  const closed=rows.filter(r=>r.counted&&isClosedPosition(r.stock)).map(r=>r.stock);
  const pricedSales=closed.filter(s=>realisedPnlInr(s,usdInr)!==null);
  const realised=pricedSales.reduce((sum,s)=>sum+(realisedPnlInr(s,usdInr)??0),0);
  const totals=portfolioTotals(active.map(stock=>({stock,cmp:stock.cmp})),usdInr);
  return {rows,active,closed,counted,reconciliation,exclusions,totals,pricedSales,realised,quarantine};
}
