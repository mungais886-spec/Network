import { useState } from "react";
import { CheckCircle2, Send, Wallet } from "lucide-react";
import { apiRequest } from "../Services/Api.js";

const initialForm = {
  title: "",
  description: "",
  amount: "",
};

const LeaderRequisitionForm = () => {
  const [form, setForm] = useState(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError("");
    setSuccess("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setSubmitting(true);
    setError("");
    setSuccess("");

    try {
      const result = await apiRequest("/requisitions", {
        method: "POST",
        body: JSON.stringify({
          title: form.title.trim(),
          description: form.description.trim(),
          amount: form.amount,
        }),
      });

      setSuccess(
        `${result.message} Your request reference is #${result.requisition.id}.`
      );

      setForm(initialForm);
    } catch (err) {
      setError(
        err.status === 403
          ? "You do not have permission to submit requisitions. Contact the administrator."
          : err.message || "Unable to submit your requisition."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#3154A5] focus:ring-2 focus:ring-[#5BC0E3]/30";

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="mb-6 flex items-center gap-3">
        <div className="rounded-xl bg-purple-50 p-3 text-[#762A7D]">
          <Wallet size={23} />
        </div>

        <div>
          <h2 className="text-lg font-bold text-[#18366F]">
            Submit a requisition
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Request financial support for your ministry activities.
          </p>
        </div>
      </div>

      {success && (
        <div className="mb-5 flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
          <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
          <p>{success}</p>
        </div>
      )}

      {error && (
        <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label
            htmlFor="requisition-title"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Requisition title
          </label>

          <input
            id="requisition-title"
            name="title"
            type="text"
            required
            maxLength={150}
            value={form.title}
            onChange={handleChange}
            placeholder="e.g. Evangelism outreach transport"
            className={inputClass}
          />
        </div>

        <div>
          <label
            htmlFor="requisition-amount"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Amount requested (KES)
          </label>

          <input
            id="requisition-amount"
            name="amount"
            type="number"
            required
            min="0.01"
            step="0.01"
            value={form.amount}
            onChange={handleChange}
            placeholder="Enter amount"
            className={inputClass}
          />
        </div>

        <div>
          <label
            htmlFor="requisition-description"
            className="mb-2 block text-sm font-semibold text-slate-700"
          >
            Purpose and justification
          </label>

          <textarea
            id="requisition-description"
            name="description"
            required
            maxLength={2000}
            rows={5}
            value={form.description}
            onChange={handleChange}
            placeholder="Explain why the funds are needed and how they will be used..."
            className={inputClass}
          />

          <p className="mt-1 text-right text-xs text-slate-400">
            {form.description.length}/2000
          </p>
        </div>

        <div className="rounded-xl bg-blue-50 p-4 text-sm leading-6 text-[#3154A5]">
          Your request will be submitted as pending and forwarded to the
          authorized Treasurer/Finance team for review. Submission does not
          guarantee approval or payment.
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#3154A5] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#243f83] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Send size={17} />
            {submitting ? "Submitting..." : "Submit requisition"}
          </button>
        </div>
      </form>
    </section>
  );
};

export default LeaderRequisitionForm;