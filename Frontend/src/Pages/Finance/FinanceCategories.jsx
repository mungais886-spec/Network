import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Plus } from "lucide-react";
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
  inputClass,
  useFetch,
} from "../../Components/finance/financeUi.jsx";

function RenameModal({ category, onClose, onSaved }) {
  const [name, setName] = useState(category.name);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const result = await financeApi.updateCategory(category.id, { name });
      onSaved(result.message);
    } catch (err) {
      setError(err);
      setSaving(false);
    }
  }

  return (
    <Modal title="Rename category" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormErrors error={error} />
        <Field label="Name">
          <input
            required
            maxLength={100}
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={inputClass}
          />
        </Field>
        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function CategoryGroup({ title, tone, rows, onRename, onToggle, busyId }) {
  return (
    <Card className="overflow-hidden">
      <div className={`px-5 py-3 text-sm font-bold text-white ${tone}`}>{title}</div>
      {rows.length === 0 ? (
        <EmptyState title="No categories yet" />
      ) : (
        <ul className="divide-y divide-slate-100">
          {rows.map((category) => (
            <li
              key={category.id}
              className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
            >
              <div className="flex items-center gap-3">
                <span
                  className={`font-medium ${
                    category.is_active ? "text-slate-800" : "text-slate-400 line-through"
                  }`}
                >
                  {category.name}
                </span>
                {!category.is_active && (
                  <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-600">
                    Inactive
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => onRename(category)}>
                  Rename
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  loading={busyId === category.id}
                  onClick={() => onToggle(category)}
                >
                  {category.is_active ? "Deactivate" : "Activate"}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function CategoriesContent() {
  const list = useFetch(
    () => financeApi.categories({ include_inactive: "true" }),
    []
  );
  const [form, setForm] = useState({ name: "", category_type: "expense" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState("");
  const [renaming, setRenaming] = useState(null);
  const [busyId, setBusyId] = useState(null);

  async function handleCreate(event) {
    event.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const result = await financeApi.createCategory(form);
      setNotice(result.message);
      setForm({ ...form, name: "" });
      list.reload();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(category) {
    setBusyId(category.id);
    setError(null);

    try {
      const result = await financeApi.updateCategory(category.id, {
        is_active: !category.is_active,
      });
      setNotice(result.message);
      list.reload();
    } catch (err) {
      setError(err);
    } finally {
      setBusyId(null);
    }
  }

  const categories = list.data?.categories ?? [];

  return (
    <>
      <PageHeader
        eyebrow="Finance"
        title="Categories"
        description="Group money coming in and going out. Deactivate a category instead of deleting it so past records stay intact."
      />

      <Notice onClose={() => setNotice("")}>{notice}</Notice>

      <Card className="mb-6 p-5">
        <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-[1fr_180px_auto] sm:items-end">
          <Field label="New category">
            <input
              required
              maxLength={100}
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              placeholder="e.g. Outreach, Offerings"
              className={inputClass}
            />
          </Field>
          <Field label="Type">
            <select
              value={form.category_type}
              onChange={(event) => setForm({ ...form, category_type: event.target.value })}
              className={inputClass}
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
          </Field>
          <Button type="submit" loading={saving}>
            <Plus size={16} />
            Add
          </Button>
        </form>
        {error && (
          <div className="mt-4">
            <FormErrors error={error} />
          </div>
        )}
      </Card>

      {list.loading ? (
        <Loading />
      ) : list.error ? (
        <Notice type="error">{list.error}</Notice>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <CategoryGroup
            title="Income"
            tone="bg-[#3154A5]"
            rows={categories.filter((row) => row.category_type === "income")}
            onRename={setRenaming}
            onToggle={handleToggle}
            busyId={busyId}
          />
          <CategoryGroup
            title="Expenses"
            tone="bg-[#762A7D]"
            rows={categories.filter((row) => row.category_type === "expense")}
            onRename={setRenaming}
            onToggle={handleToggle}
            busyId={busyId}
          />
        </div>
      )}

      {renaming && (
        <RenameModal
          category={renaming}
          onClose={() => setRenaming(null)}
          onSaved={(message) => {
            setRenaming(null);
            setNotice(message);
            list.reload();
          }}
        />
      )}
    </>
  );
}

export default function FinanceCategories() {
  const { flags } = useOutletContext();

  return (
    <Guard allow={flags.canManageFinance}>
      <CategoriesContent />
    </Guard>
  );
}