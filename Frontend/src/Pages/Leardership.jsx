
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Heart, LoaderCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { apiRequest } from "../Services/Api.js";

const rawApiBase = (
  import.meta.env.VITE_API_URL || "http://localhost:3000/api"
).replace(/\/+$/, "");

const API_BASE = rawApiBase.replace(/\/api\/api$/i, "/api").endsWith("/api")
  ? rawApiBase.replace(/\/api\/api$/i, "/api")
  : `${rawApiBase}/api`;

const API_ORIGIN = new URL(API_BASE).origin;

const initialsOf = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

const getLeadershipPhotoUrl = (leader) => {
  const photoUrl = leader.photo_url || leader.leadership_photo_url;

  if (photoUrl) {
    if (/^https?:\/\//i.test(photoUrl)) {
      return photoUrl;
    }

    if (photoUrl.startsWith("/api/")) {
      return `${API_ORIGIN}${photoUrl}`;
    }

    if (photoUrl.startsWith("api/")) {
      return `${API_ORIGIN}/${photoUrl}`;
    }

    if (photoUrl.startsWith("/")) {
      return `${API_BASE}${photoUrl}`;
    }

    return `${API_BASE}/${photoUrl.replace(/^\/+/, "")}`;
  }

  if (leader.appointment_id) {
    return `${API_BASE}/leadership/appointments/${leader.appointment_id}/photo`;
  }

  return null;
};

const LeaderPhoto = ({ leader }) => {
  const [failed, setFailed] = useState(false);

  const photoUrl = getLeadershipPhotoUrl(leader);

  useEffect(() => {
    setFailed(false);
  }, [photoUrl]);

  if (!photoUrl || failed) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#3154A5] to-[#172B55] text-4xl font-extrabold text-white/90">
        {initialsOf(leader.leader_name)}
      </div>
    );
  }

  return (
    <img
      src={photoUrl}
      alt={`${leader.leader_name} - ${leader.position_name}`}
      loading="lazy"
      onError={() => setFailed(true)}
      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
    />
  );
};

const Leardership = () => {
  const [year, setYear] = useState(null);
  const [leaders, setLeaders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const response = await apiRequest("/leadership/current");

        if (cancelled) return;

        setYear(response.spiritual_year || null);

        setLeaders(
          (response.positions || []).filter(
            (position) =>
              position.publication_status === "published" &&
              position.leader_name
          )
        );
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load our leadership.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="w-full overflow-hidden bg-[#F8FAFD] text-[#172B55]">
      <section className="px-5 pb-8 pt-12 sm:px-8 sm:pt-16 lg:px-16">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="mb-3 flex items-center gap-3">
              <span className="h-[2px] w-8 bg-[#762A7D]" />
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#762A7D]">
                Our Leadership
              </span>
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              Meet Our <span className="text-[#3154A5]">Leaders.</span>
            </h1>

            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
              Meet the people committed to serving Christ, building believers
              and advancing the mission of the Gospel.
            </p>
          </div>

          <Link
            to="/contact"
            className="inline-flex w-fit shrink-0 items-center gap-2 rounded-lg bg-[#3154A5] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#243F80]"
          >
            Get in touch
            <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      <section className="bg-white px-5 py-12 sm:px-8 sm:py-14 lg:px-16">
        <div className="mx-auto max-w-7xl">
          <div className="mb-9 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-xl font-bold text-[#172B55] sm:text-2xl">
                The People Who Serve
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                Different gifts, one purpose, one mission.
              </p>
            </div>

            {!loading && leaders.length > 0 && (
              <span className="text-sm font-semibold text-[#3154A5]">
                {leaders.length} Team Members
              </span>
            )}
          </div>

          {loading && (
            <div className="flex items-center justify-center gap-3 py-16 text-sm text-slate-500">
              <LoaderCircle className="h-5 w-5 animate-spin" />
              Loading our leaders...
            </div>
          )}

          {!loading && error && (
            <p className="rounded-xl bg-red-50 p-4 text-center text-sm text-red-700">
              {error}
            </p>
          )}

          {!loading && !error && leaders.length === 0 && (
            <div className="py-16 text-center">
              <p className="font-semibold text-slate-600">
                Our leadership team will be announced soon.
              </p>
              <p className="mt-1 text-sm text-slate-400">
                Please check back shortly.
              </p>
            </div>
          )}

          {!loading && !error && leaders.length > 0 && (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {leaders.map((leader, index) => (
                <motion.article
                  key={leader.appointment_id}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.1 }}
                  transition={{
                    duration: 0.4,
                    delay: (index % 4) * 0.05,
                  }}
                  className="group overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg"
                >
                  <div className="relative aspect-[4/4.2] overflow-hidden bg-slate-100">
                    <LeaderPhoto leader={leader} />

                    <div className="absolute inset-0 bg-gradient-to-t from-[#101E3D]/65 via-transparent to-transparent" />

                    {year && (
                      <span className="absolute bottom-3 left-3 rounded-md bg-white/15 px-3 py-1.5 text-xs font-bold tracking-wider text-white backdrop-blur-md">
                        {year.year_name}
                      </span>
                    )}
                  </div>

                  <div className="border-t-2 border-transparent p-4 transition group-hover:border-[#3154A5]">
                    <h3 className="text-base font-bold text-[#172B55]">
                      {leader.leader_name}
                    </h3>

                    <p className="mt-1.5 text-sm font-medium text-[#3154A5]">
                      {leader.position_name}
                    </p>

                    <div className="mt-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#5BC0E3]" />
                      Serving with purpose
                    </div>
                  </div>
                </motion.article>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="px-5 py-12 sm:px-8 lg:px-16">
        <div className="mx-auto flex max-w-7xl flex-col items-center rounded-xl bg-[#172B55] px-6 py-10 text-center text-white sm:px-12">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10">
            <Heart size={23} className="text-[#5BC0E3]" />
          </div>

          <h2 className="mt-5 text-2xl font-extrabold sm:text-3xl">
            We are stronger when we serve together.
          </h2>

          <p className="mx-auto mt-3 max-w-2xl text-sm leading-7 text-blue-100/80">
            Every believer has a role to play in the work of the Kingdom.
            Join us as we grow in faith, build one another and reach out
            with the Gospel of Jesus Christ.
          </p>

          <Link
            to="/contact"
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-white px-6 py-3 text-sm font-bold text-[#172B55] transition hover:bg-[#5BC0E3]"
          >
            Connect with us
            <ArrowRight size={16} />
          </Link>
        </div>
      </section>
    </main>
  );
};

export default Leardership;
