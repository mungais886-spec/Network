
import React, { useEffect, useState } from "react";
import {
  Heart,
  HandHeart,
  Copy,
  Check,
  Smartphone,
  BookOpen,
  Church,
  Gift,
  ShieldCheck,
  ArrowRight,
  Building2,
  CreditCard,
  Wallet,
  LoaderCircle,
  RefreshCw,
} from "lucide-react";
import { apiRequest } from "../Services/Api.js";

const methodLabels = {
  mpesa_till: "M-PESA Buy Goods Till",
  mpesa_paybill: "M-PESA PayBill",
  mpesa_send_money: "M-PESA Send Money",
  bank_transfer: "Bank Transfer",
  other: "Other Payment Method",
};

const detailLabels = {
  till_number: "Till Number",
  business_name: "Business Name",
  paybill_number: "PayBill Number",
  account_number: "Account Number",
  phone_number: "Phone Number",
  recipient_name: "Recipient Name",
  bank_name: "Bank Name",
  account_name: "Account Name",
  branch: "Branch",
  swift_code: "SWIFT Code",
  description: "Description",
  contact: "Contact",
};

const methodIcons = {
  mpesa_till: Smartphone,
  mpesa_paybill: Smartphone,
  mpesa_send_money: Smartphone,
  bank_transfer: Building2,
  other: CreditCard,
};

const formatLabel = (key) =>
  detailLabels[key] ||
  key
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

