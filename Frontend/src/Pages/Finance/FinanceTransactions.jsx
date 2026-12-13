import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Pencil, Plus, Search } from "lucide-react";
import { financeApi } from "../../api/financeApi.js";
import {
  Button,
  Card,
  EmptyState,
  Field,
  FormErrors,
  Guard,
  Loading,
  Modal,
  Notice,
  PageHeader,
  Pagination,
  formatDate,
  formatMoney,
  inputClass,
  toInputDate,
  todayInput,
  useFetch,
} from "../../Components/finance/financeUi.jsx";

const emptyFilters = {
  search: "",
  kind: "",
  category_id: "",
  start_date: "",
  end_date: "",
};

function TransactionModal({ transaction, categories, onClose, onSaved }) {
  const editing = Boolean(transaction);

  const [form, setForm] = useState({
    kind: transaction?.kind ?? "expense",
    category_id: transaction ? String(transaction.category_id) : "",
    amount: transaction ? String(Number(transaction.amount)) : "",
    transaction_date: transaction
      ? toInputDate(transaction.transaction_date)
      : todayInput(),
    reference: transaction?.reference ?? "",
    description: transaction?.description ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const options = categories.filter(
    (category) =>
      category.category_type === form.kind &&
      (category.is_active || String(category.id) === form.category_id)
  );

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function changeKind(kind) {
    setForm((current) => ({ ...current, kind, category_id: "" }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);

    const body = { ...form, category_id: Number(form.category_id) };

    try {
      const result = editing
        ? await financeApi.updateTransaction(transaction.id, body)
        : await financeApi.createTransaction(body);

      onSaved(result.message);
    } catch (err) {
      setError(err);
      setSaving(false);
    }
  }

  return (
    <Modal
      title={editing ? "Edit transaction" : "Record transaction"}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormErrors error={error} />

        <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
          {["expense", "income"].map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => changeKind(kind)}
              className={`rounded-lg py-2 text-sm font-bold capitalize transition ${
                form.kind === kind
                  ? kind === "income"
                    ? "bg-[#3154A5] text-white"
                    : "bg-[#762A7D] text-white"
                  : "text-slate-600 hover:bg-white"
              }`}
            >
              {kind}
            </button>
          ))}
        </div>

        <Field label="Category">
          <select
            required
            value={form.category_id}
            onChange={(event) => update("category_id", event.target.value)}
            className={inputClass}
          >
            <option value="">Select a category</option>
            {options.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Amount" hint="Up to two decimal places">
            <input
              required
              inputMode="decimal"
              value={form.amount}
              onChange={(event) => update("amount", event.target.value)}
              placeholder="0.00"
              className={inputClass}
            />
          </Field>

          <Field label="Date">
            <input
              required
              type="date"
              value={form.transaction_date}
              onChange={(event) => update("transaction_date", event.target.value)}
              className={inputClass}
            />
          </Field>
        </div>

        <Field label="Reference" hint="Receipt, M-Pesa or cheque number (optional)">
          <input
            maxLength={100}
            value={form.reference}
            onChange={(event) => update("reference", event.target.value)}
            className={inputClass}
          />
        </Field>

        <Field label="Description">
          <textarea
            rows={3}
            maxLength={2000}
            value={form.description}
            onChange={(event) => update("description", event.target.value)}
            className={inputClass}
          />
        </Field>

        <div className="flex justify-end gap-3 pt-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {editing ? "Save changes" : "Record transaction"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function TransactionsContent() {
  const [draft, setDraft] = useState(emptyFilters);
  const [applied, setApplied] = useState(emptyFilters);
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState(null);
  const [notice, setNotice] = useState("");

  const categories = useFetch(
    () => financeApi.categories({ include_inactive: "true" }),
    []
  );
  const list = useFetch(
    () => financeApi.transactions({ ...applied, page, limit: 15 }),
    [applied, page]
  );

  function applyFilters(event) {
    event.preventDefault();
    setApplied(draft);
    setPage(1);
  }

  function clearFilters() {
    setDraft(emptyFilters);
    setApplied(emptyFilters);
    setPage(1);
  }

  function handleSaved(message) {
    setModal(null);
    setNotice(message);
    list.reload();
  }

  const categoryList = categories.data?.categories ?? [];

  return (
    <>
      <PageHeader
        eyebrow="Finance"
        title="Transactions"
        description="Every shilling that comes in or goes out, with who recorded it."
        actions={
          <Button onClick={() => setModal({ transaction: null })}>
            <Plus size={16} />
            Record transaction
          </Button>
        }
      />

      <Notice onClose={() => setNotice("")}>{notice}</Notice>

      <Card className="mb-5 p-4">
        <form onSubmit={applyFilters} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search size={16} className="pointer-events-none absolute left-3 top-3 text-slate-400" />
            <input
              value={draft.search}
              onChange={(event) => setDraft({ ...draft, search: event.target.value })}
              placeholder="Search description, reference…"
              className={`${inputClass} pl-9`}
            />
          </div>

          <select
            value={draft.kind}
            onChange={(event) => setDraft({ ...draft, kind: event.target.value })}
            className={inputClass}
            aria-label="Type"
          >
            <option value="">All types</option>
            <option value="income">Income</option>
            <option value="expense">Expense</option>
          </select>

          <select
            value={draft.category_id}
            onChange={(event) => setDraft({ ...draft, category_id: event.target.value })}
            className={inputClass}
            aria-label="Category"
          >
            <option value="">All categories</option>
            {categoryList.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={draft.start_date}
            onChange={(event) => setDraft({ ...draft, start_date: event.target.value })}
            className={inputClass}
            aria-label="From date"
          />
          <input
            type="date"
            value={draft.end_date}
            onChange={(event) => setDraft({ ...draft, end_date: event.target.value })}
            className={inputClass}
            aria-label="To date"
          />

          <div className="flex gap-2 sm:col-span-2 lg:col-span-6 lg:justify-end">
            <Button type="submit" variant="accent">
              Apply filters
            </Button>
            <Button variant="outline" onClick={clearFilters}>
              Clear
            </Button>
          </div>
        </form>
      </Card>

      <Card className="overflow-hidden">
        {list.loading ? (
          <Loading />
        ) : list.error ? (
          <div className="p-5">
            <Notice type="error">{list.error}</Notice>
          </div>
        ) : list.data.transactions.length === 0 ? (
          <EmptyState
            title="No transactions found"
            description="Record a transaction or adjust your filters."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="bg-[#F7F9FD] text-xs uppercase tracking-wider text-[#18366F]">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Details</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Recorded by</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {list.data.transactions.map((row) => (
                    <tr key={row.id} className="align-top hover:bg-[#F7F9FD]/70">
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {formatDate(row.transaction_date)}
                      </td>
                      <td className="max-w-xs px-4 py-3">
                        <p className="font-medium text-slate-800">
                          {row.description || "No description"}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {row.reference && <>Ref: {row.reference}</>}
                          {row.requisition_id && (
                            <span className="ml-2 rounded-full bg-[#5BC0E3]/25 px-2 py-0.5 font-bold text-[#18366F]">
                              Requisition #{row.requisition_id}
                            </span>
                          )}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{row.category_name}</td>
                      <td className="px-4 py-3 text-slate-600">{row.recorded_by_name}</td>
                      <td
                        className={`whitespace-nowrap px-4 py-3 text-right font-bold ${
                          row.kind === "income" ? "text-[#3154A5]" : "text-[#762A7D]"
                        }`}
                      >
                        {row.kind === "income" ? "+" : "−"}
                        {formatMoney(row.amount)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {!row.requisition_id && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setModal({ transaction: row })}
                            aria-label="Edit transaction"
                          >
                            <Pencil size={14} />
                            Edit
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={list.data.pagination.page}
              totalPages={list.data.pagination.total_pages}
              onChange={setPage}
            />
          </>
        )}
      </Card>

      {modal && (
        <TransactionModal
          transaction={modal.transaction}
          categories={categoryList}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      )}
    </>
  );
}

export default function FinanceTransactions() {
  const { flags } = useOutletContext();

  return (
    <Guard allow={flags.canManageFinance}>
      <TransactionsContent />
    </Guard>
  );
}