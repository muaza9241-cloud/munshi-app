"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  MessageCircle,
  Package,
  ShieldCheck,
  ShoppingCart,
  Users,
  WifiOff,
} from "lucide-react";
import { useMunshi } from "@/components/MunshiProvider";

// Single placeholder constant — replace with your real support WhatsApp number (international format, no +)
const SUPPORT_WHATSAPP_NUMBER = "923000000000";

const FEATURE_ICONS = [
  BookOpen,
  ShoppingCart,
  Package,
  BarChart3,
  Users,
  WifiOff,
];

export default function LandingPage() {
  const { dict, shop } = useMunshi();

  const primaryHref = "/app";
  const primaryLabel = shop ? dict.landing.ctaOpenApp : dict.landing.ctaPrimary;
  const supportWaUrl = `https://wa.me/${SUPPORT_WHATSAPP_NUMBER}?text=${encodeURIComponent(
    "Assalam o Alaikum, Munshi Kiryana app ke baare mein maloomat chahiye."
  )}`;

  return (
    <div className="space-y-8 py-2">
      {/* 1. Hero Section */}
      <section className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row items-center gap-6">
          <div className="flex-1 space-y-4 text-center sm:text-start">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-900 border border-blue-200 text-xs font-bold">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>{dict.landing.badge}</span>
            </span>

            <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 leading-tight">
              {dict.landing.heroTitle}
            </h1>

            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              {dict.landing.heroSubtext}
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <Link
                href={primaryHref}
                className="px-6 py-4 rounded-2xl bg-blue-900 hover:bg-blue-800 text-white font-extrabold text-base shadow-sm flex items-center justify-center gap-2 min-h-[54px]"
              >
                <span>{primaryLabel}</span>
                <ArrowRight className="w-5 h-5 rtl:rotate-180" />
              </Link>

              {!shop && (
                <Link
                  href="/login"
                  className="px-5 py-4 rounded-2xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 font-bold text-sm flex items-center justify-center min-h-[54px]"
                >
                  {dict.landing.ctaLogin}
                </Link>
              )}
            </div>
          </div>

          <div className="shrink-0 flex items-center justify-center">
            <img
              src="/icon.svg"
              alt={dict.landing.heroImgAlt}
              width={136}
              height={136}
              className="w-28 h-28 sm:w-36 sm:h-36 rounded-3xl shadow-md border border-slate-200"
            />
          </div>
        </div>
      </section>

      {/* 2. Features Section */}
      <section className="space-y-4">
        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 px-1">
          {dict.landing.featuresTitle}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {dict.landing.features.map((feat, idx) => {
            const Icon = FEATURE_ICONS[idx] ?? BookOpen;
            return (
              <div
                key={feat.title}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex items-start gap-3.5"
              >
                <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-900 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-extrabold text-base text-slate-900">
                    {feat.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {feat.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Kaise Kaam Karta Hai (3 Simple Steps) */}
      <section className="bg-slate-900 text-white rounded-3xl p-6 space-y-4 shadow-sm">
        <h2 className="text-xl sm:text-2xl font-extrabold">
          {dict.landing.howTitle}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {dict.landing.steps.map((step) => (
            <div
              key={step.title}
              className="rounded-2xl bg-white/10 border border-white/10 p-4 space-y-1.5"
            >
              <div className="flex items-center gap-1.5 font-extrabold text-sm text-amber-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{step.title}</span>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed">
                {step.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. FAQ Section */}
      <section className="space-y-3">
        <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 px-1">
          {dict.landing.faqTitle}
        </h2>

        <div className="space-y-2.5">
          {dict.landing.faqs.map((item) => (
            <div
              key={item.q}
              className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-1.5"
            >
              <h3 className="font-extrabold text-sm sm:text-base text-blue-900">
                {item.q}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {item.a}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Contact / WhatsApp Footer Section */}
      <section className="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="text-center sm:text-start space-y-1">
          <h2 className="text-base font-extrabold text-slate-900">
            {dict.landing.contactTitle}
          </h2>
          <p className="text-xs text-slate-600">{dict.landing.contactDesc}</p>
        </div>

        <a
          href={supportWaUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full sm:w-auto px-5 py-3.5 rounded-2xl bg-[#25D366] hover:bg-[#1FB857] text-gray-950 font-extrabold text-sm flex items-center justify-center gap-2 shadow-sm shrink-0 min-h-[48px]"
        >
          <MessageCircle className="w-5 h-5" />
          <span>{dict.landing.contactWhatsappBtn}</span>
        </a>
      </section>
    </div>
  );
}
