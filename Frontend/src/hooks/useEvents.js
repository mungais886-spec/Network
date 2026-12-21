import { useEffect, useState } from "react";
import { apiRequest, API_ORIGIN } from "../Services/Api.js";

const getLocalDate = (value) => {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const formatTime = (value) => {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getPosterUrl = (posterUrl) => {
  if (!posterUrl) return null;

  if (/^https?:\/\//i.test(posterUrl)) {
    return posterUrl;
  }

  return `${API_ORIGIN}${posterUrl.startsWith("/") ? posterUrl : `/${posterUrl}`}`;
};

const useEvents = ({ includePast = false, refreshKey = 0 } = {}) => {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const fetchEvents = async () => {
      try {
        setLoading(true);
        setError("");

        const data = await apiRequest("/events");

        const allEvents = Array.isArray(data.events)
          ? data.events
          : [];

        const formattedEvents = allEvents
          .filter((event) => event.start_time)
          .map((event) => ({
            ...event,
            date: getLocalDate(event.start_time),
            time: formatTime(event.start_time),
            venue: event.location || "",
            posterUrl: getPosterUrl(event.poster_url),
            attendance_count: Number(event.attendance_count ?? 0),
          }))
          .sort(
            (a, b) =>
              new Date(a.start_time).getTime() -
              new Date(b.start_time).getTime()
          );

        const today = getLocalDate(new Date());

        const filteredEvents = includePast
          ? formattedEvents
          : formattedEvents.filter((event) => event.date >= today);

        if (active) {
          setEvents(filteredEvents);
        }
      } catch (err) {
        if (active) {
          setError(err.message || "Unable to retrieve events.");
          setEvents([]);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchEvents();

    return () => {
      active = false;
    };
  }, [includePast, refreshKey]);

  return { events, loading, error };
};

export default useEvents;