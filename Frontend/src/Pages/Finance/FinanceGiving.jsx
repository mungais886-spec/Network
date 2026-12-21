
import { useEffect, useState } from "react";
import {
  Plus,
  Wallet,
  Smartphone,
  Building2,
  CreditCard,
  Pencil,
  Power,
  X,
  LoaderCircle,
  RefreshCw,
  Copy,
} from "lucide-react";
import { financeApi } from "../../api/financeApi.js";

const methodTypes = [
  { value: "mpesa_till", label: "M-Pesa Till", icon: Smartphone },
  { value: "mpesa_paybill", label: "M-Pesa PayBill", icon: CreditCard },
  { value: "mpesa_send_money", label: "M-Pesa Send Money", icon: Smartphone },
  { value: "bank_transfer", label: "Bank Transfer", icon: Building2 },
  { value: "other", label: "Other Payment Method", icon: Wallet },
];

const detailFields = {
  mpesa_till: [
    { name: "till_number", label: "Till Number", required: true },
    { name: "business_name", label: "Business Name", required: true },
  ],
  mpesa_paybill: [
    { name: "paybill_number", label: "PayBill Number", required: true },
    { name: "account_number", label: "Account Number", required: true },
    { name: "business_name", label: "Business Name" },
  ],
  mpesa_send_money: [
    { name: "phone_number", label: "Phone Number", required: true },
    { name: "recipient_name", label: "Recipient Name", required: true },
  ],
  bank_transfer: [
    { name: "bank_name", label: "Bank Name", required: true },
    { name: "account_name", label: "Account Name", required: true },
    { name: "account_number", label: "Account Number", required: true },
    { name: "branch", label: "Branch" },
    { name: "swift_code", label: "SWIFT Code" },
  ],
  other: [
    { name: "description", label: "Payment Details", required: true },
    { name: "contact", label: "Contact Information" },
  ],
};

const emptyForm = {
  method_type: "mpesa_till",
  display_name: "",
  details: {},
  instructions: "",
  giving_purpose: "",
  display_order: 0,
};

function getErrorMessage(error) {
  return (
    error?.response?.data?.message ||
    error?.message ||
    "Something went wrong. Please try again."
  );
}

function getMethodIcon(type) {
  const method = methodTypes.find((item) => item.value === type);
  return method?.icon || Wallet;
}

