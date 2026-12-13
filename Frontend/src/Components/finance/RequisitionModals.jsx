import { useState } from "react";
import { financeApi } from "../../api/financeApi.js";
import {
  Button,
  Field,
  FormErrors,
  Loading,
  Modal,
  StatusBadge,
  formatDateTime,
  formatMoney,
  inputClass,
  todayInput,
  useFetch,
} from "./financeUi.jsx";

export function RequisitionFormModal({ requisition, onClose, onSaved }) {
  const editing = Boolean(requisition);

  const [form, setForm] = useState({
    title: requisition?.title ?? "",
    description: requisition?.description ?? "",
    amount: requisition ? String(Number(requisition.amount)) : "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const result = editing
        ? await financeApi.updateRequisition(requisition.id, form)
        : await financeApi.createRequisition(form);

      onSaved(result.message);
    } catch (err) {
      setError(err);
      setSaving(false);
    }
  }

  return (
    <Modal
      title={editing ? "Edit requisition" : "New requisition"}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormErrors error={error} />

        <Field label="Title">
          <input
            required
            maxLength={150}
            value={form.title}
            onChange={(event) => setForm({ ...form, title: event.target.value })}
            placeholder="e.g. Outreach transport"
            className={inputClass}
          />
        </Field>

        <Field label="Amount" hint="Up to two decimal places">
          <input
            required
            inputMode="decimal"
            value={form.amount}
            onChange={(event) => setForm({ ...form, amount: event.target.value })}
            placeholder="0.00"
            className={inputClass}
          />
        </Field>

        <Field label="What is it for?">
          <textarea
            required
            rows={4}
            maxLength={2000}
            value={form.description}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
            className={inputClass}
          />
        </Field>

        <div className="flex justify-end gap-3 pt-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {editing ? "Save changes" : "Submit requisition"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function ReviewModal({ requisition, onClose, onSaved }) {
  const [decision, setDecision] = useState("approved");
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const result = await financeApi.reviewRequisition(requisition.id, {
        status: decision,
        review_comment: comment,
      });

      onSaved(result.message);
    } catch (err) {
      setError(err);
      setSaving(false);
    }
  }

  return (
    <Modal title="Review requisition" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormErrors error={error} />

        <div className="rounded-xl bg-[#F7F9FD] p-4">
          <p className="font-bold text-[#18366F]">{requisition.title}</p>
          <p className="mt-1 text-sm text-slate-600">{requisition.description}</p>
          <p className="mt-3 text-lg font-extrabold text-[#762A7D]">
            {formatMoney(requisition.amount)}
          </p>
          <p className="text-xs text-slate-500">
            Requested by {requisition.requester_name}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setDecision("approved")}
            className={`rounded-lg py-2 text-sm font-bold transition ${
              decision === "approved" ? "bg-[#3154A5] text-white" : "text-slate-600 hover:bg-white"
            }`}
          >
            Approve
          </button>
          <button
            type="button"
            onClick={() => setDecision("rejected")}
            className={`rounded-lg py-2 text-sm font-bold transition ${
              decision === "rejected" ? "bg-rose-600 text-white" : "text-slate-600 hover:bg-white"
            }`}
          >
            Reject
          </button>
        </div>

        <Field label="Comment" hint="Optional. The requester will see this.">
          <textarea
            rows={3}
            maxLength={2000}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            className={inputClass}
          />
        </Field>

        <div className="flex justify-end gap-3 pt-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant={decision === "approved" ? "primary" : "danger"}
            loading={saving}
          >
            {decision === "approved" ? "Approve requisition" : "Reject requisition"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function PayModal({ requisition, onClose, onSaved }) {
  const categories = useFetch(() => financeApi.categories({ kind: "expense" }), []);
  const [form, setForm] = useState({
    category_id: "",
    reference: "",
    transaction_date: todayInput(),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);

    const body = {
      category_id: Number(form.category_id),
      transaction_date: form.transaction_date,
    };

    if (form.reference.trim()) body.reference = form.reference.trim();

    try {
      const result = await financeApi.payRequisition(requisition.id, body);
      onSaved(result.message);
    } catch (err) {
      setError(err);
      setSaving(false);
    }
  }

  return (
    <Modal title="Record payment" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormErrors error={error} />

        <div className="rounded-xl bg-[#F7F9FD] p-4">
          <p className="font-bold text-[#18366F]">{requisition.title}</p>
          <p className="mt-2 text-lg font-extrabold text-[#762A7D]">
            {formatMoney(requisition.amount)}
          </p>
          <p className="text-xs text-slate-500">Payee: {requisition.requester_name}</p>
        </div>

        {categories.loading ? (
          <Loading />
        ) : (
          <Field label="Expense category">
            <select
              required
              value={form.category_id}
              onChange={(event) => setForm({ ...form, category_id: event.target.value })}
              className={inputClass}
            >
              <option value="">Select a category</option>
              {(categories.data?.categories ?? []).map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </Field>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Payment date">
            <input
              required
              type="date"
              value={form.transaction_date}
              onChange={(event) => setForm({ ...form, transaction_date: event.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="Reference" hint="M-Pesa code, cheque no. (optional)">
            <input
              maxLength={100}
              value={form.reference}
              onChange={(event) => setForm({ ...form, reference: event.target.value })}
              className={inputClass}
            />
          </Field>
        </div>

        <p className="text-xs text-slate-500">
          This records an expense transaction and marks the requisition as paid. It cannot be undone.
        </p>

        <div className="flex justify-end gap-3 pt-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="purple" loading={saving}>
            Confirm payment
          </Button>
        </div>
      </form>
    </Modal>
  );
}

const actionLabels = {
  "requisition.created": "Submitted",
  "requisition.updated": "Edited",
  "requisition.cancelled": "Cancelled",
  "requisition.approved": "Approved",
  "requisition.rejected": "Rejected",
  "requisition.paid": "Paid",
};

function readDetails(details) {
  if (typeof details === "string") {
    try {
      return JSON.parse(details);
    } catch {
      return {};
    }
  }

  return details ?? {};
}

export function HistoryModal({ requisition, onClose }) {
  const history = useFetch(() => financeApi.requisitionHistory(requisition.id), []);

  return (
    <Modal title="Requisition history" onClose={onClose}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="font-bold text-[#18366F]">{requisition.title}</p>
        <StatusBadge status={requisition.status} />
      </div>

      {history.loading ? (
        <Loading />
      ) : history.error ? (
        <FormErrors error={{ message: history.error }} />
      ) : history.data.history.length === 0 ? (
        <p className="text-sm text-slate-500">No history recorded.</p>
      ) : (
        <ol className="relative space-y-5 border-l-2 border-[#5BC0E3]/50 pl-5">
          {history.data.history.map((entry) => {
            const details = readDetails(entry.details);

            return (
              <li key={entry.id} className="relative">
                <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-white bg-[#762A7D]" />
                <p className="text-sm font-bold text-[#18366F]">
                  {actionLabels[entry.action] || entry.action}
                </p>
                <p className="text-xs text-slate-500">
                  {entry.user_name || "Unknown"} · {formatDateTime(entry.created_at)}
                </p>
                {details.review_comment && (
                  <p className="mt-1 rounded-lg bg-[#F7F9FD] px-3 py-2 text-sm text-slate-700">
                    “{details.review_comment}”
                  </p>
                )}
                {details.reference && (
                  <p className="mt-1 text-xs text-slate-600">Reference: {details.reference}</p>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </Modal>
  );
}