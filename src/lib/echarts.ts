import * as echarts from "echarts/core";
import { LineChart, ScatterChart } from "echarts/charts";
import {
    AxisPointerComponent,
    GridComponent,
    LegendComponent,
    MarkLineComponent,
    TooltipComponent,
} from "echarts/components";
import { SVGRenderer } from "echarts/renderers";
import type { LineSeriesOption, ScatterSeriesOption } from "echarts/charts";
import type {
    AxisPointerComponentOption,
    GridComponentOption,
    LegendComponentOption,
    MarkLineComponentOption,
    TooltipComponentOption,
} from "echarts/components";
import type { ComposeOption } from "echarts/core";

echarts.use([
    LineChart,
    ScatterChart,
    GridComponent,
    TooltipComponent,
    LegendComponent,
    MarkLineComponent,
    AxisPointerComponent,
    SVGRenderer,
]);

export type ECOption = ComposeOption<
    | LineSeriesOption
    | ScatterSeriesOption
    | GridComponentOption
    | TooltipComponentOption
    | LegendComponentOption
    | MarkLineComponentOption
    | AxisPointerComponentOption
>;

export { echarts };
