// lib/charting.js
// Enhanced charting engine with 17+ chart types

export const SUPPORTED_CHART_TYPES = [
  "bar",
  "line",
  "area",
  "pie",
  "donut",
  "table",
  "kpi",
  "gauge",
  "stacked_bar",
  "stacked_area",
  "scatter",
  "bubble",
  "radar",
  "funnel",
  "treemap",
  "sunburst",
  "heatmap",
  "bar_line",
  "map",
  "calendar",
  "gantt",
];

// Human-readable labels for chart types (no emojis)
export const CHART_TYPE_LABELS = {
  bar: "Bar Chart",
  line: "Line Chart",
  area: "Area Chart",
  pie: "Pie Chart",
  donut: "Donut Chart",
  table: "Data Table",
  kpi: "KPI Card",
  gauge: "Gauge",
  stacked_bar: "Stacked Bar",
  stacked_area: "Stacked Area",
  scatter: "Scatter Plot",
  bubble: "Bubble Chart",
  radar: "Radar Chart",
  funnel: "Funnel Chart",
  treemap: "Treemap",
  sunburst: "Sunburst",
  heatmap: "Heatmap",
  bar_line: "Bar + Line",
  map: "Geo Map",
  calendar: "Calendar Heatmap",
  gantt: "Gantt Chart",
};

