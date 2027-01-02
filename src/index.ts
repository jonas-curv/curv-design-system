// @curvgroup/design-system — public API.
// Add every shared component here as it's built (see README → Adding a component).
export { cn, curvTailwindMergeConfig } from "./lib/cn";
export { Card, type CardProps } from "./components/card";
export { Button, buttonClasses, type ButtonProps } from "./components/button";
export { Avatar, AvatarGroup, type AvatarProps, type AvatarGroupProps } from "./components/avatar";
export { ChannelMark, type ChannelMarkProps, type Channel } from "./components/channel-mark";
export { BrandMark, type BrandMarkProps, type OptionPicture } from "./components/option-mark";
export { NameCell, type NameCellProps } from "./components/name-cell";
export { TopicIcon, TopicPerson, type TopicIconProps, type TopicPersonProps } from "./components/topic-icon";
export { TOPICS, topicLook, type Topic, type TopicState, type TopicTone } from "./lib/topics";
export { Badge, type BadgeProps } from "./components/badge";
export { StatusPill, type StatusPillProps, type StatusPillTone } from "./components/status-pill";
export { MultiSelect, type MultiSelectProps, type MultiSelectOption } from "./components/multi-select";
export { Sparkline, type SparklineProps } from "./components/sparkline";
export { HScroll, type HScrollProps } from "./components/h-scroll";
export {
  KanbanBoard,
  KanbanColumn,
  KanbanCard,
  type KanbanBoardProps,
  type KanbanColumnProps,
  type KanbanCardProps,
} from "./components/kanban";
export { ViewSwitch, type ViewSwitchProps, type ViewKind, type ViewLinkProps } from "./components/view-switch";
export { GroupedList, ListGroup, ListRow, type GroupedListProps, type ListGroupProps, type ListRowProps, type ListRowCheckbox, type ListRowLinkProps } from "./components/grouped-list";
export { LoadMore, type LoadMoreProps } from "./components/load-more";
export { MonthCalendar, type MonthCalendarProps, type CalendarItem } from "./components/month-calendar";
export { LineChart, BarChart, type LineChartProps, type BarChartProps, type ChartSeries } from "./components/chart";
export { QuickActions, type QuickAction, type QuickActionsProps } from "./components/quick-actions";
export { DateTile, type DateTileProps } from "./components/date-tile";
export { ProgressRing, type ProgressRingProps } from "./components/progress-ring";
export { MiniColumns, type MiniColumnsProps } from "./components/mini-columns";
export { SegmentBar, type SegmentBarProps } from "./components/segment-bar";
export { SpanTimeline, type SpanTimelineProps, type SpanTimelineRow } from "./components/span-timeline";
export { BarBreakdown, type BarBreakdownProps, type BreakdownItem } from "./components/bar-breakdown";
export {
  ReportTable,
  type ReportTableProps,
  type ReportSection,
  type ReportRow,
  type ReportPeriod,
  type ReportSummaryColumn,
} from "./components/report-table";
export {
  NumberChart,
  ChartViewSwitch,
  type NumberChartProps,
  type NumberChartMetric,
  type NumberChartStrip,
  type NumberChartPart,
  type NumberChartNames,
  type NumberChartView,
  type ChartViewSwitchProps,
} from "./components/number-chart";
export {
  SelectorTiles,
  SummaryTiles,
  nextSelected,
  useSeriesColors,
  type SelectorTilesProps,
  type SelectorTile,
  type SelectorTileUnder,
  type SummaryTilesProps,
  type SummaryTile,
  type SummaryTileNote,
} from "./components/figure-tiles";
export { BreakdownCard, type BreakdownCardProps, type BreakdownCardItem, type BreakdownColumn, type BreakdownTotal, type BreakdownView } from "./components/breakdown-card";
export { PeriodCard, type PeriodCardProps, type PeriodCardFigure, type PeriodCardPart } from "./components/period-card";
export { FigureCard, SeriesMark, type FigureCardProps, type FigureCardRow, type FigureCardDifference, type FigureMark } from "./components/figure-card";
export { TrendFigure, TrendCard, type TrendFigureProps, type TrendCardProps } from "./components/trend-figure";
export { FigureHover, FigureGrid, type FigureHoverProps } from "./components/figure-hover";
export { ChangeFigure, ChangeTriangle, type ChangeFigureProps } from "./components/change-figure";
export {
  StatementTable,
  type StatementTableProps,
  type StatementColumn,
  type StatementRow,
  type StatementCell,
  type StatementAmount,
} from "./components/statement-table";
export {
  ControlRow,
  PeriodStepper,
  FilterMenu,
  CompareMenu,
  ChoiceMenu,
  DisplaySwitch,
  SegmentedNav,
  ExportMenu,
  StatusNote,
  type ControlRowProps,
  type PeriodStepperProps,
  type PeriodStep,
  type FilterMenuProps,
  type FilterMenuGroup,
  type FilterMenuOption,
  type FilterMenuToggle,
  type CompareMenuProps,
  type CompareOption,
  type ChoiceMenuProps,
  type SegmentedNavItem,
  type ExportMenuProps,
  RowFilters,
  FilterTags,
  type RowFiltersProps,
  type FilterTagsProps,
} from "./components/control-row";
export {
  MonthPeriodStepper,
  DayPeriodStepper,
  DateFilter,
  type DateFilterProps,
  DayRangeCalendar,
  type MonthPeriodStepperProps,
  type DayPeriodStepperProps,
  type DayPeriodValue,
  PeriodCompareMenu,
  MonthCompareMenu,
  compareMonthPeriod,
  type PeriodCompareMenuProps,
  type MonthCompareMenuProps,
  type MonthCompareChoice,
  type PeriodCompareProps,
} from "./components/period-picker";
export { periodLabel, periodMonths, stepPeriod, yearBefore, type MonthPeriod, type MonthPeriodKind, type YearMonth } from "./lib/period";
export { DateField, readDate, type DateFieldProps } from "./components/date-field";
export { RowSearch, type RowSearchProps } from "./components/row-search";
export { SelectionBar, type SelectionBarProps } from "./components/selection-bar";
export { Refreshing } from "./components/refreshing";
export { comparePeriod, previousLabel, sameLength, yearsBefore, type CompareChoice, type CompareKey } from "./lib/compare";
export { dayPresets, dayPeriodLabel, daysIn, periodBefore, stepDays, type DayPeriod, type DayPreset } from "./lib/day-period";
export { statementExport, type StatementExport } from "./lib/statement-export";
export { FigurePanel, useFigurePanel, type FigurePanelProps, type FigurePanelBase } from "./components/figure-panel";
export { topMoves, type FigureMove, type TopMoves } from "./lib/moves";
export {
  statementMoney,
  statementPercent,
  statementAmountChange,
  statementPercentChange,
  statementPointsChange,
  type StatementChange,
  type StatementDisplay,
  type StatementUnits,
} from "./lib/statement-format";
export { RatingPill, type RatingPillProps } from "./components/rating-pill";
export {
  changeTone,
  changeOf,
  figureChange,
  CHANGE_LABEL_CLASS,
  CHANGE_TONE_CLASS,
  type MetricDirection,
  type ChangeTone,
  type ChangeUnit,
  type FigureChange,
} from "./lib/change";
export { formatFigure, formatDifference, formatCompact, formatCompactDifference, formatAxis, formatRatio, type FigureUnit } from "./lib/figure-format";
export { CHANNEL_COLOR, CHANNEL_SHADE, SECOND_COLOR, SECOND_LINE_COMPARED, SERIES_COLORS, SERIES_OTHER, SERIES_SHADES, GRADE_COLOR, partColors, partShades, seriesColor, type SeriesColor } from "./lib/series";
export { PeriodComparison, type PeriodComparisonProps, type PeriodComparisonItem } from "./components/period-comparison";
export { ReportChart, type ReportChartProps } from "./components/report-chart";
export { ChartCard, type ChartCardProps, type ChartLegendItem, type ChartCardState } from "./components/chart-card";
export { ChartWithTable, type ChartWithTableProps } from "./components/chart-with-table";
export { DateRangePicker, type DateRangePickerProps, type DateRange, type DateRangeValue, type DateRangePreset } from "./components/date-range-picker";
export { StatCard, StatGroup, BreakdownRow, type StatCardProps, type StatDelta } from "./components/stat-card";
export { SummaryStrip, type SummaryStripProps, type SummaryStripItem } from "./components/summary-strip";
export { CopyButton, type CopyButtonProps } from "./components/copy-button";
export { Kbd, type KbdProps } from "./components/kbd";
export { Skeleton, type SkeletonProps } from "./components/skeleton";
export { ConfirmDialog, type ConfirmDialogProps } from "./components/confirm-dialog";
export { PageHeader, PageToolbar, type PageHeaderProps, type PageToolbarProps } from "./components/page-header";
export { Banner, type BannerProps, type BannerVariant } from "./components/banner";
export { EmptyState, type EmptyStateProps } from "./components/empty-state";
export { Popover, PopoverClose, type PopoverProps } from "./components/popover";
export { FilterSquare, type FilterSquareProps } from "./components/filter-square";
export { Drawer, DrawerClose, type DrawerProps } from "./components/drawer";
export { CommandPalette, type CommandPaletteProps, type CommandItem } from "./components/command-palette";
export { Input, Textarea, type InputProps, type TextareaProps } from "./components/input";
export { Select, type SelectProps, type SelectOption } from "./components/select";
export { Checkbox, type CheckboxProps } from "./components/checkbox";
export { Switch, type SwitchProps } from "./components/switch";
export { RadioGroup, Radio, type RadioGroupProps, type RadioProps } from "./components/radio";
export {
  SegmentedControl,
  type SegmentedControlProps,
  type SegmentedItem,
  type SegmentedLook,
} from "./components/segmented-control";
export { Tabs, type TabsProps, type TabItem } from "./components/tabs";
export { Field, type FieldProps } from "./components/field";
export { Tooltip, TooltipProvider, type TooltipProps } from "./components/tooltip";
export {
  Menu,
  MenuItem,
  MenuSeparator,
  MenuLabel,
  type MenuProps,
  type MenuItemProps,
  MenuRadioGroup,
  MenuRadioItem,
} from "./components/menu";
export { Dialog, DialogClose, type DialogProps } from "./components/dialog";
export { ToastProvider, toast, type ToastOptions } from "./components/toast";
export { TopBar, type TopBarProps } from "./components/shell/top-bar";
export { Wordmark, type WordmarkProps } from "./components/shell/wordmark";
export { ThemeToggle, type ThemeToggleProps } from "./components/shell/theme-toggle";
export { AccountMenu, AccountMenuItem, type AccountMenuProps, type AccountMenuItemProps } from "./components/shell/account-menu";
export {
  NeedsYouList,
  NeedsYouMeta,
  NeedsYouRow,
  waitingAge,
  type NeedsYouAction,
  type NeedsYouFacts,
  type NeedsYouItem,
  type NeedsYouListProps,
  type NeedsYouNotice,
  type NeedsYouRowProps,
} from "./components/shell/needs-you";
export { NotificationBell, NotificationInbox, type NotificationBellProps, type NotificationInboxProps, type NotificationItem } from "./components/shell/notification-bell";
export {
  InboxButton,
  InboxButtonMark,
  InboxClear,
  InboxFrame,
  InboxLinks,
  InboxRow,
  InboxRowButton,
  InboxSection,
  InboxSectionAction,
  inboxLabel,
  type InboxButtonProps,
  type InboxFrameProps,
  type InboxLink,
  type InboxRowButtonProps,
  type InboxRowProps,
  type InboxSectionProps,
} from "./components/shell/inbox";
export { AppFrame, type AppFrameProps } from "./components/shell/app-frame";
export { PageContainer, type PageContainerProps } from "./components/shell/page-container";
export {
  Sidebar,
  SidebarSection,
  SidebarItem,
  SidebarToggle,
  useSidebarCollapsed,
  type SidebarProps,
  type SidebarSectionProps,
  type SidebarItemProps,
  type SidebarToggleProps,
  type SidebarLinkProps,
  type SidebarRenderLink,
} from "./components/shell/sidebar";
export {
  DataTable,
  DataTableProvider,
  dataTableToolbarButton,
  type DataTableProps,
  type DataTableProviderProps,
  type DataTableConnectedProps,
  type DataTableColumn,
  type DataTableColumnType,
  type DataTableTab,
  type DataTableGroup,
  type DataTableBulkContext,
} from "./components/data-table/data-table";
export {
  DataTableViews,
  DataTableSearch,
  DataTableFilterButton,
  DataTableColumnsButton,
  DataTableExportMenu,
  DataTableBulkAction,
} from "./components/data-table/toolbar";
export { tableHeaderRow, tableCellPadding } from "./components/data-table/tokens";
export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableRow,
  TableCell,
  TableCaption,
  TableNull,
  type TableProps,
  type TableHeaderProps,
  type TableFooterProps,
  type TableRowProps,
  type TableCellProps,
  type TableColumnPriority,
  type TableSortOrder,
} from "./components/table";
// The client TableHead: the server-safe one plus `description` (a tooltip).
export { TableHead, type TableHeadProps } from "./components/table-head";
export {
  useTableSort,
  type TableSortState,
  type TableSortColumn,
  type TableSortHeadProps,
  type UseTableSortOptions,
  type UseTableSortResult,
} from "./components/use-table-sort";
export {
  formatMoney,
  formatNumber,
  formatPercent,
  formatDate,
  MINUS,
  type FormatMoneyOptions,
  type FormatNumberOptions,
  type FormatPercentOptions,
  type FormatDateOptions,
} from "./components/data-table/format";
export { TableLink, type TableLinkProps } from "./components/data-table/table-link";
export { toCsv, downloadCsv, downloadPdf, type CellValue } from "./components/data-table/export";
export {
  FilterButton,
  ActiveFilterBar,
  matchesRange,
  rowMatchesFilters,
  type FilterDef,
  type FilterValues,
  type FilterValue,
  type FilterOption,
  type RangeValue,
  type RangePreset,
} from "./components/data-table/filter-bar";
export { MobileBottomNav, type MobileBottomNavProps, type MobileNavItem } from "./components/shell/mobile-bottom-nav";
export type { MobilePriority } from "./components/data-table/data-table";

