import { useDocumentTextSize } from '@src/shared/accessibility/useDocumentTextSize';
import { useDocumentTheme } from '@src/shared/theme/useDocumentTheme';
import ReactEChartsCore from 'echarts-for-react/esm/core';
import { LineChart } from 'echarts/charts';
import { GridComponent, MarkAreaComponent, MarkLineComponent, TooltipComponent } from 'echarts/components';
import * as echarts from 'echarts/core';
import { SVGRenderer } from 'echarts/renderers';
import type { PeriodBand } from '@src/features/adherence/application/periodBands';
import type { TrendLine } from '../../application/buildTrendLines';
import { trendChartOption } from './trendChartOption';

// Import theo mô-đun (tree-shaking, Tech spec §2): Line + Grid + Tooltip + MarkArea + SVG renderer.
echarts.use([LineChart, GridComponent, TooltipComponent, MarkAreaComponent, MarkLineComponent, SVGRenderer]);

type Props = { lines: TrendLine[]; range: { from: string; to: string }; bands: PeriodBand[] };

// Tệp này được nạp lười (React.lazy) nên ECharts nằm ở chunk riêng, chỉ tải khi đủ ≥ 4 điểm.
export function MeasurementTrendChart({ lines, range, bands }: Props) {
  useDocumentTheme();
  useDocumentTextSize();
  const animate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return (
    <ReactEChartsCore
      echarts={echarts}
      option={trendChartOption(lines, range, animate, bands)}
      notMerge
      style={{ height: '100%', width: '100%' }}
      opts={{ renderer: 'svg' }}
    />
  );
}
