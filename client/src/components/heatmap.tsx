import { useMemo } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface HeatmapDay {
  date: string;
  count: number;
  effort?: number;
}

interface HeatmapProps {
  data: HeatmapDay[];
  days?: number;
}

function getHeatmapLevel(count: number): string {
  if (count === 0) return "heatmap-0";
  if (count === 1) return "heatmap-1";
  if (count === 2) return "heatmap-2";
  if (count === 3) return "heatmap-3";
  return "heatmap-4";
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function Heatmap({ data, days = 365 }: HeatmapProps) {
  const { grid, monthLabels } = useMemo(() => {
    const dataMap = new Map<string, HeatmapDay>();
    for (const d of data) {
      dataMap.set(d.date, d);
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Generate all days
    const allDays: { date: Date; dateStr: string; count: number; effort: number }[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split("T")[0];
      const entry = dataMap.get(dateStr);
      allDays.push({
        date: d,
        dateStr,
        count: entry?.count ?? 0,
        effort: entry?.effort ?? 0,
      });
    }

    // Group into weeks (columns)
    // Start from the first day, pad the beginning of the first week
    const firstDay = allDays[0].date.getDay(); // 0=Sun, 6=Sat
    const weeks: (typeof allDays[0] | null)[][] = [];

    // First week - pad with nulls
    const firstWeek: (typeof allDays[0] | null)[] = [];
    for (let i = 0; i < firstDay; i++) {
      firstWeek.push(null);
    }

    let dayIdx = 0;
    for (let i = firstDay; i < 7 && dayIdx < allDays.length; i++) {
      firstWeek.push(allDays[dayIdx++]);
    }
    weeks.push(firstWeek);

    // Remaining weeks
    while (dayIdx < allDays.length) {
      const week: (typeof allDays[0] | null)[] = [];
      for (let i = 0; i < 7 && dayIdx < allDays.length; i++) {
        week.push(allDays[dayIdx++]);
      }
      weeks.push(week);
    }

    // Compute month labels
    const mLabels: { label: string; col: number }[] = [];
    let lastMonth = -1;
    for (let w = 0; w < weeks.length; w++) {
      const firstCell = weeks[w].find((c) => c !== null);
      if (firstCell) {
        const month = firstCell.date.getMonth();
        if (month !== lastMonth) {
          mLabels.push({ label: MONTHS[month], col: w });
          lastMonth = month;
        }
      }
    }

    return { grid: weeks, monthLabels: mLabels };
  }, [data, days]);

  return (
    <div className="overflow-x-auto" data-testid="heatmap">
      <div className="inline-flex flex-col gap-1">
        {/* Month labels */}
        <div className="flex ml-8" style={{ gap: "3px" }}>
          {monthLabels.map((m, i) => (
            <div
              key={i}
              className="text-xs text-muted-foreground"
              style={{
                position: "relative",
                left: `${m.col * 14}px`,
                marginRight: i < monthLabels.length - 1
                  ? `${((monthLabels[i + 1]?.col ?? m.col) - m.col) * 14 - 30}px`
                  : 0,
              }}
            >
              {m.label}
            </div>
          ))}
        </div>
        {/* Grid */}
        <div className="flex gap-0.5">
          {/* Day labels */}
          <div className="flex flex-col gap-[3px] mr-1 text-xs text-muted-foreground justify-between pr-1" style={{ width: "24px" }}>
            {DAYS.map((d, i) => (
              <div key={d} className="h-[11px] flex items-center text-[10px] leading-none">
                {i % 2 === 1 ? d.slice(0, 2) : ""}
              </div>
            ))}
          </div>
          {/* Weeks */}
          {grid.map((week, wi) => (
            <div key={wi} className="flex flex-col gap-[3px]">
              {Array.from({ length: 7 }).map((_, di) => {
                const cell = di < week.length ? week[di] : null;
                if (!cell) {
                  return (
                    <div
                      key={di}
                      className="w-[11px] h-[11px] rounded-sm"
                    />
                  );
                }
                return (
                  <Tooltip key={di}>
                    <TooltipTrigger asChild>
                      <div
                        className={`w-[11px] h-[11px] rounded-sm cursor-pointer transition-colors ${getHeatmapLevel(cell.count)}`}
                        data-testid={`heatmap-cell-${cell.dateStr}`}
                        data-date={cell.dateStr}
                        data-count={cell.count}
                      />
                    </TooltipTrigger>
                    <TooltipContent side="top" className="text-xs">
                      <p className="font-medium">{cell.count} commit{cell.count !== 1 ? "s" : ""}</p>
                      <p className="text-muted-foreground">{cell.dateStr}</p>
                    </TooltipContent>
                  </Tooltip>
                );
              })}
            </div>
          ))}
        </div>
        {/* Legend */}
        <div className="flex items-center gap-1 mt-1 ml-8 text-xs text-muted-foreground">
          <span>Less</span>
          {[0, 1, 2, 3, 4].map((level) => (
            <div
              key={level}
              className={`w-[11px] h-[11px] rounded-sm ${`heatmap-${level}`}`}
            />
          ))}
          <span>More</span>
        </div>
      </div>
    </div>
  );
}
