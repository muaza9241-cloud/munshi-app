"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  Info,
  Plus,
  Printer,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { useMunshi } from "@/components/MunshiProvider";
import { formatPkr, parsePkrToPaisa } from "@/lib/money";
import { getOfflineDb, queueExpenseCreate } from "@/lib/offline";
import { canViewProfit } from "@/lib/permissions";
import type { Expense, ExpenseCategory, Item, Sale, SaleLine } from "@/types/munshi";

type Period = "daily" | "weekly" | "monthly";

function periodStartDateIso(period: Period): string {
  const d = new Date();
  if (period === "weekly") d.setDate(d.getDate() - 6);
  if (period === "monthly") d.setDate(d.getDate() - 29);
  return d.toISOString().slice(0, 10);
}

export default function ReportsPage() {
  const router = useRouter();
  const { dict, shop, userId, actorName, activeRole, loading, triggerSync } =
    useMunshi();

  const [period, setPeriod] = useState<Period>("weekly");
  const [sales, setSales] = useState<Sale[]>([]);
  const [saleLines, setSaleLines] = useState<SaleLine[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [items, setItems] = useState<Item[]>([]);

  // Expense form state
  const [expCategory, setExpCategory] = useState<ExpenseCategory>("other");
  const [expAmountRs, setExpAmountRs] = useState("");
  const [expNote, setExpNote] = useState("");
  const [expDate, setExpDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [savingExp, setSavingExp] = useState(false);

  const showProfit = canViewProfit(activeRole);

  const loadData = useCallback(async () => {
    if (!shop || typeof window === "undefined") return;
    const db = getOfflineDb();
    const [salesList, linesList, expList, itemList] = await Promise.all([
      db.sales.where("shop_id").equals(shop.id).filter((s) => !s.is_voided).toArray(),
      db.saleLines.where("shop_id").equals(shop.id).toArray(),
      db.expenses.where("shop_id").equals(shop.id).toArray(),
      db.items.where("shop_id").equals(shop.id).filter((i) => i.is_active).toArray(),
    ]);
    expList.sort((a, b) => b.expense_date.localeCompare(a.expense_date));
    setSales(salesList);
    setSaleLines(linesList);
    setExpenses(expList);
    setItems(itemList);
  }, [shop]);

  useEffect(() => {
    if (loading) return;
    if (!shop) {
      router.replace(userId ? "/onboarding" : "/login");
      return;
    }
    void loadData();
  }, [loading, shop, userId, router, loadData]);

  const startDate = useMemo(() => periodStartDateIso(period), [period]);

  const filteredSales = useMemo(
    () => sales.filter((s) => s.created_at.slice(0, 10) >= startDate),
    [sales, startDate]
  );

  const filteredExpenses = useMemo(
    () => expenses.filter((e) => e.expense_date >= startDate),
    [expenses, startDate]
  );

  const pnl = useMemo(() => {
    const saleIdSet = new Set(filteredSales.map((s) => s.id));
    const linesInPeriod = saleLines.filter((l) => saleIdSet.has(l.sale_id));

    const totalSalesPaisa = filteredSales.reduce((acc, s) => acc + s.total_paisa, 0);
    const cogsPaisa = linesInPeriod.reduce(
      (acc, l) => acc + Math.round(l.unit_cost_paisa * l.qty),
      0
    );
    const grossProfitPaisa = totalSalesPaisa - cogsPaisa;
    const totalExpensesPaisa = filteredExpenses.reduce(
      (acc, e) => acc + e.amount_paisa,
      0
    );
    const netProfitPaisa = grossProfitPaisa - totalExpensesPaisa;

    const topMap = new Map<string, { name: string; qty: number; revenuePaisa: number }>();
    for (const l of linesInPeriod) {
      const existing = topMap.get(l.item_name);
      if (existing) {
        existing.qty += l.qty;
        existing.revenuePaisa += l.line_total_paisa;
      } else {
        topMap.set(l.item_name, {
          name: l.item_name,
          qty: l.qty,
          revenuePaisa: l.line_total_paisa,
        });
      }
    }

    const topSelling = Array.from(topMap.values())
      .sort((a, b) => b.revenuePaisa - a.revenuePaisa)
      .slice(0, 5);

    const lowMarginItems = items
      .filter((i) => i.sell_price_paisa > 0 && i.buy_price_paisa > 0)
      .map((i) => {
        const marginPct =
          ((i.sell_price_paisa - i.buy_price_paisa) / i.sell_price_paisa) * 100;
        return { item: i, marginPct };
      })
      .sort((a, b) => a.marginPct - b.marginPct)
      .slice(0, 5);

    return {
      totalSalesPaisa,
      cogsPaisa,
      grossProfitPaisa,
      totalExpensesPaisa,
      netProfitPaisa,
      topSelling,
      lowMarginItems,
    };
  }, [filteredSales, filteredExpenses, saleLines, items]);

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shop) return;
    const paisa = parsePkrToPaisa(expAmountRs);
    if (!paisa) return;

    setSavingExp(true);
    try {
      await queueExpenseCreate({
        shopId: shop.id,
        userId,
        actorName,
        category: expCategory,
        amountPaisa: paisa,
        note: expNote,
        expenseDate: expDate,
      });
      setExpAmountRs("");
      setExpNote("");
      await loadData();
      void triggerSync();
    } finally {
      setSavingExp(false);
    }
  };

  if (loading || !shop) return null;

  const maxChartVal = Math.max(
    1,
    pnl.totalSalesPaisa,
    pnl.cogsPaisa,
    pnl.totalExpensesPaisa,
    Math.abs(pnl.netProfitPaisa)
  );

  const chartBars = [
    { label: dict.reports.totalSales, val: pnl.totalSalesPaisa, color: "#1E3A8A" },
    { label: dict.reports.cogs, val: pnl.cogsPaisa, color: "#D97706" },
    { label: dict.reports.expenses, val: pnl.totalExpensesPaisa, color: "#DC2626" },
    {
      label: dict.reports.netProfit,
      val: Math.max(0, pnl.netProfitPaisa),
      color: pnl.netProfitPaisa >= 0 ? "#059669" : "#991B1B",
    },
  ];

  const categoryLabels: Record<ExpenseCategory, string> = {
    rent: dict.reports.catRent,
    electricity: dict.reports.catElectricity,
    salary: dict.reports.catSalary,
    other: dict.reports.catOther,
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-extrabold text-gray-900 flex items-center gap-2">
          <BarChart3 className="w-6 h-6 text-blue-900" />
          <span>{dict.reports.title}</span>
        </h1>
        {showProfit && (
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2.5 rounded-xl bg-gray-900 text-white font-bold text-xs flex items-center gap-1.5 print:hidden"
          >
            <Printer className="w-4 h-4" />
            <span>{dict.reports.printReportBtn}</span>
          </button>
        )}
      </div>

      {/* Period Selector */}
      <div className="grid grid-cols-3 gap-2 print:hidden">
        {(
          [
            ["daily", dict.reports.daily],
            ["weekly", dict.reports.weekly],
            ["monthly", dict.reports.monthly],
          ] as [Period, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setPeriod(key)}
            className={`py-2.5 rounded-xl text-sm font-bold border ${
              period === key
                ? "bg-blue-900 text-white border-blue-900"
                : "bg-white text-gray-700 border-gray-200"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {!showProfit ? (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center gap-3 text-amber-900 text-sm font-semibold">
          <ShieldAlert className="w-5 h-5 shrink-0 text-amber-600" />
          <span>{dict.roles.helperRestricted}</span>
        </div>
      ) : (
        <>
          {/* P&L Summary Grid */}
          <section className="grid grid-cols-2 gap-3">
            <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
              <div className="text-xs font-bold text-gray-500">
                {dict.reports.totalSales}
              </div>
              <div className="text-xl font-extrabold text-blue-900 mt-1">
                {formatPkr(pnl.totalSalesPaisa)}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
              <div className="text-xs font-bold text-gray-500">
                {dict.reports.cogs}
              </div>
              <div className="text-xl font-extrabold text-amber-700 mt-1">
                {formatPkr(pnl.cogsPaisa)}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
              <div className="text-xs font-bold text-gray-500">
                {dict.reports.expenses}
              </div>
              <div className="text-xl font-extrabold text-red-700 mt-1">
                {formatPkr(pnl.totalExpensesPaisa)}
              </div>
            </div>
            <div className="bg-white rounded-2xl border-2 border-blue-900 p-4 shadow-sm">
              <div className="text-xs font-bold text-gray-500">
                {dict.reports.netProfit}
              </div>
              <div
                className={`text-xl font-extrabold mt-1 ${
                  pnl.netProfitPaisa >= 0 ? "text-emerald-700" : "text-red-700"
                }`}
              >
                {formatPkr(pnl.netProfitPaisa)}
              </div>
            </div>
          </section>

          {/* Pure SVG Bar Chart */}
          <section className="bg-white rounded-3xl border border-gray-200 p-4 shadow-sm space-y-3">
            <h2 className="text-sm font-extrabold text-gray-900">
              {dict.reports.chartTitle}
            </h2>
            <svg
              viewBox="0 0 360 150"
              className="w-full h-40"
              role="img"
              aria-label={dict.reports.chartTitle}
            >
              {chartBars.map((bar, idx) => {
                const barWidth = 56;
                const x = 22 + idx * 84;
                const height = Math.max(4, Math.round((bar.val / maxChartVal) * 95));
                const y = 115 - height;
                return (
                  <g key={bar.label}>
                    <rect
                      x={x}
                      y={y}
                      width={barWidth}
                      height={height}
                      rx={8}
                      fill={bar.color}
                    />
                    <text
                      x={x + barWidth / 2}
                      y={y - 5}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="bold"
                      fill="#111827"
                    >
                      {formatPkr(bar.val)}
                    </text>
                    <text
                      x={x + barWidth / 2}
                      y={135}
                      textAnchor="middle"
                      fontSize="9"
                      fill="#4B5563"
                    >
                      {bar.label.slice(0, 12)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </section>

          {/* Clear Profit Calculation Note */}
          <section className="bg-blue-50 border border-blue-200 rounded-2xl p-4 flex items-start gap-2.5 text-slate-900 text-xs leading-relaxed">
            <Info className="w-4 h-4 text-blue-900 shrink-0 mt-0.5" />
            <div>
              <div className="font-extrabold">{dict.reports.profitNoteTitle}</div>
              <div>{dict.reports.profitNoteBody}</div>
            </div>
          </section>

          {/* Top Selling & Low Margin Items */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <section className="bg-white rounded-2xl border border-gray-200 p-4 space-y-2">
              <div className="flex items-center gap-1.5 font-extrabold text-sm text-gray-900">
                <TrendingUp className="w-4 h-4 text-blue-900" />
                <span>{dict.reports.topItemsTitle}</span>
              </div>
              {pnl.topSelling.length === 0 ? (
                <p className="text-xs text-gray-500">{dict.reports.noData}</p>
              ) : (
                <div className="divide-y divide-gray-100 text-xs">
                  {pnl.topSelling.map((row) => (
                    <div key={row.name} className="py-2 flex justify-between">
                      <span className="font-semibold text-gray-800">
                        {row.name} ({dict.reports.soldQty} {row.qty})
                      </span>
                      <span className="font-extrabold text-blue-900">
                        {formatPkr(row.revenuePaisa)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-white rounded-2xl border border-gray-200 p-4 space-y-2">
              <div className="flex items-center gap-1.5 font-extrabold text-sm text-gray-900">
                <TrendingDown className="w-4 h-4 text-amber-600" />
                <span>{dict.reports.lowMarginTitle}</span>
              </div>
              {pnl.lowMarginItems.length === 0 ? (
                <p className="text-xs text-gray-500">{dict.reports.noData}</p>
              ) : (
                <div className="divide-y divide-gray-100 text-xs">
                  {pnl.lowMarginItems.map(({ item, marginPct }) => (
                    <div key={item.id} className="py-2 flex justify-between">
                      <span className="font-semibold text-gray-800">{item.name}</span>
                      <span className="font-extrabold text-amber-700">
                        {dict.reports.marginPct} {marginPct.toFixed(1)}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}

      {/* Record Expense Form */}
      <section className="bg-white rounded-3xl border border-gray-200 p-5 shadow-sm space-y-3 print:hidden">
        <h2 className="font-extrabold text-base text-gray-900 flex items-center gap-1.5">
          <Plus className="w-5 h-5 text-blue-900" />
          <span>{dict.reports.addExpenseTitle}</span>
        </h2>

        <form onSubmit={handleAddExpense} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                {dict.reports.categoryLabel}
              </label>
              <select
                value={expCategory}
                onChange={(e) => setExpCategory(e.target.value as ExpenseCategory)}
                className="w-full rounded-xl border border-gray-300 px-3 py-3 text-sm bg-white font-semibold"
              >
                <option value="rent">{dict.reports.catRent}</option>
                <option value="electricity">{dict.reports.catElectricity}</option>
                <option value="salary">{dict.reports.catSalary}</option>
                <option value="other">{dict.reports.catOther}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                {dict.reports.amountLabel}
              </label>
              <input
                type="number"
                min="1"
                required
                value={expAmountRs}
                onChange={(e) => setExpAmountRs(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-gray-300 px-3 py-3 text-base font-extrabold"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              value={expNote}
              onChange={(e) => setExpNote(e.target.value)}
              placeholder={dict.reports.noteLabel}
              className="rounded-xl border border-gray-300 px-3 py-2.5 text-sm"
            />
            <input
              type="date"
              value={expDate}
              onChange={(e) => setExpDate(e.target.value)}
              className="rounded-xl border border-gray-300 px-3 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={savingExp}
            className="w-full py-3.5 rounded-2xl bg-blue-900 text-white font-extrabold text-sm"
          >
            {dict.reports.saveExpenseBtn}
          </button>
        </form>
      </section>

      {/* Recent Expenses */}
      <section className="space-y-2">
        <h2 className="text-xs font-bold uppercase tracking-wide text-gray-500 px-1">
          {dict.reports.recentExpensesTitle} ({filteredExpenses.length})
        </h2>
        <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100">
          {filteredExpenses.length === 0 ? (
            <div className="p-4 text-xs text-gray-500 text-center">
              {dict.reports.noData}
            </div>
          ) : (
            filteredExpenses.map((exp) => (
              <div
                key={exp.id}
                className="px-4 py-3 flex items-center justify-between gap-2 text-sm"
              >
                <div>
                  <div className="font-bold text-gray-900">
                    {categoryLabels[exp.category]}
                    {exp.note ? ` — ${exp.note}` : ""}
                  </div>
                  <div className="text-xs text-gray-500">
                    {exp.expense_date}
                    {exp.created_by_name ? ` • ${exp.created_by_name}` : ""}
                  </div>
                </div>
                <div className="font-extrabold text-red-700">
                  {formatPkr(exp.amount_paisa)}
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
