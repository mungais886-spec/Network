import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Banknote, CheckSquare, History, Pencil, Plus, Search, XCircle } from "lucide-react";
import { financeApi } from "../../api/financeApi.js";
import {
  HistoryModal,
  PayModal,
  RequisitionFormModal,
  ReviewModal,
} from "../../Components/finance/RequisitionModals.jsx";
import {
  Button,
  Card,
  EmptyState,
  Guard,
  Loading,
  Modal,
  Notice,
  PageHeader,
  Pagination,
  StatusBadge,
  formatDate,
  formatMoney,
  inputClass,
  useFetch,
} from "../../Components/finance/financeUi.jsx";

const statusOptions = ["pending", "approved", "rejected", "paid", "cancelled"];

function CancelModal({ requisition, onClose, onSaved }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleCancel() {
    setSaving(true);
    setError("");

    try {
      const result = await financeApi.cancelRequisition(requisition.id);
      onSaved(result.message);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <Modal title="Cancel requisition" onClose={onClose}>
      <p className="text-sm text-slate-600">
        Cancel <span className="font-bold text-[#18366F]">{requisition.title}</span>? You will not be able to reopen it, but you can submit a new one.
      </p>
      {error && (
        <div className="mt-4">
          <Notice type="error">{error}</Notice>
        </div>
      )}
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="outline" onClick={onClose}>
          Keep it
        </Button>
        <Button variant="danger" loading={saving} onClick={handleCancel}>
          Cancel requisition
        </Button>
      </div>
    </Modal>
  );
}

function RequisitionCard({ requisition, member, access, onAction }) {
  const isOwner = requisition.requested_by === member.id;
  const canManage = access?.canManageFinance;

  const canEdit = isOwner && requisition.status === "pending";
  const canReview = canManage && !isOwner && requisition.status === "pending";
  const canPay = canManage && !isOwner && requisition.status === "approved";

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-[#18366F]">{requisition.title}</h3>
            <StatusBadge status={requisition.status} />
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {canManage && <>{requisition.requester_name} · </>}
            Submitted {formatDate(requisition.created_at)}
            {requisition.reviewer_name && <> · Reviewed by {requisition.reviewer_name}</>}
          </p>
        </div>
        <p className="text-xl font-extrabold text-[#762A7D]">
          {formatMoney(requisition.amount)}
        </p>
      </div>

      <p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-600">
        {requisition.description}
      </p>

      {requisition.review_comment && (
        <p className="mt-3 rounded-lg border-l-4 border-[#5BC0E3] bg-[#F7F9FD] px-3 py-2 text-sm text-slate-700">
          <span className="font-semibold text-[#18366F]">Review note: </span>
          {requisition.review_comment}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {canReview && (
          <Button size="sm" onClick={() => onAction("review", requisition)}>
            <CheckSquare size={14} />
            Review
          </Button>
        )}
        {canPay && (
          <Button size="sm" variant="purple" onClick={() => onAction("pay", requisition)}>
            <Banknote size={14} />
            Record payment
          </Button>
        )}
        {canEdit && (
          <Button size="sm" variant="outline" onClick={() => onAction("edit", requisition)}>
            <Pencil size={14} />
            Edit
          </Button>
        )}
        {canEdit && (
          <Button size="sm" variant="ghost" onClick={() => onAction("cancel", requisition)}>
            <XCircle size={14} />
            Cancel
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={() => onAction("history", requisition)}>
          <History size={14} />
          History
        </Button>
      </div>
    </Card>
  );
}

function RequisitionsContent({ member, flags }) {
  const [draft, setDraft] = useState({ status: "", search: "" });
  const [applied, setApplied] = useState({ status: "", search: "" });
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState(null);
  const [notice, setNotice] = useState("");

  const list = useFetch(
    () => financeApi.requisitions({ ...applied, page, limit: 10 }),
    [applied, page]
  );

  function applyFilters(event) {
    event.preventDefault();
    setApplied(draft);
    setPage(1);
  }

  function handleSaved(message) {
    setModal(null);
    setNotice(message);
    list.reload();
  }

  const access = list.data?.access;
  const managing = access?.canManageFinance;

  return (
    <>
      <PageHeader
        eyebrow="Finance"
        title={managing ? "Requisitions" : "My requisitions"}
        description={
          managing
            ? "Review requests from leaders, then record payment once approved."
            : "Request funds for your ministry and track where each request stands."
        }
        actions={
          flags.canRequest && (
            <Button onClick={() => setModal({ type: "create" })}>
              <Plus size={16} />
              New requisition
            </Button>
          )
        }
      />

      <Notice onClose={() => setNotice("")}>{notice}</Notice>

      <Card className="mb-5 p-4">
        <form onSubmit={applyFilters} className="grid gap-3 sm:grid-cols-[1fr_180px_auto]">
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-3 top-3 text-slate-400" />
            <input
              value={draft.search}
              onChange={(event) => setDraft({ ...draft, search: event.target.value })}
              placeholder="Search title or description…"
              className={`${inputClass} pl-9`}
            />
          </div>
          <select
            value={draft.status}
            onChange={(event) => setDraft({ ...draft, status: event.target.value })}
            className={`${inputClass} capitalize`}
            aria-label="Status"
          >
            <option value="">All statuses</option>
            {statusOptions.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
          <Button type="submit" variant="accent">
            Apply
          </Button>
        </form>
      </Card>

      {list.loading ? (
        <Loading />
      ) : list.error ? (
        <Notice type="error">{list.error}</Notice>
      ) : list.data.requisitions.length === 0 ? (
        <Card>
          <EmptyState
            title="No requisitions found"
            description={
              flags.canRequest
                ? "Submit a new requisition to get started."
                : "Nothing matches these filters."
            }
          />
        </Card>
      ) : (
        <>
          <div className="space-y-4">
            {list.data.requisitions.map((requisition) => (
              <RequisitionCard
                key={requisition.id}
                requisition={requisition}
                member={member}
                access={access}
                onAction={(type, item) => setModal({ type, requisition: item })}
              />
            ))}
          </div>
          <Card className="mt-4 overflow-hidden">
            <Pagination
              page={list.data.pagination.page}
              totalPages={list.data.pagination.totalPages}
              onChange={setPage}
            />
          </Card>
        </>
      )}

      {modal?.type === "create" && (
        <RequisitionFormModal onClose={() => setModal(null)} onSaved={handleSaved} />
      )}
      {modal?.type === "edit" && (
        <RequisitionFormModal
          requisition={modal.requisition}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      )}
      {modal?.type === "review" && (
        <ReviewModal
          requisition={modal.requisition}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      )}
      {modal?.type === "pay" && (
        <PayModal
          requisition={modal.requisition}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      )}
      {modal?.type === "cancel" && (
        <CancelModal
          requisition={modal.requisition}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      )}
      {modal?.type === "history" && (
        <HistoryModal requisition={modal.requisition} onClose={() => setModal(null)} />
      )}
    </>
  );
}

export default function FinanceRequisitions() {
  const { member, flags } = useOutletContext();

  return (
    <Guard allow={flags.canViewRequisitions}>
      <RequisitionsContent member={member} flags={flags} />
    </Guard>
  );
}