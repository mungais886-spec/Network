
import { useEffect } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ChartColumn,
  FileText,
  LayoutDashboard,
  LogOut,
  Receipt,
  ScrollText,
  Tags,
  UserCog,
  Wallet,
} from "lucide-react";
import { financeApi } from "../../api/financeApi.js";
import {
  Forbidden,
  Loading,
  useFetch,
} from "../../Components/finance/financeUi.jsx";

function buildFlags(member) {
  const permissions = member.permissions ?? [];
  const isAdmin = member.role === "admin";
  const isLeader = member.role === "leader";
  const isTreasurer =
    member.is_treasurer ??
    (isLeader && permissions.includes("finance.manage"));

  return {
    isAdmin,
    isLeader,
    isTreasurer,
    canManageFinance: isAdmin || isTreasurer,
    canRequest: isLeader && permissions.includes("requisitions.create"),
    canViewRequisitions:
      isAdmin ||
      isTreasurer ||
      (isLeader && permissions.includes("requisitions.view")),
  };
}

export default function FinanceShell() {
  const navigate = useNavigate();
  const { data, error, status, loading } = useFetch(
    () => financeApi.me(),
    []
  );

  useEffect(() => {
    if (status === 401) {
      navigate("/signin", { replace: true });
    }
  }, [status, navigate]);

  if (loading) {
    return <Loading label="Opening finance…" />;
  }

  if (!data?.member) {
    return (
      <div className="min-h-screen bg-[#F7F9FD] p-6">
        <Forbidden message={error || "Please sign in to continue."} />
      </div>
    );
  }

  const member = data.member;
  const flags = buildFlags(member);

  const links = [
    {
      to: "/finance",
      label: "Overview",
      icon: LayoutDashboard,
      show: flags.canManageFinance,
      end: true,
    },
    {
      to: "/finance/transactions",
      label: "Transactions",
      icon: Receipt,
      show: flags.canManageFinance,
    },
    {
      to: "/finance/reports",
      label: "Finance Reports",
      icon: ChartColumn,
      show: flags.canManageFinance,
    },
    {
      to: "/finance/requisitions",
      label: "Requisitions",
      icon: FileText,
      show: flags.canViewRequisitions,
    },
    {
      to: "/finance/categories",
      label: "Categories",
      icon: Tags,
      show: flags.canManageFinance,
    },
    {
      to: "/finance/giving",
      label: "Giving & Payments",
      icon: Wallet,
      show: flags.canManageFinance,
    },
    {
      to: "/finance/audit",
      label: "Audit Log",
      icon: ScrollText,
      show: flags.isAdmin,
    },
    {
      to: "/finance/treasurer",
      label: "Treasurer",
      icon: UserCog,
      show: flags.isAdmin,
    },
  ].filter((link) => link.show);

  async function handleSignOut() {
    try {
      await financeApi.logout();
    } finally {
      navigate("/signin", { replace: true });
    }
  }

  const roleLabel = flags.isAdmin
    ? "Administrator"
    : flags.isTreasurer
      ? "Treasurer"
      : "Leader";

  return (
    <div className="min-h-screen bg-[#F7F9FD]">
      <header className="border-b-4 border-[#762A7D] bg-[#18366F] text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#5BC0E3]">
              Network Evangelistic Team · JOOUST
            </p>
            <p className="text-lg font-extrabold">Finance</p>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold">{member.full_name}</p>
              <p className="text-xs text-white/70">{roleLabel}</p>
            </div>

            <button
              type="button"
              onClick={() => navigate("/")}
              className="rounded-lg border border-white/30 p-2 transition hover:bg-white/10"
              aria-label="Back to site"
              title="Back to site"
            >
              <ArrowLeft size={17} />
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              className="rounded-lg border border-white/30 p-2 transition hover:bg-[#762A7D]"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-6 sm:px-8 lg:flex-row">
        <nav
          aria-label="Finance sections"
          className="flex gap-2 overflow-x-auto lg:sticky lg:top-6 lg:w-56 lg:shrink-0 lg:flex-col lg:self-start"
        >
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex shrink-0 items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                  isActive
                    ? "bg-[#3154A5] text-white shadow-md shadow-[#3154A5]/25"
                    : "bg-white text-[#18366F] hover:bg-[#3154A5]/10"
                }`
              }
            >
              <Icon size={17} />
              {label}
            </NavLink>
          ))}
        </nav>

        <main className="min-w-0 flex-1">
          {links.length === 0 ? (
            <Forbidden message="Your account has no finance access yet. Ask the administrator." />
          ) : (
            <Outlet context={{ member, flags }} />
          )}
        </main>
      </div>
    </div>
  );
}