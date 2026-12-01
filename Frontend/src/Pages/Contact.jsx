
import React from "react";
import { Link } from "react-router-dom";
import { Card } from "../Components/Card";
import b1 from "../assets/contact.png";

const CONTACT_EMAIL = "your-email@example.com";

const Contact = () => {
  const handleSubmit = (e) => {
    e.preventDefault();

    const data = new FormData(e.currentTarget);
    const name = data.get("name");
    const email = data.get("email");
    const subject = data.get("subject");
    const message = data.get("message");

    const body = `Name: ${name}\nEmail: ${email}\n\n${message}`;

    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  return (
    <main className="min-h-screen overflow-hidden bg-[#F8FAFD] text-slate-800">
      <section className="px-4 py-12 sm:px-8 md:py-20">
        <div className="mx-auto max-w-7xl">
          <div className="mb-8 flex items-center gap-3">
            <span className="h-[2px] w-10 bg-[#762A7D]" />
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#3154A5]">
              Connect With NET
            </p>
          </div>

          <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
            <div>
              <span className="inline-flex rounded-full border border-[#3154A5]/15 bg-[#3154A5]/5 px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#3154A5]">
                We're glad you're here
              </span>

              <h1 className="mt-6 max-w-xl text-4xl font-extrabold leading-[1.15] tracking-tight text-[#172B55] sm:text-5xl lg:text-6xl">
                Let's start a
                <span className="mt-2 block text-[#762A7D]">
                  conversation.
                </span>
              </h1>

              <p className="mt-7 max-w-xl text-base leading-8 text-slate-600 sm:text-lg">
                Have a question, a prayer request, or simply want to know
                more about us? We would love to hear from you. Reach out
                and let's grow together in faith, fellowship and service.
              </p>

              <div className="mt-9 flex flex-wrap gap-4">
                <a
                  href="#contact-options"
                  className="inline-flex items-center gap-3 rounded-lg bg-[#3154A5] px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-[#3154A5]/15 transition duration-300 hover:-translate-y-1 hover:bg-[#762A7D]"
                >
                  Get in Touch
                  <span aria-hidden="true">→</span>
                </a>

                <Link
                  to="/signup"
                  className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-7 py-3.5 text-sm font-semibold text-slate-700 transition hover:border-[#3154A5] hover:text-[#3154A5]"
                >
                  Join Our Fellowship
                </Link>
              </div>

              <div className="mt-12 flex items-center gap-4 border-t border-slate-200 pt-7">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#762A7D]/10 text-xl text-[#762A7D]">
                  ♡
                </div>
                <div>
                  <p className="text-sm font-bold text-[#172B55]">
                    One family, one purpose
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Expanding the Kingdom of God
                  </p>
                </div>
              </div>
            </div>

            <div className="relative">
              <div className="absolute -right-4 -top-4 h-28 w-28 rounded-tr-3xl border-r-4 border-t-4 border-[#5BC0E3] sm:-right-6 sm:-top-6" />

              <div className="relative overflow-hidden rounded-2xl bg-white p-2 shadow-2xl shadow-[#172B55]/10">
                <Card
                  img={b1}
                  heading="We'd Love to Hear From You"
                  text="Your questions, ideas, prayer requests and contributions matter to us. Let's stay connected."
                />
              </div>

              <div className="absolute -bottom-5 -left-3 rounded-xl border-l-4 border-[#762A7D] bg-white px-5 py-4 shadow-xl sm:-left-7">
                <p className="text-xs font-bold uppercase tracking-wider text-[#762A7D]">
                  Network Evangelistic Team
                </p>
                <p className="mt-1 text-sm font-semibold text-[#172B55]">
                  JOOUST Chapter
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        id="contact-options"
        className="border-y border-slate-200 bg-white px-4 py-16 sm:px-8 md:py-24"
      >
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-[0.25em] text-[#762A7D]">
              We're just a message away
            </span>

            <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-[#172B55] sm:text-4xl">
              How Can We Connect?
            </h2>

            <p className="mt-4 leading-7 text-slate-600">
              Whether you're new to NET or already part of our family,
              there's always a reason to reach out.
            </p>

            <div className="mx-auto mt-6 h-1 w-16 rounded-full bg-[#5BC0E3]" />
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            <article className="group rounded-2xl border border-slate-200 bg-[#F8FAFD] p-7 transition duration-300 hover:-translate-y-2 hover:border-[#5BC0E3] hover:bg-white hover:shadow-xl">
              <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#3154A5]/10 text-2xl text-[#3154A5] transition group-hover:bg-[#3154A5] group-hover:text-white">
                <span aria-hidden="true">✉</span>
              </div>

              <h3 className="mt-6 text-xl font-bold text-[#172B55]">
                Email Us
              </h3>

              <p className="mt-3 min-h-[72px] text-sm leading-7 text-slate-600">
                Need information, have a question or want to share something
                with our team? Send us an email.
              </p>

              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="mt-6 inline-flex items-center gap-2 break-all text-sm font-bold text-[#762A7D] transition hover:text-[#3154A5]"
              >
                Send an Email
                <span aria-hidden="true">→</span>
              </a>
            </article>

            <article className="group rounded-2xl border border-slate-200 bg-[#F8FAFD] p-7 transition duration-300 hover:-translate-y-2 hover:border-[#5BC0E3] hover:bg-white hover:shadow-xl">
              <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#762A7D]/10 text-2xl text-[#762A7D] transition group-hover:bg-[#762A7D] group-hover:text-white">
                <span aria-hidden="true">♡</span>
              </div>

              <h3 className="mt-6 text-xl font-bold text-[#172B55]">
                Join Our Fellowship
              </h3>

              <p className="mt-3 min-h-[72px] text-sm leading-7 text-slate-600">
                Become part of a welcoming community committed to prayer,
                spiritual growth, evangelism and serving Christ.
              </p>

              <Link
                to="/signup"
                className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-[#762A7D] transition hover:text-[#3154A5]"
              >
                Become a Member
                <span aria-hidden="true">→</span>
              </Link>
            </article>

            <article className="group rounded-2xl border border-slate-200 bg-[#F8FAFD] p-7 transition duration-300 hover:-translate-y-2 hover:border-[#5BC0E3] hover:bg-white hover:shadow-xl">
              <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#5BC0E3]/15 text-2xl text-[#3154A5] transition group-hover:bg-[#5BC0E3]">
                <span aria-hidden="true">☏</span>
              </div>

              <h3 className="mt-6 text-xl font-bold text-[#172B55]">
                Stay Connected
              </h3>

              <p className="mt-3 min-h-[72px] text-sm leading-7 text-slate-600">
                Keep up with our fellowship meetings, upcoming events,
                outreach activities and ministry opportunities.
              </p>

              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-[#762A7D] transition hover:text-[#3154A5]"
              >
                Contact the Team
                <span aria-hidden="true">→</span>
              </a>
            </article>
          </div>
        </div>
      </section>

      <section className="bg-[#172B55] px-4 py-16 sm:px-8 md:py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-14 lg:grid-cols-2">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.25em] text-[#5BC0E3]">
              Send us a message
            </span>

            <h2 className="mt-5 max-w-lg text-3xl font-extrabold leading-tight text-white sm:text-4xl md:text-5xl">
              Your voice matters to us.
            </h2>

            <p className="mt-6 max-w-lg text-base leading-8 text-blue-100/75">
              We believe meaningful connections begin with conversations.
              Whether you need guidance, have a prayer request or simply
              want to say hello, our team would be glad to hear from you.
            </p>

            <div className="mt-10 space-y-5">
              <div className="flex items-center gap-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-white/10 text-lg text-[#5BC0E3]">
                  ✉
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">
                    Email correspondence
                  </p>
                  <p className="mt-1 text-xs text-blue-100/60">
                    Reach out to our NET team
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-white/10 text-lg text-[#5BC0E3]">
                  ♡
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">
                    Prayer and fellowship
                  </p>
                  <p className="mt-1 text-xs text-blue-100/60">
                    We would love to connect with you
                  </p>
                </div>
              </div>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl sm:p-9"
          >
            <div className="mb-8">
              <h3 className="text-2xl font-extrabold text-[#172B55]">
                Write to Us
              </h3>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                Fill in the details below and we'll be glad to hear from you.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="contact-name"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Your Name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  name="name"
                  required
                  autoComplete="name"
                  placeholder="Enter your name"
                  className="w-full rounded-lg border border-slate-200 bg-[#F8FAFD] px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#3154A5] focus:bg-white focus:ring-4 focus:ring-[#3154A5]/10"
                />
              </div>

              <div>
                <label
                  htmlFor="contact-email"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Email Address
                </label>
                <input
                  id="contact-email"
                  type="email"
                  name="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-slate-200 bg-[#F8FAFD] px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#3154A5] focus:bg-white focus:ring-4 focus:ring-[#3154A5]/10"
                />
              </div>
            </div>

            <div className="mt-5">
              <label
                htmlFor="contact-subject"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Subject
              </label>
              <input
                id="contact-subject"
                type="text"
                name="subject"
                required
                placeholder="What would you like to discuss?"
                className="w-full rounded-lg border border-slate-200 bg-[#F8FAFD] px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#3154A5] focus:bg-white focus:ring-4 focus:ring-[#3154A5]/10"
              />
            </div>

            <div className="mt-5">
              <label
                htmlFor="contact-message"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Your Message
              </label>
              <textarea
                id="contact-message"
                name="message"
                rows="5"
                required
                placeholder="Write your message here..."
                className="w-full resize-y rounded-lg border border-slate-200 bg-[#F8FAFD] px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#3154A5] focus:bg-white focus:ring-4 focus:ring-[#3154A5]/10"
              />
            </div>

            <button
              type="submit"
              className="mt-6 inline-flex w-full items-center justify-center gap-3 rounded-lg bg-[#762A7D] px-6 py-4 text-sm font-bold text-white shadow-lg shadow-[#762A7D]/15 transition duration-300 hover:-translate-y-0.5 hover:bg-[#3154A5] hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5BC0E3]"
            >
              Send Your Message
              <span aria-hidden="true">→</span>
            </button>

            <p className="mt-4 text-center text-xs leading-5 text-slate-400">
              Your default email application will open with your message
              prepared.
            </p>
          </form>
        </div>
      </section>

      <section className="px-4 py-16 text-center sm:px-8 md:py-20">
        <span className="text-xs font-bold uppercase tracking-[0.25em] text-[#762A7D]">
          One mission, one family
        </span>

        <h2 className="mx-auto mt-4 max-w-3xl text-3xl font-extrabold leading-tight text-[#172B55] sm:text-4xl">
          Let's Win Souls for Christ Together.
        </h2>

        <p className="mx-auto mt-5 max-w-2xl leading-7 text-slate-600">
          We look forward to connecting with you, growing together in faith
          and making Christ known wherever we go.
        </p>

        <Link
          to="/signup"
          className="mt-8 inline-flex items-center gap-3 rounded-lg bg-[#3154A5] px-8 py-3.5 text-sm font-bold text-white transition hover:bg-[#762A7D]"
        >
          Join Our Family
          <span aria-hidden="true">→</span>
        </Link>
      </section>
    </main>
  );
};

export default Contact;
