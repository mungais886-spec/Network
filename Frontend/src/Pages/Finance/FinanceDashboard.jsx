import { Link, useOutletContext } from "react-router-dom";
import { ArrowDownRight, ArrowUpRight, Clock, Scale, Wallet } from "lucide-react";
import { financeApi } from "../../api/financeApi.js";
import {
  Card,
  Guard,
  Loading,
  Notice,
  PageHeader,
  formatMoney,
  useFetch,
} from "../../Components/finance/financeUi.jsx";

function monthLabel(month) {
  return new Date(`${month}-01T00:00:00`).toLocaleDateString("en-KE", {
    month: "short",
  });
}

function StatCard({ label, value, icon: Icon, tone }) {
  const tones = {
    blue: "bg-[#3154A5]/10 text-[#3154A5]",
    sky: "bg-[#5BC0E3]/25 text-[#18366F]",
    purple: "bg-[#762A7D]/10 text-[#762A7D]",
  };

  return (
    <Card className="p-5">
      <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${tones[tone]}`}>
        <Icon size={20} />
      </div>
      <p className="mt-4 text-xs font-bold uppercase tracking-wider text-slate-500">
        {label}
      </p>
      <p className="mt-1 text-xl font-extrabold text-[#18366F] sm:text-2xl">
        {formatMoney(value)}
      </p>
    </Card>
  );
}

function MonthlyChart({ data }) {
  const max = Math.max(1, ...data.flatMap((row) => [row.income, row.expenses]));

  const barHeight = (value) =>
    value > 0 ? `${Math.max((value / max) * 100, 2)}%` : "0%";

  return (
    <div className="overflow-x-auto">
      <div className="flex min-w-[560px] items-end gap-3">
        {data.map((row) => (
          <div key={row.month} className="flex flex-1 flex-col items-center gap-2">
            <div className="flex h-44 w-full items-end justify-center gap-1">
              <div
                className="w-3 rounded-t bg-[#3154A5]"
                style={{ height: barHeight(row.income) }}
                title={`Income ${formatMoney(row.income)}`}
              />
              <div
                className="w-3 rounded-t bg-[#762A7D]"
                style={{ height: barHeight(row.expenses) }}
                title={`Expenses ${formatMoney(row.expenses)}`}
              />
            </div>
            <span className="text-[11px] font-medium text-slate-500">
              {monthLabel(row.month)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function CategoryBreakdown({ title, rows, barClass }) {
  const total = rows.reduce((sum, row) => sum + row.total, 0);

  return (
    <div>
      <h3 className="text-sm font-bold text-[#18366F]">{title}</h3>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">Nothing recorded this month.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {rows.map((row) => (
            <li key={row.category_id}>
              <div className="flex justify-between text-sm">
                <span className="font-medium text-slate-700">{row.category_name}</span>
                <span className="font-semibold text-[#18366F]">{formatMoney(row.total)}</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full ${barClass}`}
                  style={{ width: `${total ? (row.total / total) * 100 : 0}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function DashboardContent() {
  const overview = useFetch(() => financeApi.overview(), []);
  const summary = useFetch(() => financeApi.summary(), []);

  if (overview.loading || summary.loading) return <Loading />;

  if (overview.error || summary.error) {
    return <Notice type="error">{overview.error || summary.error}</Notice>;
  }

  const totals = overview.data.overview;
  const months = overview.data.monthly_performance;
  const categories = summary.data.by_category;
  const requisitions = summary.data.requisitions;

  const pending = requisitions.find((row) => row.status === "pending");
  const approved = requisitions.find((row) => row.status === "approved");

  return (
    <>
      <PageHeader
        eyebrow="Finance"
        title="Overview"
        description="Where the fellowship's money stands today and how it moved over the last twelve months."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Balance" value={totals.balance} icon={Wallet} tone="blue" />
        <StatCard label="Total income" value={totals.total_income} icon={ArrowUpRight} tone="sky" />
        <StatCard label="Total expenses" value={totals.total_expenses} icon={ArrowDownRight} tone="purple" />
        <StatCard label="This month" value={totals.monthly_balance} icon={Scale} tone="blue" />
      </div>

      <Card className="mt-6 p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-[#18366F]">Last 12 months</h2>
          <div className="flex gap-4 text-xs font-medium text-slate-600">
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded bg-[#3154A5]" /> Income
            </span>
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded bg-[#762A7D]" /> Expenses
            </span>
          </div>
        </div>
        <MonthlyChart data={months} />
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <h2 className="text-lg font-bold text-[#18366F]">This month by category</h2>
          <div className="mt-5 grid gap-8 sm:grid-cols-2">
            <CategoryBreakdown
              title="Income"
              rows={categories.filter((row) => row.kind === "income")}
              barClass="bg-[#3154A5]"
            />
            <CategoryBreakdown
              title="Expenses"
              rows={categories.filter((row) => row.kind === "expense")}
              barClass="bg-[#762A7D]"
            />
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-[#18366F]">
            <Clock size={18} className="text-[#762A7D]" />
            Needs attention
          </h2>
          <ul className="mt-5 space-y-4 text-sm">
            <li className="flex justify-between">
              <span className="text-slate-600">Awaiting review</span>
              <span className="font-bold text-[#18366F]">{pending?.count ?? 0}</span>
            </li>
            <li className="flex justify-between">
              <span className="text-slate-600">Approved, awaiting payment</span>
              <span className="font-bold text-[#18366F]">{approved?.count ?? 0}</span>
            </li>
            <li className="flex justify-between border-t border-slate-100 pt-4">
              <span className="text-slate-600">Amount to pay out</span>
              <span className="font-bold text-[#762A7D]">
                {formatMoney(approved?.total ?? 0)}
              </span>
            </li>
          </ul>
          <Link
            to="/finance/requisitions"
            className="mt-6 inline-block text-sm font-bold text-[#3154A5] hover:text-[#762A7D]"
          >
            Open requisitions →
          </Link>
        </Card>
      </div>
    </>
  );
}

export default function FinanceDashboard() {
  const { flags } = useOutletContext();

  return (
    <Guard
      allow={flags.canManageFinance}
      redirectTo={flags.canViewRequisitions ? "/finance/requisitions" : undefined}
    >
      <DashboardContent />
    </Guard>
  );
}