import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  CalendarDays,
  ClipboardList,
  LogOut,
  RefreshCw,
  ShieldCheck,
  UserRound,
  Wallet,
  AlertCircle,
  ArrowRight,
  BookOpen,
} from "lucide-react";
import { useAuth } from "../Context/AuthContext";
import { leadershipApi } from "../api/leadershipApi.js";

const formatDate = (value) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-KE", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
};

const LeadershipDashboard = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [leadership, setLeadership] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = async () => {
    setLoading(true);
    setError("");

    try {
      const data = await leadershipApi.getMyDashboard();
      setLeadership(data.leadership ?? null);
    } catch (err) {
      setLeadership(null);
      setError(err.message || "Unable to load your leadership dashboard.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/signin");
    } catch (err) {
      setError(err.message || "Unable to log out. Please try again.");
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#3154A5]/20 border-t-[#3154A5]" />
          <p className="text-sm font-medium text-slate-500">
            Loading your leadership dashboard...
          </p>
        </div>
      </div>
    );
  }

  if (error || !leadership) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-600">
            <AlertCircle size={28} />
          </div>

          <h1 className="text-xl font-bold text-[#18366F]">
            Leadership dashboard unavailable
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-500">
            {error ||
              "You do not have an approved appointment in the active spiritual year. Contact the administration if you believe this is incorrect."}
          </p>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={loadDashboard}
              className="inline-flex items-center gap-2 rounded-lg bg-[#3154A5] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#243f83]"
            >
              <RefreshCw size={16} />
              Try again
            </button>

            <Link
              to="/learders"
              className="rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              View leadership
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const position = leadership.position ?? {};
  const spiritualYear = leadership.spiritual_year ?? {};
  const responsibilities = position.responsibilities;

  const responsibilityItems = Array.isArray(responsibilities)
    ? responsibilities
    : typeof responsibilities === "string"
      ? responsibilities
          .split(/\r?\n/)
          .map((item) => item.trim())
          .filter(Boolean)
      : [];

  const quickLinks = [
    {
      title: "Manage events",
      description: "Access your event management workspace.",
      icon: CalendarDays,
      path: "/leader/events",
      color: "bg-blue-50 text-[#3154A5]",
    },
    {
      title: "Submit requisition",
      description: "Request funds for approved ministry activities.",
      icon: Wallet,
      path: null,
      color: "bg-purple-50 text-[#762A7D]",
      comingSoon: true,
    },
    {
      title: "Ministry members",
      description: "Access members connected to your docket.",
      icon: UserRound,
      path: null,
      color: "bg-cyan-50 text-cyan-700",
      comingSoon: true,
    },
    {
      title: "My responsibilities",
      description: "Review your assigned leadership duties.",
      icon: ClipboardList,
      path: "#responsibilities",
      color: "bg-indigo-50 text-indigo-700",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#3154A5] text-white">
              <ShieldCheck size={24} />
            </div>

            <div>
              <p className="text-base font-extrabold text-[#18366F]">
                Leadership Portal
              </p>
              <p className="text-xs text-slate-500">
                JOOUST Christian Union
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-slate-700">
                {user?.full_name || "Leader"}
              </p>
              <p className="text-xs text-slate-500">Leadership account</p>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
            >
              <LogOut size={16} />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <section className="overflow-hidden rounded-2xl bg-[#3154A5] p-6 text-white shadow-sm sm:p-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div>
              <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold">
                <ShieldCheck size={14} />
                Approved leadership appointment
              </div>

              <p className="text-sm font-medium text-blue-100">
                Welcome back, {user?.full_name || "Leader"}
              </p>

              <h1 className="mt-2 text-2xl font-extrabold sm:text-3xl">
                {position.name || "Leadership Dashboard"}
              </h1>

              <p className="mt-2 max-w-xl text-sm leading-6 text-blue-100">
                Your leadership workspace for coordinating ministry
                responsibilities and serving the Christian Union.
              </p>
            </div>

            <div className="min-w-48 rounded-xl border border-white/20 bg-white/10 p-4">
              <p className="text-xs font-medium uppercase tracking-wider text-blue-100">
                Active spiritual year
              </p>
              <p className="mt-2 text-xl font-bold">
                {spiritualYear.name || "Current year"}
              </p>
              <p className="mt-2 text-xs text-blue-100">
                {formatDate(spiritualYear.start_date)} –{" "}
                {formatDate(spiritualYear.end_date)}
              </p>
            </div>
          </div>
        </section>

        <section className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Assigned position
              </p>
              <div className="rounded-lg bg-blue-50 p-2 text-[#3154A5]">
                <ShieldCheck size={20} />
              </div>
            </div>
            <p className="mt-4 text-lg font-bold text-[#18366F]">
              {position.name || "—"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Your approved executive role
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Appointment date
              </p>
              <div className="rounded-lg bg-purple-50 p-2 text-[#762A7D]">
                <CalendarDays size={20} />
              </div>
            </div>
            <p className="mt-4 text-lg font-bold text-[#18366F]">
              {formatDate(leadership.appointed_at)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Date your appointment was recorded
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:col-span-2 lg:col-span-1">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Appointment status
              </p>
              <div className="rounded-lg bg-green-50 p-2 text-green-600">
                <ShieldCheck size={20} />
              </div>
            </div>
            <p className="mt-4 text-lg font-bold capitalize text-green-700">
              {leadership.approval_status || "Approved"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Verified by the administration
            </p>
          </div>
        </section>

        <section className="mt-10">
          <div className="mb-5">
            <h2 className="text-xl font-bold text-[#18366F]">
              Your workspace
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Access the tools and information related to your leadership role.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {quickLinks.map((item) => {
              const Icon = item.icon;

              const content = (
                <>
                  <div className="flex items-start justify-between">
                    <div className={`rounded-xl p-3 ${item.color}`}>
                      <Icon size={22} />
                    </div>

                    {item.comingSoon ? (
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                        Coming soon
                      </span>
                    ) : (
                      <ArrowRight
                        size={18}
                        className="text-slate-400 transition group-hover:translate-x-1 group-hover:text-[#3154A5]"
                      />
                    )}
                  </div>

                  <h3 className="mt-5 font-bold text-[#18366F]">
                    {item.title}
                  </h3>

                  <p className="mt-2 text-sm leading-5 text-slate-500">
                    {item.description}
                  </p>
                </>
              );

              if (item.path && item.path !== "#responsibilities") {
                return (
                  <Link
                    key={item.title}
                    to={item.path}
                    className="group rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:border-[#3154A5]/30 hover:shadow-md"
                  >
                    {content}
                  </Link>
                );
              }

              if (item.path === "#responsibilities") {
                return (
                  <a
                    key={item.title}
                    href="#responsibilities"
                    className="group rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:border-[#3154A5]/30 hover:shadow-md"
                  >
                    {content}
                  </a>
                );
              }

              return (
                <div
                  key={item.title}
                  className="rounded-xl border border-slate-200 bg-white p-5 opacity-80 shadow-sm"
                >
                  {content}
                </div>
              );
            })}
          </div>
        </section>

        <section
          id="responsibilities"
          className="mt-10 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
        >
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-50 p-3 text-[#3154A5]">
              <BookOpen size={22} />
            </div>

            <div>
              <h2 className="text-lg font-bold text-[#18366F]">
                Your responsibilities
              </h2>
              <p className="text-sm text-slate-500">
                Duties recorded for your appointment.
              </p>
            </div>
          </div>

          {responsibilityItems.length > 0 ? (
            <ul className="mt-6 space-y-3">
              {responsibilityItems.map((item, index) => (
                <li
                  key={`${index}-${item}`}
                  className="flex items-start gap-3 rounded-lg bg-slate-50 p-4"
                >
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#3154A5]/10 text-xs font-bold text-[#3154A5]">
                    {index + 1}
                  </span>
                  <span className="text-sm leading-6 text-slate-700">
                    {item}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-6 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
              No specific responsibilities have been recorded for this
              appointment yet. Contact the administrator for clarification.
            </p>
          )}
        </section>

        <footer className="mt-10 border-t border-slate-200 py-6 text-center text-xs text-slate-400">
          JOOUST Christian Union · Leadership Portal
        </footer>
      </main>
    </div>
  );
};

export default LeadershipDashboard;