export const Givining = () => {
  const [methods, setMethods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState(null);

  const loadMethods = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await apiRequest("/giving");

      setMethods(response.payment_methods || []);
    } catch (err) {
      console.error("Fetch public giving methods error:", err);
      setError(
        err.message || "Unable to load giving details. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMethods();
  }, []);

  const copyPaymentDetails = async (method) => {
    const details = method.details || {};

    const textToCopy = [
      method.display_name,
      ...Object.entries(details)
        .filter(([, value]) => value !== null && value !== "")
        .map(([key, value]) => `${formatLabel(key)}: ${value}`),
      method.giving_purpose
        ? `Giving Purpose: ${method.giving_purpose}`
        : "",
      method.instructions ? `Instructions: ${method.instructions}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopiedId(method.id);

      setTimeout(() => {
        setCopiedId(null);
      }, 2000);
    } catch (err) {
      console.error("Copy payment details error:", err);
    }
  };

  return (
    <main className="min-h-screen bg-[#F8FAFF]">
      <section className="relative overflow-hidden bg-[#3154A5] px-6 py-20 text-center text-white sm:py-28">
        <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full border border-white/10" />
        <div className="absolute -bottom-32 -right-20 h-96 w-96 rounded-full border border-[#5BC0E3]/20" />

        <div className="relative mx-auto max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#5BC0E3]">
            <Heart className="h-4 w-4" />
            Give with a joyful heart
          </span>

          <h1 className="mt-7 text-4xl font-bold leading-tight sm:text-6xl">
            Your Giving Makes
            <span className="block text-[#5BC0E3]">A Difference</span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base leading-8 text-white/85 sm:text-lg">
            Every gift is an opportunity to support the work of God's Kingdom.
            Your generosity helps us reach souls, nurture disciples and serve
            our community through the love of Christ.
          </p>

          <a
            href="#give"
            className="mt-9 inline-flex items-center gap-3 rounded-xl bg-white px-7 py-4 font-semibold text-[#3154A5] shadow-lg transition hover:-translate-y-1 hover:bg-[#5BC0E3]"
          >
            Give Today
            <ArrowRight className="h-5 w-5" />
          </a>
        </div>
      </section>

      <section className="px-5 py-16 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <span className="text-sm font-bold uppercase tracking-widest text-[#762A7D]">
              The heart of giving
            </span>

            <h2 className="mt-3 text-3xl font-bold text-[#172B55] sm:text-4xl">
              Why Your Giving Matters
            </h2>

            <p className="mt-4 leading-7 text-slate-600">
              Giving is more than a financial contribution. It is an expression
              of gratitude, faith, love and commitment to God's work.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {[
              {
                icon: Church,
                title: "Support God's Work",
                description:
                  "Help sustain ministry activities, fellowships, worship and the growth of the Christian Union.",
              },
              {
                icon: HandHeart,
                title: "Reach More Souls",
                description:
                  "Support evangelism, missions and outreach initiatives that share the Gospel of Jesus Christ.",
              },
              {
                icon: Gift,
                title: "Bless Others",
                description:
                  "Help support acts of compassion, care and service within our Christian community.",
              },
            ].map((item) => {
              const Icon = item.icon;

              return (
                <article
                  key={item.title}
                  className="rounded-2xl border border-slate-100 bg-white p-7 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
                >
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#3154A5]/10 text-[#3154A5]">
                    <Icon className="h-7 w-7" />
                  </div>

                  <h3 className="mt-6 text-xl font-bold text-[#172B55]">
                    {item.title}
                  </h3>

                  <p className="mt-3 text-sm leading-7 text-slate-600">
                    {item.description}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section id="give" className="bg-white px-5 py-16 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-5xl">
          <div className="mb-10 text-center">
            <span className="text-sm font-bold uppercase tracking-widest text-[#762A7D]">
              Make your contribution
            </span>

            <h2 className="mt-3 text-3xl font-bold text-[#172B55] sm:text-4xl">
              Give Securely
            </h2>

            <p className="mt-4 text-slate-600">
              Use the official giving details provided by the Network
              Evangelistic Team, JOOUST Chapter Treasurer.
            </p>
          </div>

          <div className="overflow-hidden rounded-3xl border border-slate-200 shadow-xl">
            <div className="bg-[#3154A5] p-7 text-white sm:p-10">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15">
                  <Wallet className="h-6 w-6 text-[#5BC0E3]" />
                </div>

                <div>
                  <p className="text-sm text-white/70">
                    Official giving channels
                  </p>
                  <h3 className="text-xl font-bold">
                    Network Evangelistic Team
                  </h3>
                </div>
              </div>

              <p className="mt-6 max-w-xl leading-7 text-white/80">
                Choose from the official payment methods below and follow the
                instructions provided for your contribution.
              </p>
            </div>

            <div className="space-y-6 p-6 sm:p-10">
              {loading ? (
                <div className="py-12 text-center">
                  <LoaderCircle className="mx-auto h-10 w-10 animate-spin text-[#3154A5]" />
                  <p className="mt-4 text-sm text-slate-500">
                    Loading official giving details...
                  </p>
                </div>
              ) : error ? (
                <div className="rounded-2xl border border-red-200 bg-red-50 px-6 py-10 text-center">
                  <p className="font-semibold text-red-700">{error}</p>

                  <button
                    type="button"
                    onClick={loadMethods}
                    className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#3154A5] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#762A7D]"
                  >
                    <RefreshCw className="h-4 w-4" />
                    Try Again
                  </button>
                </div>
              ) : methods.length > 0 ? (
                <div className="space-y-5">
                  {methods.map((method) => {
                    const Icon = methodIcons[method.method_type] || CreditCard;
                    const details = method.details || {};
                    const isCopied = copiedId === method.id;

                    return (
                      <article
                        key={method.id}
                        className="overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:border-[#5BC0E3] hover:shadow-md"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-4 bg-[#3154A5]/5 p-5 sm:p-6">
                          <div className="flex items-center gap-4">
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#3154A5] text-white">
                              <Icon className="h-6 w-6" />
                            </div>

                            <div>
                              <p className="text-xs font-semibold uppercase tracking-wider text-[#762A7D]">
                                {methodLabels[method.method_type] ||
                                  "Payment Method"}
                              </p>

                              <h3 className="mt-1 text-lg font-bold text-[#172B55]">
                                {method.display_name}
                              </h3>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => copyPaymentDetails(method)}
                            className="inline-flex items-center gap-2 rounded-lg bg-[#3154A5] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#762A7D]"
                          >
                            {isCopied ? (
                              <Check className="h-4 w-4" />
                            ) : (
                              <Copy className="h-4 w-4" />
                            )}
                            {isCopied ? "Copied" : "Copy Details"}
                          </button>
                        </div>

                        <div className="space-y-5 p-5 sm:p-6">
                          {Object.entries(details).filter(
                            ([, value]) =>
                              value !== null &&
                              value !== undefined &&
                              String(value).trim() !== ""
                          ).length > 0 ? (
                            <div className="grid gap-4 sm:grid-cols-2">
                              {Object.entries(details)
                                .filter(
                                  ([, value]) =>
                                    value !== null &&
                                    value !== undefined &&
                                    String(value).trim() !== ""
                                )
                                .map(([key, value]) => (
                                  <div
                                    key={key}
                                    className="rounded-xl bg-slate-50 p-4"
                                  >
                                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                      {formatLabel(key)}
                                    </p>

                                    <p className="mt-2 break-words text-lg font-bold text-[#3154A5]">
                                      {value}
                                    </p>
                                  </div>
                                ))}
                            </div>
                          ) : (
                            <p className="text-sm text-slate-500">
                              No additional payment details provided.
                            </p>
                          )}

                          {method.giving_purpose && (
                            <div className="rounded-xl border border-[#5BC0E3]/30 bg-[#5BC0E3]/10 p-4">
                              <p className="text-xs font-bold uppercase tracking-wider text-[#3154A5]">
                                Giving Purpose
                              </p>
                              <p className="mt-2 text-sm leading-7 text-slate-700">
                                {method.giving_purpose}
                              </p>
                            </div>
                          )}

                          {method.instructions && (
                            <div className="rounded-xl bg-blue-50 p-5 text-sm leading-7 text-slate-700">
                              <h4 className="font-bold text-[#3154A5]">
                                Payment Instructions
                              </h4>
                              <p className="mt-2 whitespace-pre-line">
                                {method.instructions}
                              </p>
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-300 px-6 py-10 text-center">
                  <Smartphone className="mx-auto h-10 w-10 text-[#3154A5]" />

                  <h3 className="mt-4 text-xl font-bold text-[#172B55]">
                    Giving Details Coming Soon
                  </h3>

                  <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-slate-600">
                    Our Treasurer will update the official payment details
                    here. Please check back soon.
                  </p>
                </div>
              )}

              <div className="flex items-start gap-3 rounded-xl bg-emerald-50 p-5">
                <ShieldCheck className="mt-1 h-5 w-5 shrink-0 text-emerald-600" />

                <p className="text-sm leading-6 text-emerald-800">
                  Always verify the payment details before sending your
                  contribution. Only use the official details published by
                  Network Evangelistic Team, JOOUST Chapter.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="px-5 py-16 sm:px-8">
        <div className="mx-auto max-w-4xl rounded-3xl bg-[#762A7D] px-7 py-12 text-center text-white sm:px-14">
          <BookOpen className="mx-auto h-10 w-10 text-[#5BC0E3]" />

          <h2 className="mt-5 text-3xl font-bold">
            Give, Not Out of Obligation, But With Love
          </h2>

          <p className="mx-auto mt-5 max-w-2xl text-base leading-8 text-white/85">
            "Each of you should give what you have decided in your heart to
            give, not reluctantly or under compulsion, for God loves a cheerful
            giver."
          </p>

          <p className="mt-4 font-bold text-[#5BC0E3]">
            2 Corinthians 9:7
          </p>

          <div className="mt-8 inline-flex items-center gap-2 rounded-full bg-white/10 px-5 py-3 text-sm font-semibold">
            <Heart className="h-4 w-4 text-[#5BC0E3]" />
            Thank you for supporting God's work
          </div>
        </div>
      </section>
    </main>
  );
};
