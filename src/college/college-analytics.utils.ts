export type AnalyticsFunnelStep = {
  label: string;
  value: number;
  warn: boolean;
};

export type AnalyticsDepartmentRow = {
  name: string;
  enrolled: number;
  completed: number;
  pct: number;
  warn: boolean;
};

/** Whole-number percent for government/compliance reports. Never divides by zero. */
export function pctOfWhole(part: number, whole: number): number {
  if (whole <= 0) return 0;
  if (part <= 0) return 0;
  if (part >= whole) return 100;
  return Math.round((part / whole) * 100);
}

/** Mark the step after the largest absolute drop (if any). */
export function markLargestFunnelDrop(
  steps: Array<{ label: string; value: number }>,
): AnalyticsFunnelStep[] {
  if (steps.length === 0) {
    return [];
  }

  let worstDrop = 0;
  let worstIndex = -1;
  for (let i = 1; i < steps.length; i++) {
    const drop = steps[i - 1].value - steps[i].value;
    if (drop > worstDrop) {
      worstDrop = drop;
      worstIndex = i;
    }
  }

  return steps.map((step, index) => ({
    ...step,
    warn: worstDrop > 0 && index === worstIndex,
  }));
}

export function buildDepartmentCompletionRows(
  rows: Array<{ name: string; enrolled: number; completed: number }>,
): AnalyticsDepartmentRow[] {
  const withPct = rows
    .filter((row) => row.enrolled > 0)
    .map((row) => ({
      name: row.name,
      enrolled: row.enrolled,
      completed: Math.min(row.completed, row.enrolled),
      pct: pctOfWhole(row.completed, row.enrolled),
    }))
    .sort((a, b) => b.pct - a.pct || a.name.localeCompare(b.name));

  if (withPct.length === 0) {
    return [];
  }

  const lowestPct = Math.min(...withPct.map((row) => row.pct));
  return withPct.map((row) => ({
    ...row,
    warn: row.pct === lowestPct && withPct.length > 1,
  }));
}
