
import React, { useEffect, useState } from "react";
import {
  CalendarDays,
  Clock,
  MapPin,
  X,
  Users,
  CheckCircle2,
  LoaderCircle,
  History,
} from "lucide-react";
import { apiRequest } from "../Services/Api.js";
import useEvents from "../hooks/useEvents";

const formatEventDate = (event) => {
  const value = event.start_time || event.date;
  if (!value) return null;

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
};

const getEventEndTime = (event) => {
  const value = event.end_time || event.start_time || event.date;

  if (!value) return null;

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date.getTime();
};

const isRegistrationClosed = (event) => {
  const now = Date.now();
  const startTime = event.start_time || event.date;
  const deadline = event.registration_deadline;

  if (startTime && new Date(startTime).getTime() <= now) {
    return true;
  }

  if (deadline && new Date(deadline).getTime() <= now) {
    return true;
  }

  return false;
};

const Events = () => {
  const [refreshKey, setRefreshKey] = useState(0);
  const [active, setActive] = useState(null);
  const [processing, setProcessing] = useState(null);
  const [messages, setMessages] = useState({});
  const [activeTab, setActiveTab] = useState("upcoming");
  const [now, setNow] = useState(Date.now());

  const { events, loading, error } = useEvents({
    includePast: true,
    refreshKey,
  });

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 60000);

    return () => clearInterval(interval);
  }, []);

  const upcomingEvents = events
    .filter((event) => {
      const endTime = getEventEndTime(event);
      return endTime === null || endTime > now;
    })
    .sort(
      (a, b) =>
        new Date(a.start_time || a.date).getTime() -
        new Date(b.start_time || b.date).getTime()
    );

  const pastEvents = events
    .filter((event) => {
      const endTime = getEventEndTime(event);
      return endTime !== null && endTime <= now;
    })
    .sort(
      (a, b) =>
        new Date(b.start_time || b.date).getTime() -
        new Date(a.start_time || a.date).getTime()
    );

  const displayedEvents =
    activeTab === "upcoming" ? upcomingEvents : pastEvents;

  const handleRSVP = async (event) => {
    if (processing) return;

    setProcessing(event.id);
    setMessages((previous) => ({
      ...previous,
      [event.id]: null,
    }));

    try {
      const response = await apiRequest(`/events/${event.id}/rsvp`, {
        method: "POST",
        body: JSON.stringify({
          status: "confirmed",
        }),
      });

      setMessages((previous) => ({
        ...previous,
        [event.id]: {
          type: "success",
          text: response.message || "You have successfully registered.",
        },
      }));

      setRefreshKey((previous) => previous + 1);
    } catch (err) {
      setMessages((previous) => ({
        ...previous,
        [event.id]: {
          type: "error",
          text: err.message || "Unable to register for this event.",
        },
      }));
    } finally {
      setProcessing(null);
    }
  };

  const handleCancelRSVP = async (event) => {
    if (processing) return;

    setProcessing(event.id);
    setMessages((previous) => ({
      ...previous,
      [event.id]: null,
    }));

    try {
      const response = await apiRequest(`/events/${event.id}/rsvp`, {
        method: "DELETE",
      });

      setMessages((previous) => ({
        ...previous,
        [event.id]: {
          type: "success",
          text: response.message || "Your registration has been cancelled.",
        },
      }));

      setRefreshKey((previous) => previous + 1);
    } catch (err) {
      setMessages((previous) => ({
        ...previous,
        [event.id]: {
          type: "error",
          text: err.message || "Unable to cancel your registration.",
        },
      }));
    } finally {
      setProcessing(null);
    }
  };

  return (
    <>
      <section className="relative overflow-hidden bg-[#3855A5] px-6 py-14 text-center text-white sm:py-20">
        <div className="pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full border-[3px] border-[#762A7D]/60" />

        <div className="pointer-events-none absolute -bottom-24 -right-16 h-72 w-72 rounded-full border-[3px] border-[#6BCDF2]/30" />

        <span className="relative inline-block rounded-full border border-[#6BCDF2]/60 bg-[#6BCDF2]/10 px-4 py-1 text-xs font-medium uppercase tracking-widest text-[#6BCDF2]">
          Join us
        </span>

        <h1 className="relative mt-4 text-4xl font-bold sm:text-5xl">
          {activeTab === "upcoming" ? "Upcoming Events" : "Past Events"}
        </h1>

        <p className="relative mx-auto mt-3 max-w-xl text-white/85">
          {activeTab === "upcoming"
            ? "Gatherings, outreaches and fellowship moments. There's a place for you at each one."
            : "Take a look back at our past gatherings, outreaches and fellowship moments."}
        </p>
      </section>

      <section className="bg-white px-5 py-12 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-6xl">
          <div className="mb-10 flex justify-center">
            <div className="inline-flex rounded-xl bg-slate-100 p-1.5">
              <button
                type="button"
                onClick={() => setActiveTab("upcoming")}
                className={`rounded-lg px-5 py-3 text-sm font-semibold transition ${
                  activeTab === "upcoming"
                    ? "bg-[#3855A5] text-white shadow-sm"
                    : "text-slate-600 hover:text-[#3855A5]"
                }`}
              >
                Upcoming Events ({upcomingEvents.length})
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("past")}
                className={`flex items-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold transition ${
                  activeTab === "past"
                    ? "bg-[#762A7D] text-white shadow-sm"
                    : "text-slate-600 hover:text-[#762A7D]"
                }`}
              >
                <History className="h-4 w-4" />
                Past Events ({pastEvents.length})
              </button>
            </div>
          </div>

          {loading && (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-[520px] animate-pulse rounded-2xl bg-slate-100"
                />
              ))}
            </div>
          )}

          {error && (
            <p className="rounded-xl bg-red-50 p-4 text-center text-red-600">
              {error}
            </p>
          )}

          {!loading && !error && displayedEvents.length === 0 && (
            <div className="mx-auto max-w-md rounded-2xl border border-dashed border-slate-300 p-10 text-center">
              {activeTab === "upcoming" ? (
                <CalendarDays className="mx-auto h-10 w-10 text-[#3855A5]" />
              ) : (
                <History className="mx-auto h-10 w-10 text-[#762A7D]" />
              )}

              <h2 className="mt-4 text-xl font-bold text-[#3855A5]">
                {activeTab === "upcoming"
                  ? "No upcoming events yet"
                  : "No past events yet"}
              </h2>

              <p className="mt-2 text-slate-600">
                {activeTab === "upcoming"
                  ? "Check back soon. New events are posted here as they're planned."
                  : "Completed events will appear here for you to revisit."}
              </p>
            </div>
          )}

          {!loading && !error && displayedEvents.length > 0 && (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {displayedEvents.map((event) => {
                const date = formatEventDate(event);
                const attendance = Number(event.attendance_count || 0);
                const capacity = event.capacity
                  ? Number(event.capacity)
                  : null;

                const registered = event.user_rsvp === "confirmed";
                const cancelled = event.user_rsvp === "cancelled";
                const full = capacity !== null && attendance >= capacity;
                const closed = isRegistrationClosed(event);
                const busy = processing === event.id;
                const message = messages[event.id];
                const isPast = activeTab === "past";

                return (
                  <article
                    key={event.id}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl"
                  >
                    <button
                      type="button"
                      onClick={() => setActive(event)}
                      className="relative block w-full overflow-hidden bg-slate-100"
                      aria-label={`View ${event.title} poster`}
                    >
                      {event.posterUrl ? (
                        <img
                          src={event.posterUrl}
                          alt={event.poster_alt_text || `${event.title} poster`}
                          loading="lazy"
                          className="aspect-[4/5] w-full object-cover transition duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex aspect-[4/5] items-center justify-center">
                          <CalendarDays className="h-16 w-16 text-slate-300" />
                        </div>
                      )}

                      {date && (
                        <div className="absolute left-3 top-3 rounded-xl bg-white px-3 py-1.5 text-center shadow-lg">
                          <p className="text-xs font-bold uppercase text-[#762A7D]">
                            {date.toLocaleDateString("en-KE", {
                              month: "short",
                            })}
                          </p>

                          <p className="text-xl font-bold leading-none text-[#3855A5]">
                            {date.getDate()}
                          </p>
                        </div>
                      )}

                      {isPast && (
                        <span className="absolute right-3 top-3 rounded-full bg-[#762A7D] px-3 py-1.5 text-xs font-semibold text-white">
                          Completed
                        </span>
                      )}

                      {!isPast && registered && (
                        <span className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Registered
                        </span>
                      )}
                    </button>

                    <div className="flex flex-1 flex-col p-5">
                      <h2 className="text-lg font-bold text-[#3855A5]">
                        {event.title}
                      </h2>

                      <ul className="mt-3 space-y-2 text-sm text-slate-600">
                        {event.time && (
                          <li className="flex items-center gap-2">
                            <Clock className="h-4 w-4 shrink-0 text-[#6BCDF2]" />
                            {event.time}
                          </li>
                        )}

                        {event.venue && (
                          <li className="flex items-center gap-2">
                            <MapPin className="h-4 w-4 shrink-0 text-[#6BCDF2]" />
                            {event.venue}
                          </li>
                        )}
                      </ul>

                      {event.description && (
                        <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-slate-600">
                          {event.description}
                        </p>
                      )}

                      <div className="mt-5 border-t border-slate-100 pt-4">
                        <div className="flex items-center justify-between text-sm">
                          <span className="flex items-center gap-2 text-slate-600">
                            <Users className="h-4 w-4 text-[#762A7D]" />
                            Confirmed attendance
                          </span>

                          <span className="font-semibold text-[#3855A5]">
                            {attendance}
                            {capacity !== null ? ` / ${capacity}` : ""}
                          </span>
                        </div>

                        {capacity !== null && (
                          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-[#3855A5] transition-all"
                              style={{
                                width: `${Math.min(
                                  (attendance / capacity) * 100,
                                  100
                                )}%`,
                              }}
                            />
                          </div>
                        )}
                      </div>

                      <div className="mt-auto pt-5">
                        {isPast ? (
                          <div className="rounded-xl bg-purple-50 px-4 py-3 text-center text-sm font-semibold text-[#762A7D]">
                            This event has ended
                          </div>
                        ) : (
                          <>
                            {message && (
                              <p
                                role="status"
                                className={`mb-3 rounded-lg p-3 text-sm ${
                                  message.type === "success"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-red-50 text-red-600"
                                }`}
                              >
                                {message.text}
                              </p>
                            )}

                            {registered ? (
                              <button
                                type="button"
                                onClick={() => handleCancelRSVP(event)}
                                disabled={busy}
                                className="flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 px-4 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {busy ? (
                                  <LoaderCircle className="h-4 w-4 animate-spin" />
                                ) : null}
                                {busy
                                  ? "Please wait..."
                                  : "Cancel Registration"}
                              </button>
                            ) : closed ? (
                              <button
                                type="button"
                                disabled
                                className="w-full cursor-not-allowed rounded-xl bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-500"
                              >
                                Registration Closed
                              </button>
                            ) : full ? (
                              <button
                                type="button"
                                disabled
                                className="w-full cursor-not-allowed rounded-xl bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-500"
                              >
                                Event Fully Booked
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleRSVP(event)}
                                disabled={busy}
                                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#3855A5] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#762A7D] disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {busy ? (
                                  <LoaderCircle className="h-4 w-4 animate-spin" />
                                ) : null}
                                {busy
                                  ? "Registering..."
                                  : cancelled
                                    ? "Register Again"
                                    : "Register for Event"}
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {active && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setActive(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`${active.title} poster`}
        >
          <button
            type="button"
            onClick={() => setActive(null)}
            className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white transition hover:bg-white/20"
            aria-label="Close poster"
          >
            <X className="h-6 w-6" />
          </button>

          {active.posterUrl && (
            <img
              src={active.posterUrl}
              alt={active.poster_alt_text || `${active.title} poster`}
              className="max-h-[90vh] max-w-full rounded-xl object-contain"
              onClick={(e) => e.stopPropagation()}
            />
          )}
        </div>
      )}
    </>
  );
};

export default Events;
