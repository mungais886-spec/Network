
import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { financeApi } from "../../api/financeApi.js";

function getLocalDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    minimumFractionDigits: 2,
  }).format(Number(value || 0));
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-KE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-KE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const cardClass =
  "rounded-xl border border-gray-200 bg-white p-5 shadow-sm";

const headingClass = "text-sm font-medium text-gray-500";

const amountClass = "mt-3 text-2xl font-bold text-[#172B55]";

const inputClass =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none transition focus:border-[#3154A5] focus:ring-2 focus:ring-[#3154A5]/10";

export default function FinanceReports() {
  const outlet = useOutletContext() || {};
  const flags = outlet.flags || {};
  const canManageFinance = Boolean(flags.canManageFinance);

  const today = getLocalDate(new Date());
  const monthStart = getLocalDate(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  );

  const [startDate, setStartDate] = useState(monthStart);
  const [endDate, setEndDate] = useState(today);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!canManageFinance) return;

    let active = true;

    async function loadReport() {
      setLoading(true);
      setError("");

      try {
        const response = await financeApi.usageReport({
          start_date: startDate,
          end_date: endDate,
        });

        if (active) {
          setReport(response?.report || response);
        }
      } catch (err) {
        if (active) {
          setError(
            err?.message || "Failed to load the financial report."
          );
          setReport(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadReport();

    return () => {
      active = false;
    };
  }, [canManageFinance, startDate, endDate]);

  if (!canManageFinance) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6">
        <h2 className="font-semibold text-red-800">Access denied</h2>
        <p className="mt-2 text-sm text-red-700">
          You do not have permission to access financial reports.
        </p>
      </div>
    );
  }

  const summary = report?.summary || {};
  const categories = report?.category_breakdown || [];
  const transactions = report?.transactions || [];

  const financialStatus = summary.financial_status || "balanced";

  const statusLabel = {
    surplus: "Surplus",
    deficit: "Deficit",
    balanced: "Balanced",
  };

  function handleDateChange(event, setter) {
    setter(event.target.value);
  }

  function handlePrint() {
    window.print();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#172B55]">
            Financial Reports
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Review church income, expenditure and financial activity.
          </p>
        </div>

        <button
          type="button"
          onClick={handlePrint}
          disabled={!report || loading}
          className="print:hidden rounded-lg bg-[#3154A5] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#254487] disabled:cursor-not-allowed disabled:opacity-50"
        >
          Print Report
        </button>
      </div>

      <section className={`${cardClass} print:hidden`}>
        <div className="mb-4">
          <h2 className="font-semibold text-[#172B55]">
            Report Period
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Select the period you want to include in the report.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="startDate"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              Start Date
            </label>
            <input
              id="startDate"
              type="date"
              value={startDate}
              max={endDate}
              onChange={(event) =>
                handleDateChange(event, setStartDate)
              }
              className={inputClass}
            />
          </div>

          <div>
            <label
              htmlFor="endDate"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              End Date
            </label>
            <input
              id="endDate"
              type="date"
              value={endDate}
              min={startDate}
              max={today}
              onChange={(event) =>
                handleDateChange(event, setEndDate)
              }
              className={inputClass}
            />
          </div>
        </div>
      </section>

      {loading && (
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-center">
          <p className="text-sm font-medium text-gray-600">
            Loading financial report...
          </p>
        </div>
      )}

      {error && !loading && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4">
          <p className="text-sm font-medium text-red-700">{error}</p>
        </div>
      )}

      {!loading && report && (
        <div className="space-y-6">
          <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-bold text-[#172B55]">
                  Church Financial Statement
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  {formatDate(report.period?.start_date || startDate)}
                  {" — "}
                  {formatDate(report.period?.end_date || endDate)}
                </p>
              </div>

              <div className="text-sm text-gray-500">
                <p>
                  Generated by:{" "}
                  <span className="font-semibold text-gray-700">
                    {report.generated_by?.full_name || "Unknown"}
                  </span>
                </p>
                <p>
                  Generated on: {formatDateTime(report.generated_at)}
                </p>
              </div>
            </div>
          </section>

          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className={cardClass}>
              <p className={headingClass}>Total Income</p>
              <p className="mt-3 text-2xl font-bold text-green-700">
                {formatCurrency(summary.total_income)}
              </p>
              <p className="mt-2 text-xs text-gray-500">
                {summary.income_count || 0} income transactions
              </p>
            </div>

            <div className={cardClass}>
              <p className={headingClass}>Total Expenses</p>
              <p className="mt-3 text-2xl font-bold text-red-700">
                {formatCurrency(summary.total_expenses)}
              </p>
              <p className="mt-2 text-xs text-gray-500">
                {summary.expense_count || 0} expense transactions
              </p>
            </div>

            <div className={cardClass}>
              <p className={headingClass}>Net Balance</p>
              <p
                className={`mt-3 text-2xl font-bold ${
                  Number(summary.balance || 0) >= 0
                    ? "text-[#3154A5]"
                    : "text-red-700"
                }`}
              >
                {formatCurrency(summary.balance)}
              </p>
              <p className="mt-2 text-xs text-gray-500">
                {statusLabel[financialStatus] || "Financial balance"}
              </p>
            </div>

            <div className={cardClass}>
              <p className={headingClass}>Total Transactions</p>
              <p className={amountClass}>
                {summary.transaction_count || 0}
              </p>
              <p className="mt-2 text-xs text-gray-500">
                Recorded during this period
              </p>
            </div>
          </section>

          <section className={cardClass}>
            <div className="mb-5">
              <h2 className="font-bold text-[#172B55]">
                Category Breakdown
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Income and expenditure grouped by financial category.
              </p>
            </div>

            {categories.length === 0 ? (
              <p className="py-6 text-center text-sm text-gray-500">
                No category activity found for this period.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[550px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 text-xs uppercase text-gray-500">
                      <th className="px-3 py-3 font-semibold">Category</th>
                      <th className="px-3 py-3 font-semibold">Type</th>
                      <th className="px-3 py-3 text-right font-semibold">
                        Transactions
                      </th>
                      <th className="px-3 py-3 text-right font-semibold">
                        Total Amount
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {categories.map((category, index) => (
                      <tr
                        key={`${category.category_id}-${category.kind}-${index}`}
                        className="border-b border-gray-100 last:border-0"
                      >
                        <td className="px-3 py-4 font-medium text-gray-800">
                          {category.category_name || "Uncategorized"}
                        </td>
                        <td className="px-3 py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              category.kind === "income"
                                ? "bg-green-50 text-green-700"
                                : "bg-red-50 text-red-700"
                            }`}
                          >
                            {category.kind}
                          </span>
                        </td>
                        <td className="px-3 py-4 text-right text-gray-600">
                          {category.transaction_count || 0}
                        </td>
                        <td className="px-3 py-4 text-right font-semibold text-[#172B55]">
                          {formatCurrency(category.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className={cardClass}>
            <div className="mb-5">
              <h2 className="font-bold text-[#172B55]">
                Financial Transactions
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Complete transaction records for the selected period.
              </p>
            </div>

            {transactions.length === 0 ? (
              <p className="py-6 text-center text-sm text-gray-500">
                No financial transactions found for this period.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[850px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 text-xs uppercase text-gray-500">
                      <th className="px-3 py-3 font-semibold">Date</th>
                      <th className="px-3 py-3 font-semibold">Description</th>
                      <th className="px-3 py-3 font-semibold">Category</th>
                      <th className="px-3 py-3 font-semibold">Type</th>
                      <th className="px-3 py-3 text-right font-semibold">
                        Amount
                      </th>
                      <th className="px-3 py-3 font-semibold">Recorded By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.map((transaction) => (
                      <tr
                        key={transaction.id}
                        className="border-b border-gray-100 last:border-0"
                      >
                        <td className="whitespace-nowrap px-3 py-4 text-gray-600">
                          {formatDate(transaction.transaction_date)}
                        </td>
                        <td className="max-w-[220px] px-3 py-4">
                          <p className="font-medium text-gray-800">
                            {transaction.description || "No description"}
                          </p>
                          {transaction.reference && (
                            <p className="mt-1 text-xs text-gray-500">
                              Ref: {transaction.reference}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-4 text-gray-600">
                          {transaction.category_name || "Uncategorized"}
                        </td>
                        <td className="px-3 py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              transaction.kind === "income"
                                ? "bg-green-50 text-green-700"
                                : "bg-red-50 text-red-700"
                            }`}
                          >
                            {transaction.kind}
                          </span>
                        </td>
                        <td
                          className={`whitespace-nowrap px-3 py-4 text-right font-semibold ${
                            transaction.kind === "income"
                              ? "text-green-700"
                              : "text-red-700"
                          }`}
                        >
                          {formatCurrency(transaction.amount)}
                        </td>
                        <td className="px-3 py-4">
                          <p className="font-medium text-gray-800">
                            {transaction.recorded_by_name || "Unknown"}
                          </p>
                          <p className="mt-1 text-xs capitalize text-gray-500">
                            {transaction.recorded_by_role || "Authorized user"}
                          </p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-gray-200 bg-gray-50 p-5">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <p className="text-xs text-gray-500">
                  Requisition Payments
                </p>
                <p className="mt-1 text-lg font-bold text-[#172B55]">
                  {summary.requisition_payment_count || 0}
                </p>
              </div>

              <div>
                <p className="text-xs text-gray-500">
                  Total Requisition Payments
                </p>
                <p className="mt-1 text-lg font-bold text-[#172B55]">
                  {formatCurrency(summary.requisition_payments)}
                </p>
              </div>

              <div>
                <p className="text-xs text-gray-500">
                  Total Recorded Transactions
                </p>
                <p className="mt-1 text-lg font-bold text-[#172B55]">
                  {summary.transaction_count || 0}
                </p>
              </div>
            </div>
          </section>

          <div className="hidden border-t border-gray-300 pt-4 text-center text-xs text-gray-500 print:block">
           Netwrok Evangelistic Team JOOUST CHAPTER
          </div>
        </div>
      )}
    </div>
  );
}