export default function FinanceGiving() {
  const [methods, setMethods] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function loadMethods() {
    try {
      setLoading(true);
      setError("");

      const response = await financeApi.manageGivingMethods();

      setMethods(response.payment_methods || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMethods();
  }, []);

  function openNewForm() {
    setForm(emptyForm);
    setEditingId(null);
    setShowForm(true);
    setError("");
    setSuccess("");
  }

  function openEditForm(method) {
    setForm({
      method_type: method.method_type,
      display_name: method.display_name || "",
      details: method.details || {},
      instructions: method.instructions || "",
      giving_purpose: method.giving_purpose || "",
      display_order: method.display_order ?? 0,
    });

    setEditingId(method.id);
    setShowForm(true);
    setError("");
    setSuccess("");
  }

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
  }

  function updateField(name, value) {
    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  function updateDetail(name, value) {
    setForm((current) => ({
      ...current,
      details: {
        ...current.details,
        [name]: value,
      },
    }));
  }

  function changeMethodType(type) {
    setForm((current) => ({
      ...current,
      method_type: type,
      details: {},
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setSuccess("");

    const requiredFields = detailFields[form.method_type] || [];
    const missingField = requiredFields.find(
      (field) =>
        field.required && !String(form.details[field.name] || "").trim()
    );

    if (missingField) {
      setError(`${missingField.label} is required.`);
      return;
    }

    if (!form.display_name.trim()) {
      setError("Payment method name is required.");
      return;
    }

    const payload = {
      ...form,
      display_name: form.display_name.trim(),
      display_order: Number(form.display_order),
    };

    try {
      setSaving(true);

      if (editingId) {
        await financeApi.updateGivingMethod(editingId, payload);
        setSuccess("Payment method updated successfully.");
      } else {
        await financeApi.createGivingMethod(payload);
        setSuccess("Payment method added successfully.");
      }

      closeForm();
      await loadMethods();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(method) {
    const action = method.is_active ? "deactivate" : "activate";

    if (!window.confirm(`Are you sure you want to ${action} this payment method?`)) {
      return;
    }

    try {
      setUpdatingId(method.id);
      setError("");
      setSuccess("");

      await financeApi.updateGivingMethodStatus(
        method.id,
        !method.is_active
      );

      setSuccess(
        method.is_active
          ? "Payment method deactivated."
          : "Payment method activated."
      );

      await loadMethods();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setUpdatingId(null);
    }
  }

  async function copyDetails(value) {
    try {
      await navigator.clipboard.writeText(String(value));
      setSuccess("Payment detail copied.");
    } catch {
      setError("Unable to copy this detail.");
    }
  }

  const activeCount = methods.filter((method) => method.is_active).length;
  const inactiveCount = methods.length - activeCount;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#762A7D]">
            Finance Management
          </p>
          <h1 className="mt-2 text-2xl font-extrabold text-[#18366F] sm:text-3xl">
            Giving & Payments
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-600">
            Manage the official giving channels for Network Evangelistic Team,
            JOOUST Chapter. Active payment methods are displayed on the public
            giving page.
          </p>
        </div>

        <button
          type="button"
          onClick={openNewForm}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#3154A5] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#18366F]"
        >
          <Plus size={18} />
          Add Payment Method
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          {success}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-gray-500">Total Methods</p>
            <Wallet className="text-[#3154A5]" size={21} />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-[#18366F]">
            {methods.length}
          </p>
          <p className="mt-1 text-xs text-gray-500">Registered payment methods</p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-gray-500">Active Methods</p>
            <span className="h-3 w-3 rounded-full bg-green-500" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-green-700">
            {activeCount}
          </p>
          <p className="mt-1 text-xs text-gray-500">Visible on the giving page</p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-gray-500">Inactive Methods</p>
            <span className="h-3 w-3 rounded-full bg-gray-400" />
          </div>
          <p className="mt-3 text-3xl font-extrabold text-gray-700">
            {inactiveCount}
          </p>
          <p className="mt-1 text-xs text-gray-500">Saved but hidden from visitors</p>
        </div>
      </div>

      <section className="rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-3 border-b border-gray-100 p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-bold text-[#18366F]">Registered Payment Methods</h2>
            <p className="mt-1 text-xs text-gray-500">
              Manage the payment details supporters use when giving.
            </p>
          </div>

          <button
            type="button"
            onClick={loadMethods}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm font-semibold text-[#18366F] transition hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-3 p-12 text-sm text-gray-500">
            <LoaderCircle className="animate-spin" size={20} />
            Loading payment methods...
          </div>
        ) : methods.length === 0 ? (
          <div className="p-10 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#3154A5]/10 text-[#3154A5]">
              <Wallet size={25} />
            </div>
            <h3 className="mt-4 font-bold text-[#18366F]">
              No payment methods yet
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-gray-500">
              Add your first official giving method so supporters can contribute
              to the work of NET JOOUST Chapter.
            </p>
            <button
              type="button"
              onClick={openNewForm}
              className="mt-5 rounded-xl bg-[#3154A5] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#18366F]"
            >
              Add First Payment Method
            </button>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {methods.map((method) => {
              const Icon = getMethodIcon(method.method_type);

              return (
                <div
                  key={method.id}
                  className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center"
                >
                  <div className="flex min-w-0 gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#3154A5]/10 text-[#3154A5]">
                      <Icon size={22} />
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-[#18366F]">
                          {method.display_name}
                        </h3>
                        <span
                          className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${
                            method.is_active
                              ? "bg-green-100 text-green-700"
                              : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {method.is_active ? "Active" : "Inactive"}
                        </span>
                      </div>

                      <p className="mt-1 text-xs font-medium text-gray-500">
                        {methodTypes.find(
                          (item) => item.value === method.method_type
                        )?.label || "Other"}
                      </p>

                      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                        {Object.entries(method.details || {}).map(
                          ([key, value]) =>
                            value ? (
                              <div
                                key={key}
                                className="flex items-center gap-2 text-xs text-gray-600"
                              >
                                <span className="font-semibold capitalize">
                                  {key.replaceAll("_", " ")}:
                                </span>
                                <span>{value}</span>
                                <button
                                  type="button"
                                  onClick={() => copyDetails(value)}
                                  className="text-[#3154A5] hover:text-[#762A7D]"
                                  title="Copy detail"
                                >
                                  <Copy size={13} />
                                </button>
                              </div>
                            ) : null
                        )}
                      </div>

                      {method.giving_purpose && (
                        <p className="mt-2 text-xs text-gray-500">
                          Purpose: {method.giving_purpose}
                        </p>
                      )}

                      {method.instructions && (
                        <p className="mt-1 text-xs leading-5 text-gray-500">
                          {method.instructions}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditForm(method)}
                      className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs font-bold text-[#18366F] transition hover:bg-gray-50"
                    >
                      <Pencil size={14} />
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleStatus(method)}
                      disabled={updatingId === method.id}
                      className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition disabled:opacity-50 ${
                        method.is_active
                          ? "bg-red-50 text-red-700 hover:bg-red-100"
                          : "bg-green-50 text-green-700 hover:bg-green-100"
                      }`}
                    >
                      {updatingId === method.id ? (
                        <LoaderCircle className="animate-spin" size={14} />
                      ) : (
                        <Power size={14} />
                      )}
                      {method.is_active ? "Deactivate" : "Activate"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#10234A]/60 p-4">
          <div className="my-auto w-full max-w-2xl rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 p-5">
              <div>
                <h2 className="text-lg font-extrabold text-[#18366F]">
                  {editingId ? "Edit Payment Method" : "Add Payment Method"}
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  Enter the official giving details for NET JOOUST Chapter.
                </p>
              </div>

              <button
                type="button"
                onClick={closeForm}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
                aria-label="Close form"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5 p-5">
              <div>
                <label className="mb-2 block text-sm font-semibold text-[#18366F]">
                  Payment Method Type
                </label>
                <select
                  value={form.method_type}
                  onChange={(event) => changeMethodType(event.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#3154A5] focus:ring-2 focus:ring-[#3154A5]/10"
                >
                  {methodTypes.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#18366F]">
                  Display Name
                </label>
                <input
                  type="text"
                  value={form.display_name}
                  onChange={(event) =>
                    updateField("display_name", event.target.value)
                  }
                  placeholder="e.g. NET JOOUST M-Pesa Till"
                  required
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#3154A5] focus:ring-2 focus:ring-[#3154A5]/10"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {(detailFields[form.method_type] || []).map((field) => (
                  <div key={field.name}>
                    <label className="mb-2 block text-sm font-semibold text-[#18366F]">
                      {field.label}
                      {field.required && <span className="text-red-500"> *</span>}
                    </label>
                    <input
                      type="text"
                      value={form.details[field.name] || ""}
                      onChange={(event) =>
                        updateDetail(field.name, event.target.value)
                      }
                      placeholder={`Enter ${field.label.toLowerCase()}`}
                      required={field.required}
                      className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#3154A5] focus:ring-2 focus:ring-[#3154A5]/10"
                    />
                  </div>
                ))}
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#18366F]">
                  Giving Purpose
                </label>
                <input
                  type="text"
                  value={form.giving_purpose}
                  onChange={(event) =>
                    updateField("giving_purpose", event.target.value)
                  }
                  placeholder="e.g. General Giving, Missions, Evangelism"
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#3154A5] focus:ring-2 focus:ring-[#3154A5]/10"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#18366F]">
                  Giving Instructions
                </label>
                <textarea
                  value={form.instructions}
                  onChange={(event) =>
                    updateField("instructions", event.target.value)
                  }
                  rows={3}
                  placeholder="Explain how someone should use this payment method."
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#3154A5] focus:ring-2 focus:ring-[#3154A5]/10"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#18366F]">
                  Display Order
                </label>
                <input
                  type="number"
                  min="0"
                  value={form.display_order}
                  onChange={(event) =>
                    updateField("display_order", event.target.value)
                  }
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#3154A5] focus:ring-2 focus:ring-[#3154A5]/10"
                />
                <p className="mt-1 text-xs text-gray-500">
                  Lower numbers appear first on the public giving page.
                </p>
              </div>

              {error && (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                  {error}
                </p>
              )}

              <div className="flex flex-col-reverse gap-3 border-t border-gray-100 pt-5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-bold text-gray-600 hover:bg-gray-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#3154A5] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#18366F] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving && <LoaderCircle className="animate-spin" size={17} />}
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Save Changes"
                      : "Add Payment Method"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
