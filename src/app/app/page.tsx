"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowDownUp,
  Banknote,
  ChevronRight,
  Clock,
  MessageCircle,
  Phone,
  Search,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useMunshi } from "@/components/MunshiProvider";
import { AddCustomerModal } from "@/components/AddCustomerModal";
import { buildOverdueWhatsappReminder } from "@/lib/i18n";
import {
  computeCustomerSummary,
  formatPkr,
  normalizePakistaniPhoneForWa,
  parsePkrToPaisa,
} from "@/lib/money";
import { getOfflineDb, queueLedgerAdd } from "@/lib/offline";
import { canViewProfit } from "@/lib/permissions";
import type {
  Customer,
  CustomerSummary,
  Expense,
  LedgerEntry,
  Purchase,
  Sale,
  SaleLine,
} from "@/types/munshi";

type FilterTab = "all" | "debtors" | "overdue";
type SortOption = "highest_udhaar" | "oldest_due" | "name_az";

export default function KhataDashboardPage() {
  const router = useRouter();
  const { dict, language, shop, userId, actorName, activeRole, loading, triggerSync } =
    useMunshi();

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [saleLines, setSaleLines] = useState<SaleLine[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterTab>("all");
  const [sortBy, setSortBy] = useState<SortOption>("highest_udhaar");
  const [showAddModal, setShowAddModal] = useState(false);

  // Payment Received quick modal state (for overdue reminder cards)
  const [paymentTarget, setPaymentTarget] = useState<CustomerSummary | null>(null);
  const [paymentAmountRs, setPaymentAmountRs] = useState("");
  const [paymentNote, setPaymentNote] = useState("");
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [savingPayment, setSavingPayment] = useState(false);

  const loadLocalData = useCallback(async () => {
    if (!shop || typeof window === "undefined") return;
    const db = getOfflineDb();
    const [custList, entryList, saleList, lineList, expList, purList] =
      await Promise.all([
        db.customers
          .where("shop_id")
          .equals(shop.id)
          .filter((c) => !c.is_archived)
          .toArray(),
        db.ledgerEntries.where("shop_id").equals(shop.id).toArray(),
        db.sales
          .where("shop_id")
          .equals(shop.id)
          .filter((s) => !s.is_voided)
          .toArray(),
        db.saleLines.where("shop_id").equals(shop.id).toArray(),
        db.expenses.where("shop_id").equals(shop.id).toArray(),
        db.purchases.where("shop_id").equals(shop.id).toArray(),
      ]);
    setCustomers(custList);
    setEntries(entryList);
    setSales(saleList);
    setSaleLines(lineList);
    setExpenses(expList);
    setPurchases(purList);
  }, [shop]);

  useEffect(() => {
    if (loading) return;
    if (!shop) {
      router.replace(userId ? "/onboarding" : "/login");
      return;
    }
    void loadLocalData();
  }, [loading, shop, userId, router, loadLocalData]);

  const summaries = useMemo<CustomerSummary[]>(() => {
    const entriesByCustomer = new Map<string, LedgerEntry[]>();
    for (const entry of entries) {
      const list = entriesByCustomer.get(entry.customer_id);
      if (list) {
        list.push(entry);
      } else {
        entriesByCustomer.set(entry.customer_id, [entry]);
      }
    }

    return customers.map((c) =>
      computeCustomerSummary(c, entriesByCustomer.get(c.id) ?? [])
    );
  }, [customers, entries]);

  // Task 1: Today's Sale, Today's Profit, and Cash in Hand (all integer paisa)
  const todayStats = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);

    const todaysSales = sales.filter((s) => s.created_at.slice(0, 10) === todayIso);
    const todaySaleIdSet = new Set(todaysSales.map((s) => s.id));

    const todaySalePaisa = todaysSales.reduce((sum, s) => sum + s.total_paisa, 0);
    const todayCashSalesPaisa = todaysSales.reduce(
      (sum, s) => sum + s.paid_paisa,
      0
    );

    const todayCogsPaisa = saleLines
      .filter((l) => todaySaleIdSet.has(l.sale_id))
      .reduce((sum, l) => sum + Math.round(l.unit_cost_paisa * l.qty), 0);

    const todayExpensesPaisa = expenses
      .filter((e) => e.expense_date === todayIso)
      .reduce((sum, e) => sum + e.amount_paisa, 0);

    const todayPaymentsReceivedPaisa = entries
      .filter(
        (e) =>
          !e.is_voided &&
          e.entry_type === "payment" &&
          e.created_at.slice(0, 10) === todayIso
      )
      .reduce((sum, e) => sum + e.amount_paisa, 0);

    const todayCashPurchasesPaisa = purchases
      .filter((p) => p.created_at.slice(0, 10) === todayIso)
      .reduce((sum, p) => sum + p.paid_paisa, 0);

    const todayProfitPaisa = todaySalePaisa - todayCogsPaisa - todayExpensesPaisa;
    const cashInHandPaisa =
      todayCashSalesPaisa +
      todayPaymentsReceivedPaisa -
      todayExpensesPaisa -
      todayCashPurchasesPaisa;

    return { todaySalePaisa, todayProfitPaisa, cashInHandPaisa };
  }, [sales, saleLines, expenses, entries, purchases]);

  const totals = useMemo(() => {
    let totalReceivablePaisa = 0;
    let activeDebtorsCount = 0;
    let overdueCount = 0;

    for (const s of summaries) {
      if (s.balancePaisa > 0) {
        totalReceivablePaisa += s.balancePaisa;
        activeDebtorsCount += 1;
      }
      if (s.isOverdue) {
        overdueCount += 1;
      }
    }
    return { totalReceivablePaisa, activeDebtorsCount, overdueCount };
  }, [summaries]);

  const topDebtors = useMemo(
    () =>
      summaries
        .filter((s) => s.balancePaisa > 0)
        .sort((a, b) => b.balancePaisa - a.balancePaisa)
        .slice(0, 3),
    [summaries]
  );

  const overdueCustomers = useMemo(
    () =>
      summaries
        .filter((s) => s.isOverdue)
        .sort((a, b) => b.overdueDays - a.overdueDays),
    [summaries]
  );

  // Task 3: Filter + sort customer list ("Highest udhaar", "Oldest due", "Name A-Z")
  const filteredSummaries = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = summaries.filter((s) => {
      if (filter === "debtors" && s.balancePaisa <= 0) return false;
      if (filter === "overdue" && !s.isOverdue) return false;
      if (!q) return true;
      return (
        s.customer.name.toLowerCase().includes(q) ||
        (s.customer.phone ?? "").toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === "name_az") {
        return a.customer.name.localeCompare(b.customer.name);
      }
      if (sortBy === "oldest_due") {
        const aDue = a.balancePaisa > 0 ? a.earliestDueDate : null;
        const bDue = b.balancePaisa > 0 ? b.earliestDueDate : null;
        if (aDue && bDue && aDue !== bDue) return aDue.localeCompare(bDue);
        if (aDue && !bDue) return -1;
        if (!aDue && bDue) return 1;
        return b.balancePaisa - a.balancePaisa;
      }
      // Default: highest_udhaar
      return b.balancePaisa - a.balancePaisa;
    });
  }, [summaries, filter, search, sortBy]);

  const openPaymentModal = (summary: CustomerSummary) => {
    setPaymentTarget(summary);
    setPaymentAmountRs(String(Math.max(1, Math.round(summary.balancePaisa / 100))));
    setPaymentNote("");
    setPaymentError(null);
  };

  const handleSaveQuickPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shop || !paymentTarget) return;

    const paisa = parsePkrToPaisa(paymentAmountRs);
    if (paisa === null) {
      setPaymentError(dict.customerDetail.invalidAmount);
      return;
    }

    setSavingPayment(true);
    setPaymentError(null);
    try {
      await queueLedgerAdd({
        shopId: shop.id,
        customerId: paymentTarget.customer.id,
        userId,
        actorName,
        entryType: "payment",
        amountPaisa: paisa,
        note: paymentNote.trim() || dict.dashboard.paymentReceivedBtn,
      });
      setPaymentTarget(null);
      setPaymentAmountRs("");
      setPaymentNote("");
      await loadLocalData();
      void triggerSync();
    } catch (err) {
      setPaymentError(err instanceof Error ? err.message : "Failed to save payment");
    } finally {
      setSavingPayment(false);
    }
  };

  if (loading || !shop) {
    return (
      <div className="py-12 text-center text-gray-500 font-medium">
        Loading Munshi...
      </div>
    );
  }

  const showProfit = canViewProfit(activeRole);

  return (
    <div className="space-y-4">
      {/* Task 1: Today's Sale, Today's Profit & Cash in Hand cards above Total Receivable */}
      <section className="grid grid-cols-3 gap-2">
        <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm">
          <div className="text-[11px] font-bold text-slate-500 truncate">
            {dict.dashboard.todaySale}
          </div>
          <div className="text-base sm:text-lg font-extrabold text-blue-900 mt-0.5 truncate">
            {formatPkr(todayStats.todaySalePaisa)}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm">
          <div className="text-[11px] font-bold text-slate-500 truncate">
            {dict.dashboard.todayProfit}
          </div>
          <div
            className={`text-base sm:text-lg font-extrabold mt-0.5 truncate ${
              !showProfit
                ? "text-slate-400"
                : todayStats.todayProfitPaisa >= 0
                  ? "text-emerald-700"
                  : "text-red-600"
            }`}
          >
            {showProfit ? formatPkr(todayStats.todayProfitPaisa) : "---"}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm">
          <div className="text-[11px] font-bold text-slate-500 truncate">
            {dict.dashboard.cashInHand}
          </div>
          <div
            className={`text-base sm:text-lg font-extrabold mt-0.5 truncate ${
              todayStats.cashInHandPaisa >= 0 ? "text-slate-900" : "text-red-600"
            }`}
          >
            {formatPkr(todayStats.cashInHandPaisa)}
          </div>
        </div>
      </section>

      {/* Summary KPIs */}
      <section className="grid grid-cols-1 gap-3">
        <div className="bg-white rounded-3xl border border-gray-200 p-5 shadow-sm flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-gray-500">
              {dict.dashboard.totalReceivable}
            </p>
            <p className="text-3xl font-extrabold text-red-600 mt-1">
              {formatPkr(totals.totalReceivablePaisa)}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="px-4 py-3.5 rounded-2xl bg-blue-900 text-white hover:bg-blue-800 font-bold text-sm flex items-center gap-2 shadow-sm shrink-0 min-h-[52px]"
          >
            <UserPlus className="w-5 h-5" />
            <span>{dict.nav.addCustomer}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-900 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xl font-extrabold text-gray-900">
                {totals.activeDebtorsCount}
              </div>
              <div className="text-xs font-medium text-gray-500">
                {dict.dashboard.activeDebtors}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setFilter(filter === "overdue" ? "all" : "overdue")}
            className={`text-start rounded-2xl border p-4 shadow-sm flex items-center gap-3 transition ${
              filter === "overdue"
                ? "bg-amber-50 border-amber-400"
                : "bg-white border-gray-200"
            }`}
          >
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xl font-extrabold text-amber-800">
                {totals.overdueCount}
              </div>
              <div className="text-xs font-medium text-gray-600">
                {dict.dashboard.overdueCount}
              </div>
            </div>
          </button>
        </div>
      </section>

      {/* Search + Big Filter Tabs */}
      <section className="space-y-2.5">
        <div className="relative">
          <Search className="w-5 h-5 text-gray-400 absolute left-4 top-3.5" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={dict.dashboard.searchPlaceholder}
            className="w-full rounded-2xl border border-gray-300 bg-white pl-12 pr-4 py-3 text-base shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-900"
          />
        </div>

        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ["all", dict.dashboard.filterAll],
              ["debtors", dict.dashboard.filterDebtors],
              ["overdue", dict.dashboard.filterOverdue],
            ] as [FilterTab, string][]
          ).map(([tabKey, label]) => (
            <button
              key={tabKey}
              type="button"
              onClick={() => setFilter(tabKey)}
              className={`py-2.5 px-2 rounded-xl text-sm font-bold border transition min-h-[44px] ${
                filter === tabKey
                  ? "bg-blue-900 text-white border-blue-900 shadow-sm"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* Task 2: Overdue Alert Strip with WhatsApp Reminder & Payment Received buttons */}
      {filter === "all" && !search && overdueCustomers.length > 0 && (
        <section className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{dict.dashboard.overdueTitle}</span>
          </div>
          <div className="flex gap-2.5 overflow-x-auto pb-1">
            {overdueCustomers.map((s) => {
              const waDigits = normalizePakistaniPhoneForWa(
                s.customer.whatsapp_phone || s.customer.phone
              );
              const waText = buildOverdueWhatsappReminder({
                lang: language,
                customerName: s.customer.name,
                storeName: shop.name,
                balancePaisa: s.balancePaisa,
              });
              const waHref = waDigits
                ? `https://wa.me/${waDigits}?text=${encodeURIComponent(waText)}`
                : `https://wa.me/?text=${encodeURIComponent(waText)}`;

              return (
                <div
                  key={s.customer.id}
                  className="shrink-0 bg-white border border-amber-200 rounded-2xl p-3.5 shadow-sm min-w-[220px] flex flex-col justify-between gap-2.5"
                >
                  <Link href={`/customers/${s.customer.id}`} className="block">
                    <div className="font-bold text-sm text-gray-900 truncate">
                      {s.customer.name}
                    </div>
                    <div className="text-lg font-extrabold text-red-600">
                      {formatPkr(s.balancePaisa)}
                    </div>
                    <div className="text-[11px] font-semibold text-amber-700">
                      {s.overdueDays} {dict.dashboard.daysOverdue}
                    </div>
                  </Link>

                  <div className="grid grid-cols-1 gap-1.5">
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-2 px-2.5 rounded-xl bg-[#25D366] hover:bg-[#1FB857] text-gray-950 font-bold text-xs flex items-center justify-center gap-1.5 min-h-[38px]"
                    >
                      <MessageCircle className="w-4 h-4 shrink-0" />
                      <span>{dict.dashboard.whatsappReminderBtn}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => openPaymentModal(s)}
                      className="w-full py-2 px-2.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 min-h-[38px]"
                    >
                      <Banknote className="w-4 h-4 shrink-0" />
                      <span>{dict.dashboard.paymentReceivedBtn}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Top Debtors Quick Pills */}
      {filter === "all" && !search && topDebtors.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-wide text-gray-500 px-1">
            {dict.dashboard.topDebtorsTitle}
          </h2>
          <div className="grid grid-cols-3 gap-2">
            {topDebtors.map((s) => (
              <Link
                key={s.customer.id}
                href={`/customers/${s.customer.id}`}
                className="bg-white border border-gray-200 rounded-2xl p-3 shadow-sm hover:border-blue-900 transition"
              >
                <div className="text-xs font-bold text-gray-800 truncate">
                  {s.customer.name}
                </div>
                <div className="text-sm font-extrabold text-red-600 mt-1">
                  {formatPkr(s.balancePaisa)}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Task 3: Full Customer List + Sorting Dropdown */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 px-1">
          <h2 className="text-xs font-bold uppercase tracking-wide text-gray-500">
            {dict.dashboard.allCustomersTitle} ({filteredSummaries.length})
          </h2>

          <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
            <ArrowDownUp className="w-3.5 h-3.5 text-blue-900 shrink-0" />
            <span className="sr-only">{dict.dashboard.sortLabel}</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label={dict.dashboard.sortLabel}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-800 shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-900 min-h-[38px]"
            >
              <option value="highest_udhaar">{dict.dashboard.sortHighestUdhaar}</option>
              <option value="oldest_due">{dict.dashboard.sortOldestDue}</option>
              <option value="name_az">{dict.dashboard.sortNameAz}</option>
            </select>
          </label>
        </div>

        {filteredSummaries.length === 0 ? (
          <div className="bg-white rounded-3xl border border-dashed border-gray-300 p-8 text-center space-y-3">
            <p className="text-gray-600 font-medium">{dict.dashboard.noCustomers}</p>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-blue-900 hover:bg-blue-800 text-white font-bold text-sm"
            >
              <UserPlus className="w-4 h-4" />
              <span>{dict.dashboard.addFirstCustomer}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredSummaries.map((s) => {
              const owing = s.balancePaisa > 0;
              const advance = s.balancePaisa < 0;
              return (
                <Link
                  key={s.customer.id}
                  href={`/customers/${s.customer.id}`}
                  className="block bg-white rounded-2xl border border-gray-200 p-4 shadow-sm hover:border-blue-900 active:scale-[0.99] transition"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-base text-gray-900 truncate">
                          {s.customer.name}
                        </span>
                        {s.isOverdue && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                            {dict.dashboard.overdueBadge} ({s.overdueDays}d)
                          </span>
                        )}
                        {s.isOverLimit && (
                          <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-800 text-[11px] font-bold">
                            {dict.dashboard.overLimitBadge}
                          </span>
                        )}
                      </div>

                      {s.customer.phone && (
                        <div className="text-xs text-gray-500 flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5" />
                          <span dir="ltr">{s.customer.phone}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-end">
                        <div
                          className={`text-lg font-extrabold ${
                            owing
                              ? "text-red-600"
                              : advance
                                ? "text-blue-900"
                                : "text-gray-500"
                          }`}
                        >
                          {s.balancePaisa === 0
                            ? formatPkr(0)
                            : formatPkr(Math.abs(s.balancePaisa))}
                        </div>
                        <div className="text-[11px] font-semibold text-gray-500">
                          {owing
                            ? dict.dashboard.tapToOpen
                            : advance
                              ? dict.dashboard.advance
                              : dict.dashboard.settled}
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-gray-400 rtl:rotate-180" />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Quick Payment Received Modal (from Overdue cards) */}
      {paymentTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-gray-900">
                {dict.dashboard.paymentModalTitle}
              </h3>
              <button
                type="button"
                onClick={() => setPaymentTarget(null)}
                className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700"
                aria-label={dict.customerDetail.cancelBtn}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-50 rounded-2xl p-3 flex items-center justify-between text-sm">
              <span className="font-bold text-gray-900 truncate">
                {paymentTarget.customer.name}
              </span>
              <span className="font-extrabold text-red-600 shrink-0">
                {formatPkr(paymentTarget.balancePaisa)}
              </span>
            </div>

            <form onSubmit={handleSaveQuickPayment} className="space-y-4">
              {paymentError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-medium">
                  {paymentError}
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
                  value={paymentAmountRs}
                  onChange={(e) => setPaymentAmountRs(e.target.value)}
                  className="w-full rounded-2xl border border-gray-300 px-4 py-3 text-2xl font-extrabold text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-900"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[500, 1000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setPaymentAmountRs(String(amt))}
                    className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs"
                  >
                    Rs {amt.toLocaleString("en-US")}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    setPaymentAmountRs(
                      String(Math.max(1, Math.round(paymentTarget.balancePaisa / 100)))
                    )
                  }
                  className="py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-900 font-bold text-xs border border-blue-200"
                >
                  {dict.dashboard.paymentFullBtn}
                </button>
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">
                  {dict.customerDetail.noteLabel}
                </label>
                <input
                  type="text"
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  placeholder={dict.customerDetail.notePlaceholderPayment}
                  className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-900"
                />
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentTarget(null)}
                  className="flex-1 py-3.5 rounded-2xl border border-gray-300 text-gray-700 font-bold text-base"
                >
                  {dict.customerDetail.cancelBtn}
                </button>
                <button
                  type="submit"
                  disabled={savingPayment}
                  className="flex-1 py-3.5 rounded-2xl bg-blue-900 hover:bg-blue-800 text-white font-extrabold text-base shadow-sm disabled:opacity-60"
                >
                  {dict.customerDetail.confirmSaveBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <AddCustomerModal
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        onCreated={() => {
          void loadLocalData();
        }}
      />
    </div>
  );
}