export { MobileHeader, MobileHeaderTitle, MobilePage, MobileSection, MobileMetricCard, MobileSupportingMetrics, MobileList, MobileRecordRow, MobileDetailSection, MobileNotice, MobileSheet, MobileMoreMenu, MobileSearchSurface, type MobileHeaderProps, type MobileHeaderSwitcherItem, type MobileRecordRowProps, type MobileRecordTone, type MobileSheetProps } from "./components/shell/mobile-command";

export { useMobileViewportStyle } from "./components/shell/mobile-command";

// Pure helpers of the phone layer, for server components. The "@curvgroup/design-system/mobile" entry is a client module ("use client"),
// so a function imported from it cannot be called in a server component (Next gives it as a client reference). These two are plain
// functions with no React, in files with no directive: import them from here when a server component needs them.
export { mobileButtonClassName, type MobileButtonStyle, type MobileButtonVariant } from "./components/shell/mobile-content/button-class";
export { mobileAvatarColor } from "./components/shell/mobile-content/avatar";

export { LinkProvider, useAppLink, type AppLinkProps, type AppRenderLink } from "./lib/app-link";
export { MedalIcon, MilestoneTrack, GoalMeter, type Medal, type Milestone, type MilestoneTrackProps, type GoalMeterProps } from "./components/milestone-track";
export { PersonPage, PersonPanel, type PersonPageProps, type PersonPanelProps } from "./components/person-page";
export {
  ProfileCard, PersonRows, TimeOffCard, PerformanceCard, PayCard, TeamAwayCard, SpendCard, SpendSplitCard, RateBonusCard, BonusGoalsCard, RateHistoryCard, HideFigures,
  type PersonRow, type TimeOffCardProps, type PerformanceCardProps, type PayCardProps, type SpendCardProps, type RateBonusCardProps,
} from "./components/person-cards";
