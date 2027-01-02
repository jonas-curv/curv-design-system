/**
 * How high a chart's plot stands, as CSS. From 1920 wide theme.css sets
 * `--number-grow` to 1.4, and from 2200 `--number-plot` is the least a page's
 * chart is. Text keeps its size. `[--number-plot:0px]` on an element around the
 * chart keeps it at its own height, which drawers and dialogs do.
 * A chart under 176 high is a small one and never grows.
 */
export const USUAL_HEIGHT = 176;

export const plotFloor = (room: number): string =>
  // With `--number-plot` at 0 the second term is the chart's own height, so nothing grows.
  `max(var(--number-plot, 0px), min(${room}px * var(--number-grow, 1), ${room}px + var(--number-plot, 9999px) * 1000))`;
