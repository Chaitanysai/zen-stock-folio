# Two independent failures with one design weakness

E01 survives with correctly mapped headers. Flipping a single stored sale control changes the counted result without changing a column. E04 occurs with an empty ledger before any duplicate exists. A single deduplication change cannot repair both.

Both routes pass through shared header inspection, PortfolioStock, admission, snapshot persistence and lot reconciliation. The model allows an apparently valid economic row after decision-critical source information disappears. In E01 the evidence existed and was dropped during merging. In E04 the header never acquired canonical meaning. Separate parser branches have different rejection conditions despite a shared vocabulary. Snapshot overlap is specific to E01. The compact direction gap is independent of broker and order.

Require traceable classification before admission and lossless scoped evidence merging thereafter. Keep identity, directional validation and economic projection distinct. A single source of counted quantities can limit downstream drift but cannot recover missing evidence.
