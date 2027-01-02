import * as React from "react";
import { BonusGoalsCard, PayCard, PerformanceCard, PersonPage, PersonPanel, PersonRows, ProfileCard, RateBonusCard, RateHistoryCard, SpendCard, SpendSplitCard, TeamAwayCard, TimeOffCard, formatFigure, type QuickAction } from "../src";

const PAGE = "#/person-page";
const ACTIONS: QuickAction[] = [
  { key: "off", label: "Time off", topic: "time_off", href: PAGE },
  { key: "expense", label: "Expense", topic: "expenses", href: PAGE },
  { key: "trip", label: "Trip", topic: "travel", href: PAGE },
  { key: "equipment", label: "Equipment", topic: "equipment", href: PAGE },
  { key: "document", label: "HR document", topic: "documents", href: PAGE },
  { key: "referral", label: "Referral", topic: "referrals", href: PAGE },
  { key: "help", label: "Ask HR", topic: "help", href: PAGE },
];
const SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const PERIODS = ["Jan 26", ...SHORT.slice(1), "Jan 27"];
const NAMES = [...SHORT.map((m) => `${m} 2026`), "Jan 2027"];
const money = (n: number) => formatFigure(n);
const count = (n: number) => formatFigure(n, "number", 0);

const common = {
  profile: <ProfileCard name="Robin Chen" line="Designer · 3 years" items={ACTIONS} more={[{ key: "days", label: "Travel days", href: PAGE }]} />,
  needs: <PersonPanel flush title="Needs you" count={2}><PersonRows items={[{ key: "review", title: "2026 review", meta: "Ready to sign", topic: "career", button: { label: "Sign", href: PAGE } }, { key: "policy", title: "Travel and expense policy for contractors", meta: "New version", topic: "documents", status: { label: "Due this week", tone: "amber" } }]} /></PersonPanel>,
  coming: <PersonPanel flush title="Coming up"><PersonRows items={[{ key: "pay", date: "2027-01-15", title: "Payday", meta: "December", topic: "payments" }, { key: "trip", date: "2027-02-08", title: "Chicago", meta: "Through Feb 10", topic: "travel" }]} /></PersonPanel>,
  requests: <PersonPanel flush title="Requests" link={{ label: "All requests", href: PAGE }}><PersonRows items={[{ key: "a", title: "Monitor", meta: "Dec 18", topic: "equipment", status: { label: "Shipped", tone: "blue" } }, { key: "b", title: "Employment letter for a rental application", meta: "Dec 21", topic: "documents", status: { label: "In progress", tone: "blue" } }]} /></PersonPanel>,
  timeOff: <TimeOffCard left={12} allocation={20} taken={{ year: 2026, days: 17, months: [0, 2, 5, 2, 0, 0, 0, 1, 4, 0, 0, 3] }} booked={null} holiday={{ name: "Independence Day", date: "2027-07-04" }} book={{ label: "Book", href: PAGE }} />,
  performance: <PerformanceCard figure={4} of={5} noun="review steps done" parts={[{ count: 4, tone: "green" }]} rows={[{ key: "r", label: "2026 review", meta: "Ready to sign", button: { label: "Sign", href: PAGE } }]} link={{ label: "My review", href: PAGE }} />,
  pay: <PayCard next="2027-01-15" slips={[{ id: "1", label: "November", meta: "Paid Dec 15" }]} onReveal={async () => ({ 1: "$1,234.00" })} links={[{ label: "Documents", value: 3, href: PAGE }]} />,
  away: <TeamAwayCard link={{ label: "Calendar", href: PAGE }} from="2027-01-02" to="2027-01-29" rows={[{ key: "a", label: "Alex", name: "Alex Morgan", spans: [{ start: "2027-01-04", end: "2027-01-04" }] }, { key: "b", label: "Sam", name: "Sam Rivera", spans: [{ start: "2027-01-11", end: "2027-01-18" }] }]} />,
};

export function PersonPageDemo() {
  return <PersonPage className="w-full" {...common} />;
}

export function PersonSpendDemo() {
  const [hidden, setHidden] = React.useState(false);
  return (
    <PersonPage
      className="w-full"
      {...common}
      lead={<SpendCard note="Card ·· 0000" hidden={hidden} onHiddenChange={setHidden} periods={PERIODS} periodNames={NAMES} values={[1200, 1500, 900, 1800, 2100, 1700, 1600, 2400, 2000, 1300, 1900, 2200, 300]} open={12} tiles={[{ key: "year", label: "Last 12 months", value: 20600 }, { key: "month", label: "December", value: 2200 }]} />}
      beside={<SpendSplitCard hidden={hidden} items={[{ key: "travel", label: "Travel", value: 9600 }, { key: "food", label: "Food", value: 5400 }, { key: "other", label: "Other", value: 5600, other: true }]} />}
    />
  );
}

export function PersonBonusDemo() {
  return (
    <PersonPage
      className="w-full"
      {...common}
      lead={
        <RateBonusCard
          title="Conversion bonus"
          note="January"
          link={{ label: "Leaderboard", href: PAGE }}
          tiles={[{ key: "rate", label: "Conversion", value: 21.4, unit: "percent" }, { key: "bonus", label: "Bonus so far", value: 100 }]}
          next={{ label: "2 more customers to Silver", reward: "$200" }}
          reached="bronze"
          toward={0.4}
          steps={[{ key: "bronze", label: "Bronze", medal: "bronze", target: "20%", reward: "$100" }, { key: "silver", label: "Silver", medal: "silver", target: "25%", reward: "$200" }, { key: "gold", label: "Gold", medal: "gold", target: "30%", reward: "$300" }]}
          meters={[{ key: "leads", label: "Qualified leads", value: 56, goal: 50, format: count }, { key: "customers", label: "New customers", value: 12, goal: 14, format: count }]}
        />
      }
      beside={<BonusGoalsCard title="Other bonuses" note="January" earned={0} possible={50} goals={[{ key: "goal", label: "Monthly goal", value: 8000, goal: 10000, format: money, reward: "$50" }]} />}
      history={<RateHistoryCard title="Conversion by month" periods={PERIODS} periodNames={NAMES} open={12} metric={{ label: "Conversion", unit: "percent", values: [18, 19, 21, 20, 22, 24, 23, 21, 25, 22, 20, 23, 21.4] }} />}
    />
  );
}
