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
  Users,
  Crown,
  Clock3,
  Home,
  ChevronRight,
  Menu,
  X,
} from "lucide-react";
import { useAuth } from "../Context/AuthContext";
import { leadershipApi } from "../api/leadershipApi.js";
import LeaderRequisitionForm from "../Components/LeaderRequisitionForm.jsx";
import LeaderMemberManagement from "../Components/LeaderMemberManagment.jsx";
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const loadDashboard = async () => {
    setLoading(true);
    setError("");

    try {
      const data = await leadershipApi.getMyDashboard();
      setLeadership(data?.leadership ?? null);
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
      navigate("/signin", { replace: true });
    } catch (err) {
      setError(err.message || "Unable to log out. Please try again.");
    }
  };

  const goToProfile = () => {
    setMobileMenuOpen(false);
    navigate("/profile");
  };

  const goHome = () => {
    setMobileMenuOpen(false);
    navigate("/");
  };

  const scrollToSection = (id) => {
    setMobileMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#3154A5]/10">
            <RefreshCw size={26} className="animate-spin text-[#3154A5]" />
          </div>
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
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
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
              className="inline-flex items-center gap-2 rounded-xl bg-[#3154A5] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#243F83]"
            >
              <RefreshCw size={16} />
              Try again
            </button>

            <button
              type="button"
              onClick={goHome}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              <Home size={16} />
              Back to Home
            </button>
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
      title: "Member Management",
      description: "View registered members and event registrations.",
      icon: Users,
      action: "Open workspace",
      color: "bg-cyan-50 text-cyan-700",
      section: "member-management",
    },
    {
      title: "Manage Events",
      description: "Access your event management workspace.",
      icon: CalendarDays,
      action: "Open workspace",
      color: "bg-blue-50 text-[#3154A5]",
      path: "/leader/events",
    },
    {
      title: "Submit Requisition",
      description: "Request funds for approved ministry activities.",
      icon: Wallet,
      action: "Submit request",
      color: "bg-purple-50 text-[#762A7D]",
      section: "requisition",
    },
    {
      title: "My Responsibilities",
      description: "Review your assigned leadership duties.",
      icon: ClipboardList,
      action: "View duties",
      color: "bg-indigo-50 text-indigo-700",
      section: "responsibilities",
    },
  ];

  return (
    <div className="min-h-screen bg-[#F5F7FC]">
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white shadow-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#3154A5] text-white">
              <Crown size={23} />
            </div>

            <div>
              <p className="text-base font-extrabold tracking-tight text-[#18366F]">
                Leadership Portal
              </p>
              <p className="text-xs text-slate-500">JOOUST Christian Union</p>
            </div>
          </Link>

          <nav className="hidden items-center gap-2 md:flex">
            <button
              type="button"
              onClick={goHome}
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-blue-50 hover:text-[#3154A5]"
            >
              <Home size={17} />
              Home
            </button>

            <button
              type="button"
              onClick={goToProfile}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-[#3154A5]/30 hover:bg-blue-50 hover:text-[#3154A5]"
            >
              <UserRound size={17} />
              My Profile
            </button>

            <div className="mx-1 h-8 w-px bg-slate-200" />

            <div className="hidden text-right lg:block">
              <p className="text-sm font-bold text-[#18366F]">
                {user?.full_name || "Leader"}
              </p>
              <p className="text-xs text-slate-500">Leadership account</p>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 rounded-xl bg-[#762A7D] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#8D3695]"
            >
              <LogOut size={16} />
              Logout
            </button>
          </nav>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-[#3154A5] transition hover:bg-blue-50 md:hidden"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
          >
            {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-slate-100 bg-white p-4 shadow-lg md:hidden">
            <div className="mb-3 border-b border-slate-100 px-2 pb-3">
              <p className="text-sm font-bold text-[#18366F]">
                {user?.full_name || "Leader"}
              </p>
              <p className="text-xs text-slate-500">Leadership account</p>
            </div>

            <div className="space-y-1">
              <button
                type="button"
                onClick={goHome}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-slate-600 hover:bg-blue-50 hover:text-[#3154A5]"
              >
                <Home size={18} />
                Back to Home
              </button>

              <button
                type="button"
                onClick={goToProfile}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-slate-600 hover:bg-blue-50 hover:text-[#3154A5]"
              >
                <UserRound size={18} />
                My Profile
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-red-600 hover:bg-red-50"
              >
                <LogOut size={18} />
                Logout
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <section className="relative overflow-hidden rounded-3xl bg-[#3154A5] p-6 text-white shadow-lg shadow-[#3154A5]/10 sm:p-9">
          <div className="absolute -right-16 -top-24 h-72 w-72 rounded-full border-[35px] border-white/[0.06]" />
          <div className="absolute -bottom-32 right-40 h-64 w-64 rounded-full bg-[#762A7D]/30 blur-3xl" />

          <div className="relative flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white">
                <ShieldCheck size={15} className="text-[#5BC0E3]" />
                Approved leadership appointment
              </div>

              <p className="text-sm font-medium text-blue-100">
                Welcome back, {user?.full_name || "Leader"}
              </p>

              <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
                {position.name || "Leadership Dashboard"}
              </h1>

              <p className="mt-3 max-w-xl text-sm leading-7 text-blue-100">
                Your leadership workspace for coordinating ministry
                responsibilities, serving members and advancing the work of the
                Christian Union.
              </p>

              <button
                type="button"
                onClick={() => scrollToSection("workspace")}
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#5BC0E3] px-5 py-3 text-sm font-bold text-[#17366F] transition hover:bg-white"
              >
                Explore workspace
                <ArrowRight size={17} />
              </button>
            </div>

            <div className="relative rounded-2xl border border-white/20 bg-white/10 p-5 backdrop-blur-sm lg:min-w-[260px]">
              <div className="flex items-center gap-2 text-blue-100">
                <CalendarDays size={16} />
                <p className="text-xs font-bold uppercase tracking-wider">
                  Active spiritual year
                </p>
              </div>

              <p className="mt-3 text-2xl font-extrabold">
                {spiritualYear.name || "Current year"}
              </p>

              <div className="mt-4 flex items-center gap-2 text-xs text-blue-100">
                <Clock3 size={14} />
                {formatDate(spiritualYear.start_date)} –{" "}
                {formatDate(spiritualYear.end_date)}
              </div>
            </div>
          </div>
        </section>

        <section className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Assigned position
              </p>
              <div className="rounded-xl bg-blue-50 p-2.5 text-[#3154A5]">
                <Crown size={21} />
              </div>
            </div>
            <p className="mt-4 text-xl font-extrabold text-[#18366F]">
              {position.name || "—"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Your approved executive role
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Appointment date
              </p>
              <div className="rounded-xl bg-purple-50 p-2.5 text-[#762A7D]">
                <CalendarDays size={21} />
              </div>
            </div>
            <p className="mt-4 text-xl font-extrabold text-[#18366F]">
              {formatDate(leadership.appointed_at)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Date your appointment was recorded
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Appointment status
              </p>
              <div className="rounded-xl bg-green-50 p-2.5 text-green-600">
                <ShieldCheck size={21} />
              </div>
            </div>
            <p className="mt-4 text-xl font-extrabold capitalize text-green-700">
              {leadership.approval_status || "Approved"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Verified by the administration
            </p>
          </div>
        </section>

        <section id="workspace" className="mt-12 scroll-mt-24">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#762A7D]">
                Leadership tools
              </p>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#18366F]">
                Your workspace
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Access the tools and information related to your ministry.
              </p>
            </div>

            <button
              type="button"
              onClick={loadDashboard}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600 transition hover:border-[#3154A5]/30 hover:text-[#3154A5]"
            >
              <RefreshCw size={15} />
              Refresh
            </button>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {quickLinks.map((item) => {
              const Icon = item.icon;

              const content = (
                <>
                  <div className="flex items-start justify-between">
                    <div className={`rounded-xl p-3 ${item.color}`}>
                      <Icon size={23} />
                    </div>

                    {item.disabled ? (
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                        Coming soon
                      </span>
                    ) : (
                      <ArrowRight
                        size={19}
                        className="text-slate-400 transition group-hover:translate-x-1 group-hover:text-[#3154A5]"
                      />
                    )}
                  </div>

                  <h3 className="mt-5 font-bold text-[#18366F]">
                    {item.title}
                  </h3>

                  <p className="mt-2 min-h-10 text-sm leading-5 text-slate-500">
                    {item.description}
                  </p>

                  <div className="mt-5 flex items-center gap-1 text-xs font-bold text-[#3154A5]">
                    {item.action}
                    {!item.disabled && <ChevronRight size={15} />}
                  </div>
                </>
              );

              const className =
                "group flex min-h-[210px] flex-col rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition duration-200 hover:-translate-y-1 hover:border-[#3154A5]/30 hover:shadow-lg";

              if (item.path) {
                return (
                  <Link key={item.title} to={item.path} className={className}>
                    {content}
                  </Link>
                );
              }

              if (item.section) {
                return (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => scrollToSection(item.section)}
                    className={className}
                  >
                    {content}
                  </button>
                );
              }

              return (
                <div
                  key={item.title}
                  className={`${className} cursor-not-allowed opacity-80`}
                >
                  {content}
                </div>
              );
            })}
          </div>
        </section>

        <section id="member-management" className="mt-12 scroll-mt-24">
          <LeaderMemberManagement />
        </section>

        <section id="requisition" className="mt-12 scroll-mt-24">
          <div className="mb-5">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#762A7D]">
              Financial requests
            </p>
            <h2 className="mt-1 text-2xl font-extrabold text-[#18366F]">
              Requisition workspace
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Submit funding requests for your ministry activities.
            </p>
          </div>

          <LeaderRequisitionForm />
        </section>

        <section
          id="responsibilities"
          className="mt-12 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
        >
          <div className="border-b border-slate-100 px-6 py-6 sm:px-8">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-blue-50 p-3 text-[#3154A5]">
                <BookOpen size={22} />
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#762A7D]">
                  Your appointment
                </p>
                <h2 className="mt-1 text-xl font-extrabold text-[#18366F]">
                  Your responsibilities
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Duties recorded for your leadership position.
                </p>
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-8">
            {responsibilityItems.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {responsibilityItems.map((item, index) => (
                  <div
                    key={`${index}-${item}`}
                    className="flex items-start gap-3 rounded-xl border border-slate-100 bg-[#F8FAFE] p-4"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#3154A5]/10 text-xs font-extrabold text-[#3154A5]">
                      {String(index + 1).padStart(2, "0")}
                    </span>

                    <span className="pt-1 text-sm leading-6 text-slate-700">
                      {item}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl bg-slate-50 p-6 text-center">
                <ClipboardList size={28} className="mx-auto text-slate-400" />
                <p className="mt-3 text-sm font-semibold text-slate-600">
                  No responsibilities recorded
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Contact the administrator for clarification about your
                  assigned duties.
                </p>
              </div>
            )}
          </div>
        </section>

        <footer className="mt-12 border-t border-slate-200 py-7 text-center">
          <p className="text-xs font-semibold tracking-wide text-slate-500">
            NETWORK EVANGELISTIC TEAM · JOOUST CHAPTER
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Expanding the Kingdom of God
          </p>

          <button
            type="button"
            onClick={goHome}
            className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-[#3154A5] transition hover:text-[#762A7D]"
          >
            <Home size={14} />
            Return to homepage
          </button>
        </footer>
      </main>
    </div>
  );
};

export default LeadershipDashboard;
