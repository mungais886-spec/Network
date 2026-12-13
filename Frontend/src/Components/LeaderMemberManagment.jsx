
import { useEffect, useMemo, useState } from "react";
import {
  Users,
  Search,
  CalendarDays,
  RefreshCw,
  Phone,
  UserRound,
  AlertCircle,
  ClipboardList,
  ChevronDown,
} from "lucide-react";
import { leadershipApi } from "../api/leadershipApi.js";

const LeaderMemberManagement = () => {
  const [activeTab, setActiveTab] = useState("members");
  const [members, setMembers] = useState([]);
  const [events, setEvents] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [selectedEvent, setSelectedEvent] = useState("");
  const [search, setSearch] = useState("");
  const [membersLoading, setMembersLoading] = useState(true);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [registrationsLoading, setRegistrationsLoading] = useState(false);
  const [membersError, setMembersError] = useState("");
  const [eventsError, setEventsError] = useState("");
  const [registrationsError, setRegistrationsError] = useState("");

  const loadMembers = async () => {
    setMembersLoading(true);
    setMembersError("");

    try {
      const data = await leadershipApi.getMembers();
      setMembers(data.members ?? []);
    } catch (error) {
      setMembersError(error.message || "Unable to load members.");
    } finally {
      setMembersLoading(false);
    }
  };

  const loadEvents = async () => {
    setEventsLoading(true);
    setEventsError("");

    try {
      const data = await leadershipApi.getEvents();
      const publishedEvents = data.events ?? [];

      setEvents(publishedEvents);

      if (publishedEvents.length > 0) {
        setSelectedEvent(String(publishedEvents[0].id));
      }
    } catch (error) {
      setEventsError(error.message || "Unable to load events.");
    } finally {
      setEventsLoading(false);
    }
  };

  const loadRegistrations = async (eventId) => {
    if (!eventId) {
      setRegistrations([]);
      return;
    }

    setRegistrationsLoading(true);
    setRegistrationsError("");

    try {
      const data = await leadershipApi.getEventRegistrations(eventId);
      setRegistrations(data.registrations ?? []);
    } catch (error) {
      setRegistrations([]);
      setRegistrationsError(
        error.message || "Unable to load event registrations.",
      );
    } finally {
      setRegistrationsLoading(false);
    }
  };

  useEffect(() => {
    loadMembers();
    loadEvents();
  }, []);

  useEffect(() => {
    if (selectedEvent) {
      loadRegistrations(selectedEvent);
    } else {
      setRegistrations([]);
    }
  }, [selectedEvent]);

  const filteredMembers = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) return members;

    return members.filter((member) => {
      const name = String(member.full_name ?? "").toLowerCase();
      const phone = String(member.phone ?? "").toLowerCase();

      return name.includes(term) || phone.includes(term);
    });
  }, [members, search]);

  const selectedEventDetails = events.find(
    (event) => String(event.id) === String(selectedEvent),
  );

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 px-5 py-6 sm:px-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-50 p-3 text-[#3154A5]">
              <Users size={23} />
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#762A7D]">
                Member services
              </p>
              <h2 className="mt-1 text-xl font-extrabold text-[#18366F]">
                Member Management
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                View registered members and event attendance.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              loadMembers();
              loadEvents();

              if (selectedEvent) {
                loadRegistrations(selectedEvent);
              }
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-[#3154A5]/30 hover:text-[#3154A5]"
          >
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>
      </div>

      <div className="border-b border-slate-100 px-5 sm:px-7">
        <div className="flex gap-6">
          <button
            type="button"
            onClick={() => setActiveTab("members")}
            className={`border-b-2 py-4 text-sm font-bold transition ${
              activeTab === "members"
                ? "border-[#3154A5] text-[#3154A5]"
                : "border-transparent text-slate-500 hover:text-[#3154A5]"
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <Users size={17} />
              All Members
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("registrations")}
            className={`border-b-2 py-4 text-sm font-bold transition ${
              activeTab === "registrations"
                ? "border-[#3154A5] text-[#3154A5]"
                : "border-transparent text-slate-500 hover:text-[#3154A5]"
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <CalendarDays size={17} />
              Event Registrations
            </span>
          </button>
        </div>
      </div>

      <div className="p-5 sm:p-7">
        {activeTab === "members" && (
          <div>
            <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h3 className="font-bold text-[#18366F]">
                  Registered CU Members
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  {members.length} registered member
                  {members.length === 1 ? "" : "s"}
                </p>
              </div>

              <div className="relative w-full sm:max-w-xs">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search name or phone..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-[#3154A5] focus:ring-2 focus:ring-[#3154A5]/10"
                />
              </div>
            </div>

            {membersLoading ? (
              <div className="flex items-center justify-center gap-3 rounded-xl bg-slate-50 py-12 text-sm text-slate-500">
                <RefreshCw size={18} className="animate-spin text-[#3154A5]" />
                Loading registered members...
              </div>
            ) : membersError ? (
              <div className="rounded-xl border border-red-100 bg-red-50 p-5 text-sm text-red-700">
                <div className="flex items-center gap-2 font-semibold">
                  <AlertCircle size={17} />
                  Unable to load members
                </div>
                <p className="mt-2">{membersError}</p>
                <button
                  type="button"
                  onClick={loadMembers}
                  className="mt-3 font-bold underline"
                >
                  Try again
                </button>
              </div>
            ) : filteredMembers.length === 0 ? (
              <div className="rounded-xl bg-slate-50 px-5 py-12 text-center">
                <Users size={30} className="mx-auto text-slate-400" />
                <p className="mt-3 font-semibold text-slate-600">
                  {search ? "No matching members found" : "No members found"}
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  {search
                    ? "Try another name or phone number."
                    : "Registered members will appear here."}
                </p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <div className="grid grid-cols-[1fr_1fr] gap-3 bg-[#F5F7FC] px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-500 sm:px-5">
                  <span>Full name</span>
                  <span>Phone number</span>
                </div>

                <div className="divide-y divide-slate-100">
                  {filteredMembers.map((member, index) => (
                    <div
                      key={`${member.full_name}-${member.phone}-${index}`}
                      className="grid grid-cols-[1fr_1fr] gap-3 px-4 py-4 transition hover:bg-slate-50 sm:px-5"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#3154A5]">
                          <UserRound size={17} />
                        </div>
                        <span className="break-words text-sm font-semibold text-[#18366F]">
                          {member.full_name || "—"}
                        </span>
                      </div>

                      <div className="flex min-w-0 items-center gap-2 text-sm text-slate-600">
                        <Phone
                          size={15}
                          className="shrink-0 text-slate-400"
                        />
                        <span className="break-all">
                          {member.phone || "Not provided"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === "registrations" && (
          <div>
            <div className="mb-5">
              <h3 className="font-bold text-[#18366F]">
                Event Attendance
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                View members with confirmed registrations for an event.
              </p>
            </div>

            {eventsLoading ? (
              <div className="flex items-center gap-3 rounded-xl bg-slate-50 py-10 justify-center text-sm text-slate-500">
                <RefreshCw size={18} className="animate-spin text-[#3154A5]" />
                Loading events...
              </div>
            ) : eventsError ? (
              <div className="rounded-xl border border-red-100 bg-red-50 p-5 text-sm text-red-700">
                {eventsError}
              </div>
            ) : events.length === 0 ? (
              <div className="rounded-xl bg-slate-50 px-5 py-12 text-center">
                <CalendarDays
                  size={30}
                  className="mx-auto text-slate-400"
                />
                <p className="mt-3 font-semibold text-slate-600">
                  No published events available
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Published events will appear here.
                </p>
              </div>
            ) : (
              <>
                <label
                  htmlFor="leader-event-select"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Select an event
                </label>

                <div className="relative max-w-xl">
                  <select
                    id="leader-event-select"
                    value={selectedEvent}
                    onChange={(event) => setSelectedEvent(event.target.value)}
                    className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-4 py-3 pr-10 text-sm font-medium text-[#18366F] outline-none transition focus:border-[#3154A5] focus:ring-2 focus:ring-[#3154A5]/10"
                  >
                    {events.map((event) => (
                      <option key={event.id} value={event.id}>
                        {event.title}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={18}
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                </div>

                {selectedEventDetails && (
                  <div className="mt-5 flex flex-col gap-4 rounded-xl border border-blue-100 bg-blue-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3">
                      <div className="rounded-xl bg-white p-3 text-[#3154A5]">
                        <CalendarDays size={21} />
                      </div>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                          Selected event
                        </p>
                        <p className="mt-1 font-bold text-[#18366F]">
                          {selectedEventDetails.title}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl bg-white px-4 py-3">
                      <p className="text-xs font-semibold text-slate-500">
                        Confirmed registrations
                      </p>
                      <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#3154A5]">
                        {registrationsLoading ? "—" : registrations.length}
                      </p>
                    </div>
                  </div>
                )}

                <div className="mt-5">
                  {registrationsLoading ? (
                    <div className="flex items-center justify-center gap-3 rounded-xl bg-slate-50 py-12 text-sm text-slate-500">
                      <RefreshCw
                        size={18}
                        className="animate-spin text-[#3154A5]"
                      />
                      Loading event registrations...
                    </div>
                  ) : registrationsError ? (
                    <div className="rounded-xl border border-red-100 bg-red-50 p-5 text-sm text-red-700">
                      <div className="flex items-center gap-2 font-semibold">
                        <AlertCircle size={17} />
                        Unable to load registrations
                      </div>
                      <p className="mt-2">{registrationsError}</p>
                      <button
                        type="button"
                        onClick={() => loadRegistrations(selectedEvent)}
                        className="mt-3 font-bold underline"
                      >
                        Try again
                      </button>
                    </div>
                  ) : registrations.length === 0 ? (
                    <div className="rounded-xl bg-slate-50 px-5 py-12 text-center">
                      <ClipboardList
                        size={30}
                        className="mx-auto text-slate-400"
                      />
                      <p className="mt-3 font-semibold text-slate-600">
                        No confirmed registrations
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        Members who register for this event will appear here.
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-hidden rounded-xl border border-slate-200">
                      <div className="grid grid-cols-[1fr_1fr] gap-3 bg-[#F5F7FC] px-4 py-3 text-xs font-bold uppercase tracking-wide text-slate-500 sm:px-5">
                        <span>Full name</span>
                        <span>Phone number</span>
                      </div>

                      <div className="divide-y divide-slate-100">
                        {registrations.map((member, index) => (
                          <div
                            key={`${member.full_name}-${member.phone}-${index}`}
                            className="grid grid-cols-[1fr_1fr] gap-3 px-4 py-4 transition hover:bg-slate-50 sm:px-5"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#3154A5]">
                                <UserRound size={17} />
                              </div>
                              <span className="break-words text-sm font-semibold text-[#18366F]">
                                {member.full_name || "—"}
                              </span>
                            </div>

                            <div className="flex min-w-0 items-center gap-2 text-sm text-slate-600">
                              <Phone
                                size={15}
                                className="shrink-0 text-slate-400"
                              />
                              <span className="break-all">
                                {member.phone || "Not provided"}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
};

export default LeaderMemberManagement;
