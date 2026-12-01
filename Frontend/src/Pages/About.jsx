
import React from "react";
import { Link } from "react-router-dom";
import { Mission } from "../Components/Mission";
import Footer from "../Components/Footer";
import { Origin } from "./Origin";
import Card from "../Components/Card";
import B2 from "../assets/B2.jpeg";

const About = () => {
  return (
    <main className="min-h-screen overflow-hidden bg-[#F8FAFD] text-slate-800">
      <section className="px-4 pb-16 pt-12 sm:px-8 md:pb-24 md:pt-20">
        <div className="mx-auto max-w-7xl">
          <div className="mb-8 flex items-center gap-3">
            <span className="h-[2px] w-10 bg-[#762A7D]" />
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#3154A5]">
              About Network Evangelistic Team
            </p>
          </div>

          <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
            <div className="order-2 lg:order-1">
              <span className="inline-flex rounded-full border border-[#3154A5]/15 bg-[#3154A5]/5 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#3154A5]">
                Welcome to our NET family
              </span>

              <h1 className="mt-6 max-w-xl text-4xl font-extrabold leading-[1.15] tracking-tight text-[#172B55] sm:text-5xl lg:text-6xl">
                United by faith.
                <span className="mt-2 block text-[#762A7D]">
                  Driven by purpose.
                </span>
              </h1>

              <p className="mt-7 max-w-xl text-base leading-8 text-slate-600 sm:text-lg">
                We're glad you're here. The Network Evangelistic Team is a
                family of believers passionate about Christ, fellowship and
                sharing the Gospel. We grow together, serve together and reach
                out to others with the love of Jesus Christ.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-4">
                <Link
                  to="/signup"
                  className="inline-flex items-center gap-3 rounded-lg bg-[#3154A5] px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-[#3154A5]/15 transition duration-300 hover:-translate-y-1 hover:bg-[#762A7D]"
                >
                  Join Our Family
                  <span aria-hidden="true">→</span>
                </Link>

                <a
                  href="#our-origin"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-7 py-3.5 text-sm font-semibold text-slate-700 transition hover:border-[#3154A5] hover:text-[#3154A5]"
                >
                  Discover Our Story
                </a>
              </div>
            </div>

            <div className="relative order-1 lg:order-2">
              <div className="absolute -right-4 -top-4 h-28 w-28 rounded-tr-3xl border-r-4 border-t-4 border-[#5BC0E3] sm:-right-6 sm:-top-6" />

              <div className="relative overflow-hidden rounded-2xl bg-white p-2 shadow-2xl shadow-[#172B55]/10">
                <img
                  src={B2}
                  alt="Network Evangelistic Team fellowship"
                  className="h-[320px] w-full rounded-xl object-cover sm:h-[420px]"
                />
              </div>

              <div className="absolute -bottom-6 -left-3 max-w-[260px] rounded-xl border-l-4 border-[#762A7D] bg-white p-5 shadow-xl sm:-left-8">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#762A7D]">
                  Our commitment
                </p>
                <p className="mt-2 text-sm font-semibold leading-6 text-[#172B55]">
                  Expanding the Kingdom of God through evangelism and
                  discipleship.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-slate-200 bg-white px-4 py-16 sm:px-8 md:py-24">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-[0.25em] text-[#762A7D]">
              Our background
            </span>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-[#172B55] sm:text-4xl">
              Where Our Journey Began
            </h2>
            <p className="mt-4 text-base leading-7 text-slate-600">
              Every calling has a beginning. Discover the story, purpose and
              vision behind the Network Evangelistic Team.
            </p>
            <div className="mx-auto mt-6 h-1 w-16 rounded-full bg-[#5BC0E3]" />
          </div>

          <div
            id="our-origin"
            className="rounded-2xl border border-slate-200 bg-[#F8FAFD] p-5 shadow-sm sm:p-8 md:p-12"
          >
            <Origin />
          </div>
        </div>
      </section>

      <section className="bg-[#172B55] px-4 py-16 text-white sm:px-8 md:py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.25em] text-[#5BC0E3]">
              Our purpose
            </span>
            <h2 className="mt-4 text-3xl font-extrabold leading-tight sm:text-4xl">
              A people committed to making Christ known.
            </h2>
            <p className="mt-6 max-w-xl text-base leading-8 text-blue-100/80">
              We are more than a team. We are a family united by faith,
              strengthened through fellowship and committed to proclaiming
              the Gospel. Our desire is to see lives transformed and disciples
              raised for the glory of God.
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-7 sm:p-9">
            <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-[#762A7D] text-2xl font-bold text-white">
              ✦
            </div>
            <h3 className="text-2xl font-bold">Together, We Win Souls for Christ</h3>
            <p className="mt-4 text-sm leading-7 text-blue-100/80 sm:text-base">
              There is a place for you in this journey. Come and be part of a
              community that seeks to know Christ, grow in His Word and share
              His love with others.
            </p>

            <Link
              to="/signup"
              className="mt-8 inline-flex items-center gap-3 rounded-lg bg-[#762A7D] px-7 py-3.5 text-sm font-bold text-white transition duration-300 hover:bg-[#5BC0E3] hover:text-[#172B55]"
            >
              Become Part of NET
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
};

export default About;
