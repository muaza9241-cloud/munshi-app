"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  CalendarCheck2,
  CloudOff,
  LogOut,
  Menu,
  MessageCircle,
  Package,
  RefreshCw,
  ShieldAlert,
  ShoppingBag,
  ShoppingCart,
  UserCog,
  Wifi,
  X,
} from "lucide-react";
import { useMunshi } from "@/components/MunshiProvider";
import { VoiceAssistantDrawer } from "@/components/VoiceAssistantDrawer";
import { getRoleLabel, LANGUAGE_LABELS } from "@/lib/i18n";
import { canRecordPurchases, canViewProfit } from "@/lib/permissions";
import type { Language } from "@/types/munshi";

const LANGUAGES: Language[] = ["roman_ur", "ur", "en"];

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);

  const {
    language,
    setLanguage,
    dict,
    shop,
    activeRole,
    actorName,
    isDemoMode,
    isOnline,
    isSyncing,
    pendingCount,
    triggerSync,
    signOut,
  } = useMunshi();

  const handleSignOut = async () => {
    await signOut();
    router.push("/login");
  };

  const isPublicLanding = pathname === "/";

  const isActive = (href: string) => {
    if (href === "/app") return pathname === "/app" || pathname.startsWith("/customers");
    return pathname.startsWith(href);
  };

  const bottomTabs = [
    { href: "/app", label: dict.nav.khata, icon: BookOpen },
    { href: "/sales", label: dict.nav.sales, icon: ShoppingCart },
    { href: "/stock", label: dict.nav.stock, icon: Package },
    { href: "/closing", label: dict.nav.closing, icon: CalendarCheck2 },
  ];

  const moreLinks = [
    ...(canRecordPurchases(activeRole)
      ? [{ href: "/purchases", label: dict.nav.purchases, icon: ShoppingBag }]
      : []),
    {
      href: "/reports",
      label: canViewProfit(activeRole) ? dict.nav.reports : dict.reports.addExpenseTitle,
      icon: BarChart3,
    },
    { href: "/settings", label: dict.nav.settings, icon: UserCog },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-gray-900">
      {/* Top Sticky App Bar (Hidden when printing) */}
      <header className="sticky top-0 z-30 bg-blue-900 text-white shadow-md print:hidden">
        <div className="max-w-3xl mx-auto px-3 py-3 flex flex-wrap items-center justify-between gap-2">
          <Link href={shop ? "/app" : "/"} className="flex items-center gap-2 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <BookOpen className="w-6 h-6 text-white" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-lg leading-tight truncate">
                {shop && !isPublicLanding ? shop.name : dict.appName}
              </div>
              <div className="text-xs text-blue-100 truncate">
                {shop && !isPublicLanding
                  ? `${actorName} • ${getRoleLabel(language, activeRole)}`
                  : dict.tagline}
              </div>
            </div>
          </Link>

          {/* Language Toggle + Sign Out */}
          <div className="flex items-center gap-1.5">
            <div
              className="inline-flex rounded-xl bg-black/20 p-1"
              role="group"
              aria-label="Language"
            >
              {LANGUAGES.map((lang) => {
                const active = language === lang;
                return (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition min-h-[34px] ${
                      active
                        ? "bg-white text-blue-900 font-semibold shadow-sm"
                        : "text-white/90 hover:text-white hover:bg-white/10"
                    }`}
                  >
                    {LANGUAGE_LABELS[lang].short}
                  </button>
                );
              })}
            </div>

            {shop && !isPublicLanding && (
              <button
                type="button"
                onClick={handleSignOut}
                title={dict.nav.signOut}
                aria-label={dict.nav.signOut}
                className="p-2.5 rounded-xl bg-white/15 hover:bg-white/25 transition min-h-[42px] min-w-[42px] flex items-center justify-center"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Offline / Sync Status Strip */}
        {shop && !isPublicLanding && (
          <div className="bg-slate-900 text-white border-t border-white/10">
            <div className="max-w-3xl mx-auto px-3 py-1.5 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                {isOnline ? (
                  <>
                    <Wifi className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    <span className="text-slate-100 font-medium">
                      {isDemoMode ? dict.status.demoMode : dict.status.online}
                    </span>
                  </>
                ) : (
                  <>
                    <CloudOff className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span className="text-amber-200 font-semibold">
                      {dict.status.offline}
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2">
                {pendingCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => triggerSync()}
                    disabled={!isOnline || isSyncing}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-400 text-gray-950 font-bold disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${isSyncing ? "animate-spin" : ""}`}
                    />
                    <span>
                      {isSyncing
                        ? dict.status.syncing
                        : `${dict.status.pendingChanges} (${pendingCount})`}
                    </span>
                  </button>
                ) : (
                  <span className="text-slate-200">{dict.status.allSynced}</span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Quick Desktop / Tablet Secondary Strip */}
        {shop && !isPublicLanding && (
          <nav className="hidden sm:block bg-white text-gray-700 border-b border-gray-200">
            <div className="max-w-3xl mx-auto px-3 flex items-center gap-1 overflow-x-auto py-1.5">
              {[...bottomTabs, ...moreLinks].map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                      active
                        ? "bg-blue-900 text-white"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </nav>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-3xl mx-auto px-3 py-4 pb-24 sm:pb-8">
        {children}
      </main>

      {/* Required Disclaimer & Privacy Footer */}
      <footer className="border-t border-gray-200 bg-white mt-auto pb-20 sm:pb-4 print:pb-4">
        <div className="max-w-3xl mx-auto px-4 py-4 text-center space-y-1.5">
          <p className="text-xs font-semibold text-gray-800 flex items-center justify-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{dict.disclaimer}</span>
          </p>
          <p className="text-[11px] text-gray-500">{dict.privacyNote}</p>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar */}
      {shop && !isPublicLanding && (
        <nav className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-gray-200 shadow-lg print:hidden">
          <div className="grid grid-cols-5 h-16">
            {bottomTabs.map((tab) => {
              const Icon = tab.icon;
              const active = isActive(tab.href);
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  onClick={() => setMoreOpen(false)}
                  className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition ${
                    active ? "text-blue-900 bg-blue-50" : "text-slate-700"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="truncate max-w-[70px]">{tab.label}</span>
                </Link>
              );
            })}

            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition ${
                moreOpen ||
                moreLinks.some((m) => isActive(m.href))
                  ? "text-blue-900 bg-blue-50"
                  : "text-slate-700"
              }`}
            >
              {moreOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              <span>{dict.nav.more}</span>
            </button>
          </div>

          {moreOpen && (
            <div className="border-t border-gray-200 bg-white p-3 grid grid-cols-3 gap-2">
              {moreLinks.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={`flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-2xl border text-xs font-bold text-center ${
                      active
                        ? "bg-blue-900 text-white border-blue-900"
                        : "bg-gray-50 text-gray-800 border-gray-200"
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </nav>
      )}
      {/* Global Floating Munshi Assistant Button */}
      {shop && !isPublicLanding && (
        <>
          <button
            type="button"
            onClick={() => setVoiceOpen(true)}
            aria-label={dict.voice.buttonLabel}
            title={dict.voice.buttonLabel}
            className="fixed bottom-20 right-4 sm:bottom-6 sm:right-6 z-40 w-16 h-16 rounded-full bg-amber-400 hover:bg-amber-300 active:scale-95 text-gray-950 shadow-xl border-2 border-white flex items-center justify-center transition print:hidden"
          >
            <MessageCircle className="w-7 h-7" />
          </button>

          <VoiceAssistantDrawer
            open={voiceOpen}
            onClose={() => setVoiceOpen(false)}
          />
        </>
      )}
    </div>
  );
}
