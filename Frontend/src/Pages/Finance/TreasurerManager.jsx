
import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { ShieldCheck, UserMinus } from "lucide-react";
import { financeApi } from "../../api/financeApi.js";
import {
  Button,
  Card,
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

function TreasurerContent() {
  const data = useFetch(() => financeApi.treasurer(), []);
  const [selected, setSelected] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(false);

  async function refreshData() {
    await data.reload();
  }

  async function handleAssign(event) {
    event.preventDefault();

    if (!selected || saving) return;

    setSaving(true);
    setError(null);
    setNotice("");

    try {
      const result = await financeApi.assignTreasurer(Number(selected));

      setNotice(result.message || "Treasurer appointed successfully.");
      setSelected("");
      await refreshData();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove() {
    if (saving) return;

    setSaving(true);
    setError(null);
    setNotice("");

    try {
      const result = await financeApi.removeTreasurer();

      setNotice(result.message || "Treasurer removed successfully.");
      setConfirmRemove(false);
      await refreshData();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  if (data.loading) return <Loading />;

  if (data.error) {
    return <Notice type="error">{data.error}</Notice>;
  }

  const { treasurer, eligible_leaders: leaders = [] } = data.data;

  const availableLeaders = leaders.filter(
    (leader) => Number(leader.id) !== Number(treasurer?.member_id)
  );

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Treasurer"
        description="Manage the appointed treasurer. Only one leader can hold the treasurer position at a time."
      />

      {notice && (
        <Notice onClose={() => setNotice("")}>
          {notice}
        </Notice>
      )}

      {error && (
        <div className="mb-5">
          <FormErrors error={error} />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            Current treasurer
          </h2>

          {treasurer ? (
            <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#3154A5]/10 text-[#3154A5]">
                  <ShieldCheck size={24} />
                </div>

                <div className="min-w-0">
                  <p className="font-bold text-[#18366F]">
                    {treasurer.full_name}
                  </p>
                  <p className="break-all text-sm text-slate-500">
                    {treasurer.email}
                  </p>
                  {treasurer.assigned_at && (
                    <p className="mt-1 text-xs text-slate-400">
                      Appointed:{" "}
                      {new Date(treasurer.assigned_at).toLocaleDateString()}
                    </p>
                  )}
                </div>
              </div>

              <Button
                variant="outline"
                size="sm"
                disabled={saving}
                onClick={() => setConfirmRemove(true)}
              >
                <UserMinus size={14} />
                Remove
              </Button>
            </div>
          ) : (
            <p className="mt-4 text-sm text-slate-600">
              No treasurer is currently assigned. The position is vacant.
            </p>
          )}
        </Card>

        <Card className="p-6">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            {treasurer ? "Replace treasurer" : "Assign treasurer"}
          </h2>

          {availableLeaders.length > 0 ? (
            <form onSubmit={handleAssign} className="mt-4 space-y-4">
              <Field label="Leader">
                <select
                  required
                  value={selected}
                  disabled={saving}
                  onChange={(event) => setSelected(event.target.value)}
                  className={inputClass}
                >
                  <option value="">Select a leader</option>

                  {availableLeaders.map((leader) => (
                    <option key={leader.id} value={leader.id}>
                      {leader.full_name} — {leader.email}
                    </option>
                  ))}
                </select>
              </Field>

              <Button
                type="submit"
                loading={saving}
                disabled={!selected || saving}
              >
                {treasurer ? "Replace treasurer" : "Assign treasurer"}
              </Button>
            </form>
          ) : (
            <p className="mt-4 text-sm text-slate-600">
              {treasurer
                ? "There are no other leaders available for replacement."
                : "No leaders are currently available for appointment."}
            </p>
          )}
        </Card>
      </div>

      {confirmRemove && (
        <Modal
          title="Remove treasurer"
          onClose={() => !saving && setConfirmRemove(false)}
        >
          <p className="text-sm text-slate-600">
            {treasurer?.full_name} will lose the finance.manage permission
            granted through this appointment. The treasurer position will
            become vacant.
          </p>

          <div className="mt-6 flex justify-end gap-3">
            <Button
              variant="outline"
              disabled={saving}
              onClick={() => setConfirmRemove(false)}
            >
              Cancel
            </Button>

            <Button
              variant="danger"
              loading={saving}
              disabled={saving}
              onClick={handleRemove}
            >
              Remove treasurer
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}

export default function TreasurerManager() {
  const { flags } = useOutletContext();

  return (
    <Guard allow={flags.isAdmin}>
      <TreasurerContent />
    </Guard>
  );
}