// Professional SVG icons for chart types
export const CHART_TYPE_ICONS = {
  bar: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="12" width="4" height="9" rx="1" fill="var(--accent-blue)" stroke="none" opacity="0.9"/>
      <rect x="10" y="6" width="4" height="15" rx="1" fill="var(--accent-green)" stroke="none" opacity="0.9"/>
      <rect x="17" y="9" width="4" height="12" rx="1" fill="var(--accent-purple)" stroke="none" opacity="0.9"/>
    </svg>
  ),
  line: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3,17 8,11 13,15 21,5" stroke="var(--accent-blue)"/>
      <circle cx="3" cy="17" r="1.5" fill="var(--accent-blue)" stroke="none"/>
      <circle cx="8" cy="11" r="1.5" fill="var(--accent-blue)" stroke="none"/>
      <circle cx="13" cy="15" r="1.5" fill="var(--accent-blue)" stroke="none"/>
      <circle cx="21" cy="5" r="1.5" fill="var(--accent-blue)" stroke="none"/>
    </svg>
  ),
  area: (
    <svg viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3,20 L3,15 Q8,8 12,12 T21,6 L21,20 Z" fill="var(--accent-blue)" opacity="0.3" stroke="none"/>
      <path d="M3,15 Q8,8 12,12 T21,6" stroke="var(--accent-blue)" fill="none"/>
    </svg>
  ),
  pie: (
    <svg viewBox="0 0 24 24" fill="none">
      <path d="M12,2 A10,10 0 0,1 22,12 L12,12 Z" fill="var(--accent-blue)" stroke="none"/>
      <path d="M22,12 A10,10 0 0,1 6.27,19.73 L12,12 Z" fill="var(--accent-green)" stroke="none"/>
      <path d="M6.27,19.73 A10,10 0 0,1 12,2 L12,12 Z" fill="var(--accent-amber)" stroke="none"/>
    </svg>
  ),
  donut: (
    <svg viewBox="0 0 24 24" fill="none">
      <path d="M12,2 A10,10 0 0,1 22,12 L16,12 A4,4 0 0,0 12,8 Z" fill="var(--accent-blue)" stroke="none"/>
      <path d="M22,12 A10,10 0 0,1 6.27,19.73 L9,14.54 A4,4 0 0,0 16,12 Z" fill="var(--accent-green)" stroke="none"/>
      <path d="M6.27,19.73 A10,10 0 0,1 12,2 L12,8 A4,4 0 0,0 9,14.54 Z" fill="var(--accent-amber)" stroke="none"/>
    </svg>
  ),
  table: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" stroke="var(--text-secondary)"/>
      <line x1="3" y1="9" x2="21" y2="9" stroke="var(--text-secondary)"/>
      <line x1="3" y1="15" x2="21" y2="15" stroke="var(--text-secondary)"/>
      <line x1="9" y1="3" x2="9" y2="21" stroke="var(--text-secondary)"/>
      <line x1="15" y1="3" x2="15" y2="21" stroke="var(--text-secondary)"/>
    </svg>
  ),
  kpi: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" stroke="var(--accent-blue)" strokeWidth="2"/>
      <path d="M12,7 L12,12 L16,14" stroke="var(--accent-blue)" strokeWidth="2"/>
      <circle cx="12" cy="12" r="2" fill="var(--accent-red)" stroke="none"/>
    </svg>
  ),
  gauge: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M4,18 A9,9 0 1,1 20,18" stroke="var(--text-tertiary)" strokeWidth="2" fill="none"/>
      <path d="M4,18 A9,9 0 0,1 12,3" stroke="var(--accent-green)" strokeWidth="2.5" fill="none"/>
      <line x1="12" y1="18" x2="12" y2="10" stroke="var(--accent-red)" strokeWidth="2" strokeLinecap="round"/>
      <circle cx="12" cy="18" r="2" fill="var(--text-secondary)" stroke="none"/>
    </svg>
  ),
  stacked_bar: (
    <svg viewBox="0 0 24 24" fill="none">
      <rect x="3" y="14" width="4" height="7" rx="0.5" fill="var(--accent-blue)" stroke="none"/>
      <rect x="3" y="9" width="4" height="5" rx="0.5" fill="var(--accent-green)" stroke="none"/>
      <rect x="10" y="10" width="4" height="11" rx="0.5" fill="var(--accent-blue)" stroke="none"/>
      <rect x="10" y="4" width="4" height="6" rx="0.5" fill="var(--accent-green)" stroke="none"/>
      <rect x="17" y="12" width="4" height="9" rx="0.5" fill="var(--accent-blue)" stroke="none"/>
      <rect x="17" y="6" width="4" height="6" rx="0.5" fill="var(--accent-green)" stroke="none"/>
    </svg>
  ),
  stacked_area: (
    <svg viewBox="0 0 24 24" fill="none">
      <path d="M3,20 L3,14 Q7,10 12,12 T21,8 L21,20 Z" fill="var(--accent-blue)" opacity="0.6" stroke="none"/>
      <path d="M3,20 L3,17 Q7,14 12,15 T21,12 L21,20 Z" fill="var(--accent-green)" opacity="0.6" stroke="none"/>
    </svg>
  ),
  scatter: (
    <svg viewBox="0 0 24 24" fill="none">
      <circle cx="5" cy="16" r="2" fill="var(--accent-blue)"/>
      <circle cx="8" cy="10" r="2" fill="var(--accent-blue)"/>
      <circle cx="12" cy="14" r="2" fill="var(--accent-blue)"/>
      <circle cx="15" cy="8" r="2" fill="var(--accent-blue)"/>
      <circle cx="19" cy="6" r="2" fill="var(--accent-blue)"/>
      <circle cx="17" cy="12" r="2" fill="var(--accent-blue)"/>
      <circle cx="10" cy="18" r="2" fill="var(--accent-blue)"/>
    </svg>
  ),
  bubble: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      {/* Axes */}
      <path d="M3 3v18h18" stroke="var(--text-tertiary)" strokeWidth="1"/>
      {/* Bubbles with varying sizes */}
      <circle cx="7" cy="14" r="2.5" fill="var(--accent-blue)" stroke="none" opacity="0.8"/>
      <circle cx="11" cy="8" r="4" fill="var(--accent-green)" stroke="none" opacity="0.8"/>
      <circle cx="16" cy="12" r="3" fill="var(--accent-purple)" stroke="none" opacity="0.8"/>
      <circle cx="19" cy="6" r="2" fill="var(--accent-amber)" stroke="none" opacity="0.8"/>
    </svg>
  ),
  radar: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
      <polygon points="12,2 22,9 19,20 5,20 2,9" fill="none" stroke="var(--text-tertiary)" strokeWidth="1"/>
      <polygon points="12,6 18,10 16,17 8,17 6,10" fill="none" stroke="var(--text-tertiary)" strokeWidth="1"/>
      <polygon points="12,4 20,9.5 17.5,18.5 6.5,18.5 4,9.5" fill="var(--accent-blue)" opacity="0.3" stroke="var(--accent-blue)" strokeWidth="1.5"/>
      <line x1="12" y1="2" x2="12" y2="12" stroke="var(--text-tertiary)" strokeWidth="0.5"/>
      <line x1="22" y1="9" x2="12" y2="12" stroke="var(--text-tertiary)" strokeWidth="0.5"/>
      <line x1="19" y1="20" x2="12" y2="12" stroke="var(--text-tertiary)" strokeWidth="0.5"/>
      <line x1="5" y1="20" x2="12" y2="12" stroke="var(--text-tertiary)" strokeWidth="0.5"/>
      <line x1="2" y1="9" x2="12" y2="12" stroke="var(--text-tertiary)" strokeWidth="0.5"/>
    </svg>
  ),
  funnel: (
    <svg viewBox="0 0 24 24" fill="none">
      <path d="M2,4 L22,4 L22,6 L2,6 Z" fill="var(--accent-blue)" stroke="none"/>
      <path d="M4,8 L20,8 L20,10 L4,10 Z" fill="var(--accent-green)" stroke="none"/>
      <path d="M6,12 L18,12 L18,14 L6,14 Z" fill="var(--accent-amber)" stroke="none"/>
      <path d="M8,16 L16,16 L16,18 L8,18 Z" fill="var(--accent-purple)" stroke="none"/>
      <path d="M10,20 L14,20 L14,22 L10,22 Z" fill="var(--accent-red)" stroke="none"/>
    </svg>
  ),
  treemap: (
    <svg viewBox="0 0 24 24" fill="none">
      <rect x="2" y="2" width="10" height="12" rx="1" fill="var(--accent-blue)" stroke="none"/>
      <rect x="14" y="2" width="8" height="6" rx="1" fill="var(--accent-green)" stroke="none"/>
      <rect x="14" y="10" width="8" height="4" rx="1" fill="var(--accent-amber)" stroke="none"/>
      <rect x="2" y="16" width="6" height="6" rx="1" fill="var(--accent-purple)" stroke="none"/>
      <rect x="10" y="16" width="12" height="6" rx="1" fill="var(--accent-red)" opacity="0.7" stroke="none"/>
    </svg>
  ),
  sunburst: (
    <svg viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="3" fill="var(--accent-amber)" stroke="none"/>
      <path d="M12,9 A3,3 0 0,1 15,12 L19,12 A7,7 0 0,0 12,5 Z" fill="var(--accent-blue)" stroke="none"/>
      <path d="M15,12 A3,3 0 0,1 12,15 L12,19 A7,7 0 0,0 19,12 Z" fill="var(--accent-green)" stroke="none"/>
      <path d="M12,15 A3,3 0 0,1 9,12 L5,12 A7,7 0 0,0 12,19 Z" fill="var(--accent-purple)" stroke="none"/>
      <path d="M9,12 A3,3 0 0,1 12,9 L12,5 A7,7 0 0,0 5,12 Z" fill="var(--accent-red)" opacity="0.7" stroke="none"/>
    </svg>
  ),
  heatmap: (
    <svg viewBox="0 0 24 24" fill="none">
      <rect x="2" y="2" width="5" height="5" rx="0.5" fill="var(--accent-blue)" opacity="0.3" stroke="none"/>
      <rect x="9" y="2" width="5" height="5" rx="0.5" fill="var(--accent-blue)" opacity="0.6" stroke="none"/>
      <rect x="16" y="2" width="5" height="5" rx="0.5" fill="var(--accent-blue)" opacity="0.9" stroke="none"/>
      <rect x="2" y="9" width="5" height="5" rx="0.5" fill="var(--accent-blue)" opacity="0.5" stroke="none"/>
      <rect x="9" y="9" width="5" height="5" rx="0.5" fill="var(--accent-blue)" opacity="1" stroke="none"/>
      <rect x="16" y="9" width="5" height="5" rx="0.5" fill="var(--accent-blue)" opacity="0.4" stroke="none"/>
      <rect x="2" y="16" width="5" height="5" rx="0.5" fill="var(--accent-blue)" opacity="0.8" stroke="none"/>
      <rect x="9" y="16" width="5" height="5" rx="0.5" fill="var(--accent-blue)" opacity="0.2" stroke="none"/>
      <rect x="16" y="16" width="5" height="5" rx="0.5" fill="var(--accent-blue)" opacity="0.7" stroke="none"/>
    </svg>
  ),
  bar_line: (
    <svg viewBox="0 0 24 24" fill="none">
      <rect x="3" y="12" width="3" height="9" rx="0.5" fill="var(--accent-blue)" stroke="none"/>
      <rect x="10" y="8" width="3" height="13" rx="0.5" fill="var(--accent-blue)" stroke="none"/>
      <rect x="17" y="10" width="3" height="11" rx="0.5" fill="var(--accent-blue)" stroke="none"/>
      <polyline points="4.5,8 11.5,4 18.5,6" stroke="var(--accent-red)" strokeWidth="2" fill="none" strokeLinecap="round"/>
      <circle cx="4.5" cy="8" r="1.5" fill="var(--accent-red)" stroke="none"/>
      <circle cx="11.5" cy="4" r="1.5" fill="var(--accent-red)" stroke="none"/>
      <circle cx="18.5" cy="6" r="1.5" fill="var(--accent-red)" stroke="none"/>
    </svg>
  ),
  map: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M3,7 L9,5 L15,7 L21,5 L21,17 L15,19 L9,17 L3,19 Z" fill="var(--accent-green)" opacity="0.2" stroke="var(--accent-green)"/>
      <line x1="9" y1="5" x2="9" y2="17" stroke="var(--text-tertiary)"/>
      <line x1="15" y1="7" x2="15" y2="19" stroke="var(--text-tertiary)"/>
      <circle cx="12" cy="10" r="2" fill="var(--accent-red)" stroke="none"/>
      <path d="M12,10 L12,6" stroke="var(--accent-red)" strokeWidth="1.5"/>
    </svg>
  ),
  calendar: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="3" y="4" width="18" height="18" rx="2" stroke="var(--text-secondary)" fill="none"/>
      <line x1="3" y1="9" x2="21" y2="9" stroke="var(--text-secondary)"/>
      <line x1="8" y1="2" x2="8" y2="6" stroke="var(--text-secondary)"/>
      <line x1="16" y1="2" x2="16" y2="6" stroke="var(--text-secondary)"/>
      <rect x="6" y="12" width="3" height="2" rx="0.3" fill="var(--accent-blue)" opacity="0.3" stroke="none"/>
      <rect x="10" y="12" width="3" height="2" rx="0.3" fill="var(--accent-blue)" opacity="0.6" stroke="none"/>
      <rect x="14" y="12" width="3" height="2" rx="0.3" fill="var(--accent-blue)" opacity="0.9" stroke="none"/>
      <rect x="6" y="16" width="3" height="2" rx="0.3" fill="var(--accent-blue)" opacity="0.5" stroke="none"/>
      <rect x="10" y="16" width="3" height="2" rx="0.3" fill="var(--accent-blue)" opacity="0.8" stroke="none"/>
      <rect x="14" y="16" width="3" height="2" rx="0.3" fill="var(--accent-blue)" opacity="0.4" stroke="none"/>
    </svg>
  ),
  gantt: (
    <svg viewBox="0 0 24 24" fill="none">
      <rect x="2" y="4" width="20" height="2" rx="1" fill="var(--text-tertiary)" opacity="0.3" stroke="none"/>
      <rect x="4" y="4" width="8" height="2" rx="1" fill="var(--accent-blue)" stroke="none"/>
      <rect x="2" y="9" width="20" height="2" rx="1" fill="var(--text-tertiary)" opacity="0.3" stroke="none"/>
      <rect x="8" y="9" width="10" height="2" rx="1" fill="var(--accent-green)" stroke="none"/>
      <rect x="2" y="14" width="20" height="2" rx="1" fill="var(--text-tertiary)" opacity="0.3" stroke="none"/>
      <rect x="6" y="14" width="6" height="2" rx="1" fill="var(--accent-amber)" stroke="none"/>
      <rect x="2" y="19" width="20" height="2" rx="1" fill="var(--text-tertiary)" opacity="0.3" stroke="none"/>
      <rect x="10" y="19" width="8" height="2" rx="1" fill="var(--accent-purple)" stroke="none"/>
    </svg>
  ),
};

