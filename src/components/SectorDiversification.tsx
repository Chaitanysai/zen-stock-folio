import { getSectorAllocation, PortfolioStock } from "@/data/sampleData";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { PieChart as PieChartIcon } from "lucide-react";
import { buildSectorSegments, CONCENTRATION_PCT, isConcentrated, type SectorMeterSegment } from "@/lib/portfolio/sectorMeter";
import { formatInr } from "@/lib/portfolio/display";

const SectorTip = ({ active, payload }: { active?: boolean; payload?: { payload?: SectorMeterSegment }[] }) => {
  const seg = active ? payload?.[0]?.payload : undefined;
  if (!seg) return null;
  return (
    <div className="c2-tip">
      <p className="c2-tip-title">{seg.label}</p>
      <p className="c2-tip-value">{formatInr(seg.value)}</p>
      <p className="c2-tip-sub">{seg.pct.toFixed(1)}% of invested cost</p>
    </div>
  );
};

interface SectorDiversificationProps {
  stocks: PortfolioStock[];
}

const SectorDiversification = ({ stocks }: SectorDiversificationProps) => {
  const sectorData = getSectorAllocation(stocks);

  if (sectorData.length === 0) {
    return (
      <div className="glass-card">
        <div className="zf-empty-state">
          <div className="zf-empty-icon" aria-hidden="true"><PieChartIcon /></div>
          <h3 className="zf-empty-title">No active positions for sector analysis</h3>
          <p className="zf-empty-body">
            Once you hold open positions, their invested value is grouped by sector here.
          </p>
        </div>
      </div>
    );
  }

  const segments = buildSectorSegments(sectorData);
  const top = sectorData.find((s) => s.sector !== "Other") ?? sectorData[0];
  const concentrated = isConcentrated(sectorData);

  return (
    <section className="zf-card c2-sector" aria-labelledby="c2-sector-title">
      <div className="zf-card-head">
        <div>
          <h2 className="zf-card-title" id="c2-sector-title">Sector diversification</h2>
          <p className="c2-caption">Active equity by invested cost</p>
        </div>
        <div className="c2-sector-top">
          <b>{top.sector}</b>
          <span>top sector · {top.percentage.toFixed(1)}%</span>
        </div>
      </div>

      {concentrated && (
        <p className="c2-sector-warn" role="status">
          <b>Concentrated.</b> {top.sector} holds {top.percentage.toFixed(1)}% of invested cost, at or above the {CONCENTRATION_PCT}% threshold.
        </p>
      )}

      <div className="c2-sector-meter" aria-hidden="true">
        {segments.map((seg) => (
          <span key={seg.id} style={{ flexGrow: seg.pct, background: seg.color }} title={`${seg.label} ${seg.pct.toFixed(1)}%`} />
        ))}
      </div>

      <div className="c2-sector-body">
        <div className="c2-sector-donut" aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={segments} dataKey="value" nameKey="label" outerRadius="96%" innerRadius="60%" paddingAngle={segments.length > 1 ? 1.5 : 0} stroke="hsl(var(--card))" strokeWidth={2} isAnimationActive={false}>
                {segments.map((seg) => <Cell key={seg.id} fill={seg.color} />)}
              </Pie>
              <Tooltip content={<SectorTip />} isAnimationActive={false} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <table className="c2-sector-legend">
          <caption className="sr-only">Sector share of invested cost</caption>
          <thead className="sr-only"><tr><th scope="col">Sector</th><th scope="col">Invested</th><th scope="col">Share</th></tr></thead>
          <tbody>
            {segments.map((seg) => (
              <tr key={seg.id}>
                <th scope="row"><i style={{ background: seg.color }} aria-hidden="true" />{seg.label}</th>
                <td>{formatInr(seg.value)}</td>
                <td>{seg.pct.toFixed(1)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

export default SectorDiversification;
