"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  CheckCircle2,
  Clock,
  MessageCircle,
  MinusCircle,
  Phone,
  PlusCircle,
  RotateCcw,
} from "lucide-react";
import { useMunshi } from "@/components/MunshiProvider";
import { buildWhatsappReminderTemplate } from "@/lib/i18n";
import { canVoidEntries } from "@/lib/permissions";
import {
  computeCustomerSummary,
  formatPkr,
  normalizePakistaniPhoneForWa,
  parsePkrToPaisa,
} from "@/lib/money";
import {
  getOfflineDb,
  queueCustomerCreditLimitUpdate,
  queueLedgerAdd,
  queueLedgerVoid,
} from "@/lib/offline";
import type { Customer, LedgerEntry, LedgerEntryType } from "@/types/munshi";

const QUICK_RS = [100, 500, 1000, 2000];

function defaultDueDateIso(dueDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + dueDays);
  return d.toISOString().slice(0, 10);
}

export default function CustomerDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const customerId = params?.id;

  const { dict, language, shop, userId, actorName, activeRole, loading, triggerSync } = useMunshi();

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [notFound, setNotFound] = useState(false);

  // 3-tap entry composer state (Tap 1: type, Tap 2: amount/note, Tap 3: confirm)
  const [composerType, setComposerType] = useState<LedgerEntryType | null>(null);
  const [amountRs, setAmountRs] = useState("");
  const [note, setNote] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [composerError, setComposerError] = useState<string | null>(null);
  const [savingEntry, setSavingEntry] = useState(false);

  // Void (undo) modal state
  const [voidTarget, setVoidTarget] = useState<LedgerEntry | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [voidError, setVoidError] = useState<string | null>(null);
  const [voiding, setVoiding] = useState(false);

  // Optional credit limit inline editor state
  const [editingLimit, setEditingLimit] = useState(false);
  const [limitInputRs, setLimitInputRs] = useState("");
  const [savingLimit, setSavingLimit] = useState(false);

  // Editable WhatsApp template state
  const [waMessage, setWaMessage] = useState("");

  const loadCustomerAndLedger = useCallback(async () => {
    if (!shop || !customerId || typeof window === "undefined") return;
    const db = getOfflineDb();
    const cust = await db.customers.get(customerId);
    if (!cust || cust.shop_id !== shop.id) {
      setNotFound(true);
      return;
    }

    const ledgerList = await db.ledgerEntries
      .where("customer_id")
      .equals(customerId)
      .filter((e) => e.shop_id === shop.id)
      .toArray();

    ledgerList.sort((a, b) => b.created_at.localeCompare(a.created_at));
    setCustomer(cust);
    setEntries(ledgerList);
    setNotFound(false);
  }, [shop, customerId]);

  useEffect(() => {
    if (loading) return;
    if (!shop) {
      router.replace(userId ? "/onboarding" : "/login");
      return;
    }
    void loadCustomerAndLedger();
  }, [loading, shop, userId, router, loadCustomerAndLedger]);

  const summary = useMemo(() => {
    if (!customer) return null;
    return computeCustomerSummary(customer, entries);
  }, [customer, entries]);

  // Refresh polite WhatsApp template when customer, balance, or language changes
  useEffect(() => {
    if (!customer || !shop || !summary) return;
    setWaMessage(
      buildWhatsappReminderTemplate({
        lang: language,
        customerName: customer.name,
        shopName: shop.name,
        balancePaisa: summary.balancePaisa,
      })
    );
  }, [customer, shop, summary?.balancePaisa, language, summary]);

  const openComposer = (type: LedgerEntryType) => {
    setComposerType(type);
    setAmountRs("");
    setNote("");
    setDueDate(defaultDueDateIso(customer?.due_days ?? 15));
    setComposerError(null);
  };

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shop || !customer || !composerType) return;

    const paisa = parsePkrToPaisa(amountRs);
    if (paisa === null) {
      setComposerError(dict.customerDetail.invalidAmount);
      return;
    }

    setSavingEntry(true);
    setComposerError(null);
    try {
      await queueLedgerAdd({
        shopId: shop.id,
        customerId: customer.id,
        userId,
        actorName,
        entryType: composerType,
        amountPaisa: paisa,
        note,
        dueDate: composerType === "udhaar" ? dueDate : null,
      });

      setComposerType(null);
      setAmountRs("");
      setNote("");
      await loadCustomerAndLedger();
      void triggerSync();
    } catch (err) {
      setComposerError(err instanceof Error ? err.message : "Failed to save entry");
    } finally {
      setSavingEntry(false);
    }
  };

  const handleConfirmVoid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidTarget) return;
    if (!voidReason.trim()) {
      setVoidError(dict.customerDetail.voidReasonRequired);
      return;
    }

    setVoiding(true);
    setVoidError(null);
    try {
      await queueLedgerVoid({
        entryId: voidTarget.id,
        reason: voidReason,
        userId,
        actorName,
      });
      setVoidTarget(null);
      setVoidReason("");
      await loadCustomerAndLedger();
      void triggerSync();
    } catch (err) {
      setVoidError(err instanceof Error ? err.message : "Could not void entry");
    } finally {
      setVoiding(false);
    }
  };

  const handleSaveCreditLimit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer) return;
    const nextLimitPaisa = limitInputRs.trim()
      ? parsePkrToPaisa(limitInputRs, { allowZero: true }) ?? 0
      : 0;

    setSavingLimit(true);
    try {
      await queueCustomerCreditLimitUpdate({
        customerId: customer.id,
        userId,
        creditLimitPaisa: nextLimitPaisa,
      });
      setEditingLimit(false);
      await loadCustomerAndLedger();
      void triggerSync();
    } finally {
      setSavingLimit(false);
    }
  };

  if (loading || !shop) {
    return (
      <div className="py-12 text-center text-gray-500 font-medium">
        Loading...
      </div>
    );
  }

  if (notFound || !customer || !summary) {
    return (
      <div className="py-12 text-center space-y-4">
        <p className="text-gray-600 font-medium">{dict.dashboard.noCustomers}</p>
        <Link
          href="/app"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-blue-900 text-white font-bold"
        >
          <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
          <span>{dict.customerDetail.backToKhata}</span>
        </Link>
      </div>
    );
  }

  const waDigits = normalizePakistaniPhoneForWa(
    customer.whatsapp_phone || customer.phone
  );
  const waUrl = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(waMessage)}`
    : null;

  return (
    <div className="space-y-4">
      {/* Back Button */}
      <Link
        href="/app"
        className="inline-flex items-center gap-2 text-sm font-bold text-blue-900 hover:underline py-1"
      >
        <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
        <span>{dict.customerDetail.backToKhata}</span>
      </Link>

      {/* Customer Summary Card */}
      <section className="bg-white rounded-3xl border border-gray-200 p-5 shadow-sm space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-gray-900">
              {customer.name}
            </h1>
            {customer.phone && (
              <p className="text-sm text-gray-600 flex items-center gap-1.5 mt-1">
                <Phone className="w-4 h-4" />
                <span dir="ltr">{customer.phone}</span>
              </p>
            )}
            {customer.address && (
              <p className="text-xs text-gray-500 mt-0.5">{customer.address}</p>
            )}
          </div>

          <div className="text-end">
            <div className="text-xs font-bold uppercase text-gray-500">
              {dict.customerDetail.currentBalance}
            </div>
            <div
              className={`text-3xl font-extrabold mt-0.5 ${
                summary.balancePaisa > 0
                  ? "text-red-600"
                  : summary.balancePaisa < 0
                    ? "text-blue-900"
                    : "text-gray-700"
              }`}
            >
              {formatPkr(summary.balancePaisa)}
            </div>
          </div>
        </div>

        {/* Sub-totals */}
        <div className="grid grid-cols-3 gap-2 pt-3 border-t border-gray-100 text-center">
          <div>
            <div className="text-[11px] font-semibold text-gray-500">
              {dict.customerDetail.totalUdhaar}
            </div>
            <div className="text-sm font-bold text-gray-900">
              {formatPkr(summary.totalUdhaarPaisa)}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold text-gray-500">
              {dict.customerDetail.totalPaid}
            </div>
            <div className="text-sm font-bold text-blue-900">
              {formatPkr(summary.totalPaidPaisa)}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold text-gray-500">
              {dict.customerDetail.creditLimit}
            </div>
            {editingLimit ? (
              <form
                onSubmit={handleSaveCreditLimit}
                className="flex items-center justify-center gap-1 mt-1"
              >
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={limitInputRs}
                  onChange={(e) => setLimitInputRs(e.target.value)}
                  className="w-20 rounded-lg border border-gray-300 px-2 py-1 text-xs font-bold text-center"
                />
                <button
                  type="submit"
                  disabled={savingLimit}
                  className="px-2 py-1 rounded-lg bg-blue-900 text-white text-[11px] font-bold"
                >
                  {dict.customerDetail.saveLimitBtn}
                </button>
              </form>
            ) : (
              <div className="space-y-0.5">
                <div className="text-sm font-bold text-gray-900">
                  {customer.credit_limit_paisa > 0
                    ? formatPkr(customer.credit_limit_paisa)
                    : dict.customerDetail.noLimitSet}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setLimitInputRs(
                      String(Math.round(customer.credit_limit_paisa / 100))
                    );
                    setEditingLimit(true);
                  }}
                  className="text-[11px] font-bold text-blue-900 hover:underline"
                >
                  {dict.customerDetail.editLimitBtn}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Credit Limit & Overdue Warnings */}
        {summary.isOverLimit && (
          <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-red-900">
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed">
              <div className="font-extrabold">
                {dict.customerDetail.limitWarningTitle}
              </div>
              <div>{dict.customerDetail.limitWarningBody}</div>
            </div>
          </div>
        )}

        {summary.isOverdue && (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-center gap-2.5 text-amber-900 text-xs font-bold">
            <Clock className="w-5 h-5 text-amber-600 shrink-0" />
            <span>
              {dict.customerDetail.overdueWarning} ({summary.overdueDays}{" "}
              {dict.dashboard.daysOverdue})
            </span>
          </div>
        )}
      </section>

      {/* Tap 1: Big 3-Tap Udhaar / Payment Buttons */}
      {!composerType ? (
        <section className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => openComposer("udhaar")}
            className="py-4 px-3 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-base shadow-sm flex items-center justify-center gap-2 min-h-[60px]"
          >
            <PlusCircle className="w-6 h-6 shrink-0" />
            <span>{dict.customerDetail.addUdhaarBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => openComposer("payment")}
            className="py-4 px-3 rounded-2xl bg-blue-900 hover:bg-blue-800 text-white font-extrabold text-base shadow-sm flex items-center justify-center gap-2 min-h-[60px]"
          >
            <MinusCircle className="w-6 h-6 shrink-0" />
            <span>{dict.customerDetail.addPaymentBtn}</span>
          </button>
        </section>
      ) : (
        /* Tap 2 & 3: Amount + Quick Chips + Confirm */
        <section className="bg-white rounded-3xl border-2 border-blue-900 p-5 shadow-md space-y-4">
          <div className="flex items-center justify-between">
            <h2
              className={`text-lg font-extrabold ${
                composerType === "udhaar" ? "text-red-700" : "text-blue-900"
              }`}
            >
              {composerType === "udhaar"
                ? dict.customerDetail.addUdhaarBtn
                : dict.customerDetail.addPaymentBtn}
            </h2>
            <button
              type="button"
              onClick={() => setComposerType(null)}
              className="text-sm font-semibold text-gray-500 hover:text-gray-800"
            >
              {dict.customerDetail.cancelBtn}
            </button>
          </div>

          <form onSubmit={handleSaveEntry} className="space-y-4">
            {composerError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-medium">
                {composerError}
              </div>
            )}

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                {dict.customerDetail.amountLabel}
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="1"
                autoFocus
                required
                value={amountRs}
                onChange={(e) => setAmountRs(e.target.value)}
                placeholder="0"
                className="w-full rounded-2xl border border-gray-300 px-4 py-3.5 text-2xl font-extrabold text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>

            {/* Quick Tap Amounts */}
            <div>
              <div className="text-xs font-semibold text-gray-500 mb-1.5">
                {dict.customerDetail.quickAmounts}
              </div>
              <div className="grid grid-cols-4 gap-2">
                {QUICK_RS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setAmountRs(String(amt))}
                    className="py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-900 font-bold text-sm"
                  >
                    Rs {amt.toLocaleString("en-US")}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                {dict.customerDetail.noteLabel}
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  composerType === "udhaar"
                    ? dict.customerDetail.notePlaceholderUdhaar
                    : dict.customerDetail.notePlaceholderPayment
                }
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>

            {composerType === "udhaar" && (
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">
                  {dict.customerDetail.dueDateLabel}
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-900"
                />
              </div>
            )}

            {/* Task 5: Pre-save red warning if new udhaar would cross the credit limit */}
            {composerType === "udhaar" &&
              customer.credit_limit_paisa > 0 &&
              (() => {
                const pendingPaisa = parsePkrToPaisa(amountRs) ?? 0;
                const projectedPaisa = summary.balancePaisa + pendingPaisa;
                if (pendingPaisa > 0 && projectedPaisa > customer.credit_limit_paisa) {
                  return (
                    <div className="p-3.5 rounded-2xl bg-red-50 border border-red-300 flex items-start gap-2.5 text-red-900">
                      <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                      <div className="text-xs leading-relaxed">
                        <div className="font-extrabold">
                          {dict.customerDetail.willCrossLimitTitle}
                        </div>
                        <div>
                          {dict.customerDetail.willCrossLimitBody}:{" "}
                          <strong>{formatPkr(projectedPaisa)}</strong> /{" "}
                          {formatPkr(customer.credit_limit_paisa)}
                        </div>
                      </div>
                    </div>
                  );
                }
                return null;
              })()}

            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={() => setComposerType(null)}
                className="flex-1 py-3.5 rounded-2xl border border-gray-300 text-gray-700 font-bold text-base"
              >
                {dict.customerDetail.cancelBtn}
              </button>
              <button
                type="submit"
                disabled={savingEntry}
                className={`flex-1 py-3.5 rounded-2xl text-white font-extrabold text-base shadow-sm disabled:opacity-60 flex items-center justify-center gap-2 ${
                  composerType === "udhaar"
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-blue-900 hover:bg-blue-800"
                }`}
              >
                <CheckCircle2 className="w-5 h-5" />
                <span>{dict.customerDetail.confirmSaveBtn}</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* One-Tap WhatsApp Reminder Card */}
      <section className="bg-white rounded-3xl border border-gray-200 p-5 shadow-sm space-y-3">
        <div className="flex items-center gap-2 text-emerald-800 font-extrabold text-base">
          <MessageCircle className="w-5 h-5 text-emerald-600" />
          <span>{dict.customerDetail.whatsappTitle}</span>
        </div>
        <p className="text-xs text-gray-600">{dict.customerDetail.whatsappDesc}</p>

        <textarea
          rows={4}
          value={waMessage}
          onChange={(e) => setWaMessage(e.target.value)}
          className="w-full rounded-2xl border border-gray-300 p-3 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-600"
        />
        <p className="text-[11px] text-gray-500">
          {dict.customerDetail.editTemplateHint}
        </p>

        {waUrl ? (
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3.5 px-4 rounded-2xl bg-[#25D366] hover:bg-[#1FB857] text-gray-950 font-extrabold text-base flex items-center justify-center gap-2 shadow-sm"
          >
            <MessageCircle className="w-5 h-5" />
            <span>{dict.customerDetail.whatsappOpenBtn}</span>
          </a>
        ) : (
          <div className="p-3 rounded-xl bg-gray-100 text-gray-600 text-xs font-medium text-center">
            {dict.customerDetail.whatsappNoPhone}
          </div>
        )}
      </section>

      {/* Immutable Ledger History */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-bold uppercase tracking-wide text-gray-500 px-1">
          {dict.customerDetail.ledgerHistoryTitle} ({entries.length})
        </h2>

        {entries.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-gray-300 p-6 text-center text-sm text-gray-500">
            {dict.customerDetail.noEntries}
          </div>
        ) : (
          <div className="space-y-2.5">
            {entries.map((entry) => {
              const isUdhaar = entry.entry_type === "udhaar";
              const dateLabel = new Date(entry.created_at).toLocaleDateString(
                "en-PK",
                {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                }
              );

              return (
                <div
                  key={entry.id}
                  className={`rounded-2xl border p-4 shadow-sm ${
                    entry.is_voided
                      ? "bg-gray-50 border-gray-200 opacity-75"
                      : "bg-white border-gray-200"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            entry.is_voided
                              ? "bg-gray-200 text-gray-700"
                              : isUdhaar
                                ? "bg-red-100 text-red-800"
                                : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {isUdhaar
                            ? dict.customerDetail.udhaarBadge
                            : dict.customerDetail.paymentBadge}
                        </span>

                        {entry.is_voided && (
                          <span className="px-2 py-0.5 rounded-full bg-gray-800 text-white text-[11px] font-bold inline-flex items-center gap-1">
                            <Ban className="w-3 h-3" />
                            <span>{dict.customerDetail.voidedBadge}</span>
                          </span>
                        )}

                        <span className="text-xs text-gray-500">{dateLabel}</span>
                      </div>

                      {entry.note && (
                        <p
                          className={`text-sm ${
                            entry.is_voided
                              ? "line-through text-gray-500"
                              : "text-gray-800"
                          }`}
                        >
                          {entry.note}
                        </p>
                      )}

                      {entry.due_date && !entry.is_voided && (
                        <p className="text-xs text-gray-500">
                          {dict.customerDetail.dueDateLabel}: {entry.due_date}
                        </p>
                      )}

                      {entry.created_by_name && (
                        <p className="text-[11px] text-gray-400">
                          {dict.roles.recordedBy} {entry.created_by_name}
                        </p>
                      )}

                      {entry.is_voided && entry.void_reason && (
                        <p className="text-xs text-amber-800 font-medium bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 mt-1">
                          {entry.void_reason}
                        </p>
                      )}
                    </div>

                    <div className="text-end shrink-0 space-y-2">
                      <div
                        className={`text-lg font-extrabold ${
                          entry.is_voided
                            ? "line-through text-gray-400"
                            : isUdhaar
                              ? "text-red-600"
                              : "text-blue-900"
                        }`}
                      >
                        {isUdhaar ? "+" : "-"}
                        {formatPkr(entry.amount_paisa)}
                      </div>

                      {!entry.is_voided && canVoidEntries(activeRole) && (
                        <button
                          type="button"
                          onClick={() => {
                            setVoidTarget(entry);
                            setVoidReason("");
                            setVoidError(null);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-gray-300 bg-gray-50 hover:bg-gray-100 text-xs font-bold text-gray-700"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{dict.customerDetail.voidBtn}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Void (Undo with Reason) Modal */}
      {voidTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl shadow-2xl p-5 space-y-4">
            <h3 className="text-lg font-extrabold text-gray-900">
              {dict.customerDetail.voidTitle}
            </h3>
            <p className="text-sm text-gray-600">
              {voidTarget.entry_type === "udhaar"
                ? dict.customerDetail.udhaarBadge
                : dict.customerDetail.paymentBadge}{" "}
              — <strong>{formatPkr(voidTarget.amount_paisa)}</strong>
            </p>

            <form onSubmit={handleConfirmVoid} className="space-y-4">
              {voidError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-medium">
                  {voidError}
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">
                  {dict.customerDetail.voidReasonLabel}
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={voidReason}
                  onChange={(e) => setVoidReason(e.target.value)}
                  placeholder={dict.customerDetail.voidReasonPlaceholder}
                  className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setVoidTarget(null)}
                  className="flex-1 py-3.5 rounded-xl border border-gray-300 text-gray-700 font-bold"
                >
                  {dict.customerDetail.cancelBtn}
                </button>
                <button
                  type="submit"
                  disabled={voiding}
                  className="flex-1 py-3.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold disabled:opacity-60"
                >
                  {dict.customerDetail.voidConfirmBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