/**
 * Build an ECharts option from a result (columns + rows).
 *
 * result = {
 *   columns: ["col1", "col2", ...],
 *   rows: [ [val1, val2, ...], [..], ... ]
 * }
 *
 * NOTE: We use generic heuristics:
 *  - first string column = category axis
 *  - numeric columns = series
 */
export function buildChartOption(result, chartType = "bar", config = {}) {
  if (!result || !result.columns || !result.rows || result.rows.length === 0) {
    return null;
  }

  const columns = result.columns;
  const rows = result.rows;

  // Extract styling configuration
  const fontFamily = config.fontFamily || "system-ui, -apple-system, sans-serif";
  const fontSize = config.fontSize || 14;
  const fontColor = config.fontColor || "#e5e7eb";
  const fontWeight = config.fontBold ? "bold" : "normal";
  const fontStyle = config.fontItalic ? "italic" : "normal";
  const textDecoration = config.fontUnderline ? "underline" : "none";
  
  const showLegend = config.showLegend !== false;
  const legendPosition = config.legendPosition || "top";
  const showAxisLabels = config.showAxisLabels !== false;
  const showGrid = config.showGrid !== false;
  const xAxisLabel = config.xAxisLabel || "";
  const yAxisLabel = config.yAxisLabel || "";

  // Helper to create text style object
  const getTextStyle = (overrides = {}) => ({
    fontFamily,
    fontSize,
    color: fontColor,
    fontWeight,
    fontStyle,
    textDecoration,
    ...overrides,
  });

  // Helper to create legend config
  const getLegendConfig = (data) => {
    if (!showLegend) return { show: false };
    
    const positions = {
      top: { top: 10, left: "center", orient: "horizontal" },
      bottom: { bottom: 10, left: "center", orient: "horizontal" },
      left: { left: 10, top: "center", orient: "vertical" },
      right: { right: 10, top: "center", orient: "vertical" },
    };
    
    return {
      data,
      textStyle: getTextStyle(),
      ...positions[legendPosition],
    };
  };

  // Helper to create axis label config
  const getAxisLabelConfig = (name = "") => ({
    show: showAxisLabels,
    ...getTextStyle(),
  });

  // Extract color configuration
  const axisLineColor = config.axisLineColor || "#4b5563";
  const gridLineColor = config.gridLineColor || "#1f2937";
  const chartBackground = config.chartBackground || config.backgroundColor || "transparent";

  // Helper to create axis config
  const getAxisConfig = (type, data, name = "") => ({
    type,
    data: type === "category" ? data : undefined,
    name: name || "",
    nameTextStyle: getTextStyle({ fontSize: fontSize + 2 }),
    axisLabel: getAxisLabelConfig(),
    axisLine: { lineStyle: { color: axisLineColor } },
    splitLine: showGrid ? { lineStyle: { color: gridLineColor } } : { show: false },
  });

  // Identify indices of string/numeric columns
  const stringCols = [];
  const numericCols = [];
  const firstRow = rows[0];

  for (let i = 0; i < firstRow.length; i++) {
    const v = firstRow[i];
    if (typeof v === "string") stringCols.push(i);
    if (typeof v === "number") numericCols.push(i);
  }

  const catIndex = stringCols.length > 0 ? stringCols[0] : 0;
  const catLabel = columns[catIndex];
  const seriesNumericIndices =
    numericCols.length > 0 ? numericCols : [0]; // fallback to col 0

  const categoryData = rows.map((r) => String(r[catIndex]));

  // color override from config_json
  const baseColor = (config && config.color) || "#3b82f6";

  // --------- Helpers for multi-series charts ---------
  function buildMultiSeries(type, stacked = false, asPercent = false) {
    // Use all numeric columns as separate series
    const series = seriesNumericIndices.map((idx) => {
      const name = columns[idx];
      let data = rows.map((r) => Number(r[idx]) || 0);

      if (asPercent) {
        // For 100% stacked, normalize each row
        const rowSums = rows.map((r) =>
          seriesNumericIndices.reduce((sum, j) => sum + (Number(r[j]) || 0), 0)
        );
        data = rows.map((r, rowIndex) => {
          const denom = rowSums[rowIndex] || 1;
          return ((Number(r[idx]) || 0) / denom) * 100;
        });
      }

      // ECharts uses "line" type for area charts, with areaStyle property
      const seriesType = type === "area" ? "line" : type;
      const isArea = type === "area";

      return {
        name,
        type: seriesType,
        data,
        stack: stacked ? "total" : undefined,
        smooth: seriesType === "line" || isArea,
        areaStyle: isArea ? {} : undefined,
      };
    });

    return {
      tooltip: { trigger: "axis" },
      legend: {
        data: series.map((s) => s.name),
        textStyle: { color: config.legendTextColor || fontColor },
      },
      xAxis: {
        type: "category",
        data: categoryData,
        name: catLabel,
        axisLabel: { color: fontColor },
        axisLine: { lineStyle: { color: axisLineColor } },
      },
      yAxis: {
        type: "value",
        axisLabel: {
          color: fontColor,
          formatter: asPercent ? "{value}%" : "{value}",
        },
        axisLine: { lineStyle: { color: axisLineColor } },
        splitLine: { lineStyle: { color: gridLineColor } },
      },
      series,
      grid: {
        top: 40,
        left: 50,
        right: 20,
        bottom: 40,
      },
      backgroundColor: chartBackground,
    };
  }

  // --------- Simple types using first numeric column ---------
  const firstNumericIndex =
    numericCols.length > 0 ? numericCols[0] : seriesNumericIndices[0];
  const firstNumericLabel = columns[firstNumericIndex];
  const firstNumericData = rows.map(
    (r) => Number(r[firstNumericIndex]) || 0
  );

  // table & kpi are rendered outside
  if (chartType === "table" || chartType === "kpi") {
    return null;
  }

  // --------- Gauge ---------
  if (chartType === "gauge") {
    const value = firstNumericData[0] || 0;
    return {
      tooltip: { formatter: "{a}<br/>{b}: {c}" },
      series: [
        {
          name: firstNumericLabel,
          type: "gauge",
          progress: { show: true },
          detail: { valueAnimation: true, formatter: "{value}" },
          data: [{ value, name: firstNumericLabel }],
        },
      ],
      backgroundColor: chartBackground,
    };
  }

  // --------- Pie / Donut ---------
  if (chartType === "pie" || chartType === "donut") {
    const data = rows.map((r) => ({
      name: String(r[catIndex]),
      value: Number(r[firstNumericIndex]) || 0,
    }));

    return {
      tooltip: { trigger: "item" },
      legend: {
        orient: "horizontal",
        bottom: 0,
        textStyle: { color: config.legendTextColor || fontColor },
      },
      series: [
        {
          name: firstNumericLabel,
          type: "pie",
          radius: chartType === "donut" ? ["40%", "70%"] : "65%",
          center: ["50%", "45%"],
          data,
          emphasis: {
            itemStyle: {
              shadowBlur: 10,
              shadowOffsetX: 0,
              shadowColor: "rgba(0, 0, 0, 0.5)",
            },
          },
        },
      ],
      backgroundColor: chartBackground,
    };
  }

  // --------- Stacked bar / stacked area / 100% stacked bar ---------
  if (chartType === "stacked_bar") {
    return buildMultiSeries("bar", true, false);
  }

  if (chartType === "stacked_area") {
    return buildMultiSeries("area", true, false);
  }

  if (chartType === "stacked_bar_100") {
    // Note: you can add this to SUPPORTED_CHART_TYPES if you want.
    return buildMultiSeries("bar", true, true);
  }

  // --------- Area (single or multi-series) ---------
  if (chartType === "area") {
    if (seriesNumericIndices.length > 1) {
      return buildMultiSeries("area", false, false);
    }

    // Single-series area
    return {
      tooltip: { trigger: "axis" },
      xAxis: {
        type: "category",
        data: categoryData,
        name: catLabel,
        axisLabel: { color: fontColor },
        axisLine: { lineStyle: { color: axisLineColor } },
      },
      yAxis: {
        type: "value",
        axisLabel: { color: fontColor },
        axisLine: { lineStyle: { color: axisLineColor } },
        splitLine: { lineStyle: { color: gridLineColor } },
      },
      series: [
        {
          type: "line",
          data: firstNumericData,
          areaStyle: {},
          smooth: true,
          itemStyle: { color: baseColor },
        },
      ],
      grid: {
        top: 40,
        left: 50,
        right: 20,
        bottom: 40,
      },
      backgroundColor: chartBackground,
    };
  }

  // --------- Scatter ---------
  if (chartType === "scatter") {
    // use first two numeric columns as x / y if available
    const xIdx =
      numericCols.length > 1 ? numericCols[0] : firstNumericIndex;
    const yIdx =
      numericCols.length > 1 ? numericCols[1] : firstNumericIndex;

    const scatterData = rows.map((r) => [
      Number(r[xIdx]) || 0,
      Number(r[yIdx]) || 0,
    ]);

    return {
      tooltip: {
        trigger: "item",
        formatter: (p) =>
          `${columns[xIdx]}: ${p.value[0]}<br/>${columns[yIdx]}: ${p.value[1]}`,
      },
      xAxis: {
        type: "value",
        name: columns[xIdx],
        axisLabel: { color: fontColor },
        axisLine: { lineStyle: { color: axisLineColor } },
        splitLine: { lineStyle: { color: gridLineColor } },
      },
      yAxis: {
        type: "value",
        name: columns[yIdx],
        axisLabel: { color: fontColor },
        axisLine: { lineStyle: { color: axisLineColor } },
        splitLine: { lineStyle: { color: gridLineColor } },
      },
      series: [
        {
          type: "scatter",
          data: scatterData,
          itemStyle: { color: baseColor },
        },
      ],
      backgroundColor: chartBackground,
    };
  }

  // --------- Bubble Chart ---------
  // X-axis: Categories (first string column)
  // Y-axis: First numeric column
  // Bubble size: Second numeric column
  // Example: Stadium (category) vs Attendance (Y) vs Revenue (size)
  if (chartType === "bubble") {
    // Need at least 2 numeric columns for Y-value and bubble size
    if (numericCols.length < 2) {
      // Fallback to scatter if only 1 numeric column
      const scatterData = rows.map((r, idx) => [
        idx,
        Number(r[firstNumericIndex]) || 0,
      ]);
      return {
        title: {
          text: "Bubble Chart requires 2+ numeric columns",
          subtext: "Add another numeric column for bubble size",
          left: "center",
          textStyle: { color: "#e5e7eb", fontSize: 14 },
          subtextStyle: { color: "#facc15" },
        },
        tooltip: { trigger: "item" },
        xAxis: { type: "category", data: categoryData, axisLabel: { color: "#e5e7eb" } },
        yAxis: { type: "value", axisLabel: { color: "#e5e7eb" } },
        series: [{ type: "scatter", data: scatterData }],
        backgroundColor: chartBackground,
      };
    }

    // Y-axis value (first numeric column)
    const yIdx = numericCols[0];
    // Bubble size (second numeric column)
    const sizeIdx = numericCols[1];
    // Optional: third numeric for color intensity
    const colorIdx = numericCols.length > 2 ? numericCols[2] : null;

    const yLabel = columns[yIdx];
    const sizeLabel = columns[sizeIdx];
    const colorLabel = colorIdx !== null ? columns[colorIdx] : null;

    // Calculate max size for scaling
    const maxSize = Math.max(...rows.map((r) => Number(r[sizeIdx]) || 0), 1);
    const minSize = Math.min(...rows.map((r) => Number(r[sizeIdx]) || 0), 0);

    // Build bubble data: [x-index, y-value, size-value, category-name, color-value?]
    const bubbleData = rows.map((r, idx) => {
      const yVal = Number(r[yIdx]) || 0;
      const sizeVal = Number(r[sizeIdx]) || 0;
      const colorVal = colorIdx !== null ? Number(r[colorIdx]) || 0 : sizeVal;
      const catName = String(r[catIndex]);
      return {
        name: catName,
        value: [idx, yVal, sizeVal, catName, colorVal],
      };
    });

    // Color palette for bubbles
    const bubbleColors = [
      "#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899",
      "#06b6d4", "#84cc16", "#f97316", "#6366f1", "#14b8a6"
    ];

    return {
      title: {
        text: "",
        subtext: `Bubble size: ${sizeLabel}`,
        left: "center",
        top: 5,
        subtextStyle: { color: "#9ca3af", fontSize: 11 },
      },
      tooltip: {
        trigger: "item",
        formatter: (params) => {
          const [, yVal, sizeVal, catName, colorVal] = params.value;
          let tip = `<strong>${catName}</strong><br/>`;
          tip += `${yLabel}: ${yVal.toLocaleString()}<br/>`;
          tip += `${sizeLabel}: ${sizeVal.toLocaleString()}`;
          if (colorLabel && colorIdx !== sizeIdx) {
            tip += `<br/>${colorLabel}: ${colorVal.toLocaleString()}`;
          }
          return tip;
        },
      },
      legend: {
        show: false,
      },
      grid: {
        top: 50,
        left: 60,
        right: 30,
        bottom: 80,
      },
      xAxis: {
        type: "category",
        data: categoryData,
        name: catLabel,
        nameLocation: "middle",
        nameGap: 50,
        axisLabel: {
          color: "#e5e7eb",
          rotate: categoryData.length > 6 ? 45 : 0,
          interval: 0,
          fontSize: 11,
        },
        axisLine: { lineStyle: { color: axisLineColor } },
      },
      yAxis: {
        type: "value",
        name: yLabel,
        nameLocation: "middle",
        nameGap: 45,
        axisLabel: { color: fontColor },
        axisLine: { lineStyle: { color: axisLineColor } },
        splitLine: { lineStyle: { color: gridLineColor } },
      },
      visualMap: {
        show: true,
        dimension: 2, // Size dimension
        min: minSize,
        max: maxSize,
        inRange: {
          symbolSize: [15, 70], // Min and max bubble size
        },
        text: ["Large", "Small"],
        textStyle: { color: "#9ca3af", fontSize: 10 },
        orient: "horizontal",
        left: "center",
        bottom: 10,
        itemWidth: 15,
        itemHeight: 80,
      },
      series: [
        {
          type: "scatter",
          data: bubbleData,
          symbolSize: (data) => {
            const sizeVal = data[2];
            // Scale size between 15 and 70 based on value
            const normalized = (sizeVal - minSize) / (maxSize - minSize || 1);
            return 15 + normalized * 55;
          },
          itemStyle: {
            color: (params) => bubbleColors[params.dataIndex % bubbleColors.length],
            opacity: 0.75,
            shadowBlur: 10,
            shadowColor: "rgba(0, 0, 0, 0.3)",
          },
          emphasis: {
            itemStyle: {
              opacity: 1,
              shadowBlur: 20,
            },
          },
          label: {
            show: categoryData.length <= 10,
            position: "inside",
            formatter: (params) => {
              const sizeVal = params.value[2];
              return sizeVal >= maxSize * 0.3 ? params.value[3].substring(0, 8) : "";
            },
            fontSize: 10,
            color: "#fff",
            textShadowColor: "rgba(0,0,0,0.5)",
            textShadowBlur: 2,
          },
        },
      ],
      backgroundColor: chartBackground,
    };
  }

  // --------- Radar ---------
  if (chartType === "radar") {
    // interpret first string column as "category" per row,
    // numeric columns as axes
    const indicators = seriesNumericIndices.map((idx) => ({
      name: columns[idx],
      max: Math.max(
        ...rows.map((r) => Number(r[idx]) || 0),
        1
      ),
    }));

    const radarData = rows.map((r) => ({
      name: String(r[catIndex]),
      value: seriesNumericIndices.map((idx) => Number(r[idx]) || 0),
    }));

    return {
      tooltip: {},
      legend: {
        data: radarData.map((d) => d.name),
        textStyle: { color: config.legendTextColor || fontColor },
      },
      radar: {
        indicator: indicators,
      },
      series: [
        {
          type: "radar",
          data: radarData,
        },
      ],
      backgroundColor: chartBackground,
    };
  }

  // --------- Funnel ---------
  if (chartType === "funnel") {
    const funnelData = rows.map((r) => ({
      name: String(r[catIndex]),
      value: Number(r[firstNumericIndex]) || 0,
    }));

    // sort descending by value
    funnelData.sort((a, b) => b.value - a.value);

    return {
      tooltip: {
        trigger: "item",
        formatter: "{b}: {c}",
      },
      series: [
        {
          type: "funnel",
          left: "10%",
          top: 20,
          bottom: 20,
          width: "80%",
          sort: "descending",
          label: {
            show: true,
            position: "inside",
          },
          data: funnelData,
        },
      ],
      backgroundColor: chartBackground,
    };
  }

  // --------- Treemap ---------
  if (chartType === "treemap") {
    const treeData = rows.map((r) => ({
      name: String(r[catIndex]),
      value: Number(r[firstNumericIndex]) || 0,
    }));

    return {
      tooltip: { trigger: "item", formatter: "{b}: {c}" },
      series: [
        {
          type: "treemap",
          data: treeData,
          leafDepth: 1,
        },
      ],
      backgroundColor: chartBackground,
    };
  }

  // --------- Sunburst ---------
  if (chartType === "sunburst") {
    const sunData = rows.map((r) => ({
      name: String(r[catIndex]),
      value: Number(r[firstNumericIndex]) || 0,
    }));

    return {
      series: [
        {
          type: "sunburst",
          radius: ["20%", "80%"],
          data: sunData,
          label: {
            rotate: "radial",
          },
        },
      ],
      backgroundColor: chartBackground,
    };
  }

  // --------- Heatmap ---------
  if (chartType === "heatmap") {
    // expects at least 3 columns: x, y, value
    if (columns.length < 3 || rows.length === 0) return null;

    const xCats = Array.from(new Set(rows.map((r) => String(r[0]))));
    const yCats = Array.from(new Set(rows.map((r) => String(r[1]))));

    const data = rows.map((r) => [
      xCats.indexOf(String(r[0])),
      yCats.indexOf(String(r[1])),
      Number(r[2]) || 0,
    ]);

    return {
      tooltip: {
        position: "top",
      },
      grid: {
        height: "60%",
        top: "10%",
      },
      xAxis: {
        type: "category",
        data: xCats,
        axisLabel: { color: fontColor },
        axisLine: { lineStyle: { color: axisLineColor } },
      },
      yAxis: {
        type: "category",
        data: yCats,
        axisLabel: { color: fontColor },
        axisLine: { lineStyle: { color: axisLineColor } },
      },
      visualMap: {
        min: 0,
        max: Math.max(...data.map((d) => d[2]), 1),
        calculable: true,
        orient: "horizontal",
        left: "center",
        bottom: "5%",
        textStyle: { color: config.legendTextColor || fontColor },
      },
      series: [
        {
          type: "heatmap",
          data,
        },
      ],
      backgroundColor: chartBackground,
    };
  }

  // --------- Combined bar + line ---------
  if (chartType === "bar_line") {
    // Use first two numeric columns: one bar, one line
    const barIdx = numericCols.length > 1 ? numericCols[0] : firstNumericIndex;
    const lineIdx =
      numericCols.length > 1 ? numericCols[1] : firstNumericIndex;

    const barData = rows.map((r) => Number(r[barIdx]) || 0);
    const lineData = rows.map((r) => Number(r[lineIdx]) || 0);

    return {
      tooltip: { trigger: "axis" },
      legend: {
        data: [columns[barIdx], columns[lineIdx]],
        textStyle: { color: config.legendTextColor || fontColor },
      },
      xAxis: {
        type: "category",
        data: categoryData,
        axisLabel: { color: fontColor },
        axisLine: { lineStyle: { color: axisLineColor } },
      },
      yAxis: [
        {
          type: "value",
          axisLabel: { color: fontColor },
          axisLine: { lineStyle: { color: axisLineColor } },
          splitLine: { lineStyle: { color: gridLineColor } },
        },
      ],
      series: [
        {
          name: columns[barIdx],
          type: "bar",
          data: barData,
        },
        {
          name: columns[lineIdx],
          type: "line",
          data: lineData,
          smooth: true,
        },
      ],
      grid: {
        top: 40,
        left: 50,
        right: 20,
        bottom: 40,
      },
      backgroundColor: chartBackground,
    };
  }

  // --------- Geo Map ---------
  if (chartType === "map") {
    // Note: Geo maps require GeoJSON map data to be registered with ECharts
    // For now, we'll create a scatter plot on a simple coordinate system as a placeholder
    // To enable full geo maps, you need to import and register map JSON data
    
    // Expects columns: [location/name, value] or [lat, lon, value]
    const hasCoordinates = columns.length >= 3 && 
                          typeof rows[0][0] === "number" && 
                          typeof rows[0][1] === "number";
    
    if (hasCoordinates) {
      // If we have lat/lon coordinates, use scatter
      const scatterData = rows.map((r) => [
        Number(r[0]) || 0, // lon
        Number(r[1]) || 0, // lat
        Number(r[2]) || 0, // value
      ]);
      
      return {
        title: {
          text: "Geographic Distribution",
          left: "center",
          textStyle: getTextStyle({ fontSize: fontSize + 4 }),
        },
        tooltip: {
          trigger: "item",
          formatter: (p) => {
            return `Lat: ${p.value[1]}<br/>Lon: ${p.value[0]}<br/>Value: ${p.value[2]}`;
          },
        },
        xAxis: {
          type: "value",
          name: "Longitude",
          ...getAxisConfig("value", null, "Longitude"),
        },
        yAxis: {
          type: "value",
          name: "Latitude",
          ...getAxisConfig("value", null, "Latitude"),
        },
        visualMap: {
          min: 0,
          max: Math.max(...scatterData.map((d) => d[2]), 100),
          dimension: 2,
          inRange: {
            color: ["#e0f2fe", "#0369a1", "#0c4a6e"],
            symbolSize: [10, 50],
          },
          textStyle: { color: config.legendTextColor || fontColor },
          left: "left",
          bottom: "bottom",
        },
        series: [
          {
            type: "scatter",
            data: scatterData,
            symbolSize: (val) => Math.sqrt(val[2]) * 3,
          },
        ],
        backgroundColor: chartBackground,
      };
    }
    
    // Fallback: Show a bar chart with a note
    // This provides better UX than crashing
    return {
      title: {
        text: "Geographic Data",
        subtext: "Note: For full map visualization, provide latitude & longitude columns",
        left: "center",
        textStyle: getTextStyle({ fontSize: fontSize + 4 }),
        subtextStyle: getTextStyle({ fontSize: fontSize - 2, color: "#fbbf24" }),
      },
      tooltip: { trigger: "axis" },
      xAxis: getAxisConfig("category", categoryData, xAxisLabel || catLabel),
      yAxis: getAxisConfig("value", null, yAxisLabel || firstNumericLabel),
      series: [
        {
          type: "bar",
          data: firstNumericData,
          itemStyle: { color: baseColor },
        },
      ],
      grid: {
        top: 80,
        left: 50,
        right: 20,
        bottom: 40,
      },
      backgroundColor: chartBackground,
    };
  }

  // --------- Calendar Heatmap ---------
  if (chartType === "calendar") {
    // Expects columns: [date, value]
    // Date should be in YYYY-MM-DD format
    const calendarData = rows.map((r) => [
      String(r[0]), // date
      Number(r[1]) || 0, // value
    ]);

    // Get year range from data
    const years = calendarData.map((d) => new Date(d[0]).getFullYear());
    const minYear = Math.min(...years);
    const maxYear = Math.max(...years);

    return {
      tooltip: {
        position: "top",
        formatter: (p) => {
          return `${p.data[0]}<br/>${p.seriesName}: ${p.data[1]}`;
        },
      },
      visualMap: {
        min: 0,
        max: Math.max(...calendarData.map((d) => d[1]), 100),
        calculable: true,
        orient: "horizontal",
        left: "center",
        bottom: "5%",
        textStyle: { color: config.legendTextColor || fontColor },
        inRange: {
          color: ["#164e63", "#0891b2", "#06b6d4", "#67e8f9"],
        },
      },
      calendar: {
        top: 60,
        left: 50,
        right: 30,
        cellSize: ["auto", 15],
        range: minYear === maxYear ? minYear : [minYear, maxYear],
        itemStyle: {
          borderWidth: 0.5,
          borderColor: "#1f2937",
        },
        yearLabel: { show: true, color: "#e5e7eb" },
        monthLabel: { color: "#e5e7eb" },
        dayLabel: { color: "#e5e7eb" },
      },
      series: [
        {
          name: firstNumericLabel || "Value",
          type: "heatmap",
          coordinateSystem: "calendar",
          data: calendarData,
        },
      ],
      backgroundColor: chartBackground,
    };
  }

  // --------- Gantt Chart ---------
  if (chartType === "gantt") {
    // Expects columns: [task_name, start_date, end_date, (optional) category]
    // Dates should be in YYYY-MM-DD format or parseable date strings
    
    if (columns.length < 3) {
      return null; // Need at least 3 columns for Gantt
    }

    // Parse the data
    const tasks = [];
    const categories = [];
    const categorySet = new Set();

    rows.forEach((row, idx) => {
      const taskName = String(row[0]);
      const startDate = new Date(row[1]);
      const endDate = new Date(row[2]);
      const category = columns.length > 3 ? String(row[3]) : "Tasks";

      if (!categorySet.has(category)) {
        categorySet.add(category);
        categories.push(category);
      }

      const categoryIndex = categories.indexOf(category);

      tasks.push({
        name: taskName,
        value: [
          categoryIndex,
          startDate.getTime(),
          endDate.getTime(),
          endDate.getTime() - startDate.getTime(), // duration
        ],
        itemStyle: {
          normal: {
            color: baseColor,
          },
        },
      });
    });

    return {
      tooltip: {
        formatter: (params) => {
          const startDate = new Date(params.value[1]);
          const endDate = new Date(params.value[2]);
          return `
            <strong>${params.name}</strong><br/>
            Start: ${startDate.toLocaleDateString()}<br/>
            End: ${endDate.toLocaleDateString()}<br/>
            Duration: ${Math.ceil(params.value[3] / (1000 * 60 * 60 * 24))} days
          `;
        },
      },
      title: {
        text: "Project Timeline",
        left: "center",
        textStyle: getTextStyle({ fontSize: fontSize + 4 }),
      },
      dataZoom: [
        {
          type: "slider",
          filterMode: "weakFilter",
          showDataShadow: false,
          top: "90%",
          labelFormatter: "",
        },
        {
          type: "inside",
          filterMode: "weakFilter",
        },
      ],
      grid: {
        top: 60,
        bottom: 80,
        left: 100,
        right: 50,
      },
      xAxis: {
        type: "time",
        position: "top",
        splitLine: {
          lineStyle: {
            color: "#1f2937",
          },
        },
        axisLabel: getAxisLabelConfig(),
      },
      yAxis: {
        data: categories,
        axisLabel: getAxisLabelConfig(),
        axisLine: { lineStyle: { color: axisLineColor } },
      },
      series: [
        {
          type: "custom",
          renderItem: (params, api) => {
            const categoryIndex = api.value(0);
            const start = api.coord([api.value(1), categoryIndex]);
            const end = api.coord([api.value(2), categoryIndex]);
            const height = api.size([0, 1])[1] * 0.6;

            const rectShape = {
              x: start[0],
              y: start[1] - height / 2,
              width: end[0] - start[0],
              height: height,
            };

            return {
              type: "rect",
              shape: rectShape,
              style: api.style({
                fill: baseColor,
                stroke: "#3b82f6",
              }),
            };
          },
          encode: {
            x: [1, 2],
            y: 0,
          },
          data: tasks,
        },
      ],
      backgroundColor: chartBackground,
    };
  }

  // --------- Default: simple bar / line ---------
  if (chartType === "line" || chartType === "bar") {
    return {
      tooltip: { trigger: "axis" },
      xAxis: {
        type: "category",
        data: categoryData,
        name: catLabel,
        axisLabel: { color: fontColor },
        axisLine: { lineStyle: { color: axisLineColor } },
      },
      yAxis: {
        type: "value",
        name: firstNumericLabel,
        axisLabel: { color: fontColor },
        axisLine: { lineStyle: { color: axisLineColor } },
        splitLine: { lineStyle: { color: gridLineColor } },
      },
      series: [
        {
          type: chartType,
          data: firstNumericData,
          smooth: chartType === "line",
          itemStyle: { color: baseColor },
        },
      ],
      grid: {
        top: 40,
        left: 50,
        right: 20,
        bottom: 40,
      },
      backgroundColor: chartBackground,
    };
  }

  // fallback: treat unknown types like bar
  return buildChartOption(result, "bar", config);
}

/**
 * Extract a single KPI metric from the result.
 * We'll use the first numeric column of the first row.
 */
export function extractKpi(result) {
  if (!result || !result.columns || !result.rows || result.rows.length === 0) {
    return null;
  }

  const { columns, rows } = result;
  const firstRow = rows[0];

  for (let i = 0; i < firstRow.length; i++) {
    if (typeof firstRow[i] === "number") {
      return { label: columns[i], value: firstRow[i] };
    }
  }

  // fallback: coerce anything numeric-ish
  for (let i = 0; i < firstRow.length; i++) {
    const v = Number(firstRow[i]);
    if (!Number.isNaN(v)) {
      return { label: columns[i], value: v };
    }
  }

  return null;
}
