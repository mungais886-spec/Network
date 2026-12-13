import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { financeApi } from "../../api/financeApi.js";
import {
  Card,
  EmptyState,
  Guard,
  Loading,
  Notice,
  PageHeader,
  Pagination,
  formatDateTime,
  inputClass,
  useFetch,
} from "../../Components/finance/financeUi.jsx";

const entityOptions = [
  { value: "", label: "Everything" },
  { value: "requisition", label: "Requisitions" },
  { value: "transaction", label: "Transactions" },
  { value: "finance_transaction", label: "Requisition payments" },
  { value: "finance_category", label: "Categories" },
  { value: "treasurer", label: "Treasurer changes" },
];

function readDetails(details) {
  if (typeof details === "string") {
    try {
      return JSON.parse(details);
    } catch {
      return details;
    }
  }

  return details;
}

function AuditContent() {
  const [entityType, setEntityType] = useState("");
  const [page, setPage] = useState(1);

  const list = useFetch(
    () => financeApi.auditLogs({ entity_type: entityType, page, limit: 20 }),
    [entityType, page]
  );

  return (
    <>
      <PageHeader
        eyebrow="Finance"
        title="Audit log"
        description="A permanent record of who did what. Entries cannot be edited or removed."
        actions={
          <select
            value={entityType}
            onChange={(event) => {
              setEntityType(event.target.value);
              setPage(1);
            }}
            className={`${inputClass} w-56`}
            aria-label="Filter by type"
          >
            {entityOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        }
      />

      <Card className="overflow-hidden">
        {list.loading ? (
          <Loading />
        ) : list.error ? (
          <div className="p-5">
            <Notice type="error">{list.error}</Notice>
          </div>
        ) : list.data.logs.length === 0 ? (
          <EmptyState title="No activity yet" />
        ) : (
          <>
            <ul className="divide-y divide-slate-100">
              {list.data.logs.map((log) => (
                <li key={log.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-bold text-[#18366F]">{log.action}</p>
                    <p className="text-xs text-slate-500">{formatDateTime(log.created_at)}</p>
                  </div>
                  <p className="mt-1 text-sm text-slate-600">
                    {log.user_name || "Unknown user"} · {log.entity_type} #{log.entity_id}
                  </p>
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs font-semibold text-[#3154A5] hover:text-[#762A7D]">
                      View details
                    </summary>
                    <pre className="mt-2 max-h-64 overflow-auto rounded-lg bg-[#F7F9FD] p-3 text-xs text-slate-700">
                      {JSON.stringify(readDetails(log.details), null, 2)}
                    </pre>
                  </details>
                </li>
              ))}
            </ul>
            <Pagination
              page={list.data.pagination.page}
              totalPages={list.data.pagination.total_pages}
              onChange={setPage}
            />
          </>
        )}
      </Card>
    </>
  );
}

export default function FinanceAudit() {
  const { flags } = useOutletContext();

  return (
    <Guard allow={flags.canManageFinance}>
      <AuditContent />
    </Guard>
  );
}