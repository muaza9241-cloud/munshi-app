"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CalendarCheck2,
  CheckCircle2,
  MessageCircle,
  Printer,
} from "lucide-react";
import { useMunshi } from "@/components/MunshiProvider";
import { buildClosingWhatsappSummary } from "@/lib/i18n";
import { formatPkr } from "@/lib/money";
import { getOfflineDb } from "@/lib/offline";
import type { Expense, Item, LedgerEntry, Purchase, Sale } from "@/types/munshi";

export default function DailyClosingPage() {
  const router = useRouter();
  const { dict, shop, userId, loading } = useMunshi();

  const [selectedDate, setSelectedDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [sales, setSales] = useState<Sale[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [items, setItems] = useState<Item[]>([]);

  const loadData = useCallback(async () => {
    if (!shop || typeof window === "undefined") return;
    const db = getOfflineDb();
    const [sList, lList, eList, pList, iList] = await Promise.all([
      db.sales.where("shop_id").equals(shop.id).filter((s) => !s.is_voided).toArray(),
      db.ledgerEntries
        .where("shop_id")
        .equals(shop.id)
        .filter((e) => !e.is_voided)
        .toArray(),
      db.expenses.where("shop_id").equals(shop.id).toArray(),
      db.purchases.where("shop_id").equals(shop.id).toArray(),
      db.items.where("shop_id").equals(shop.id).filter((i) => i.is_active).toArray(),
    ]);
    setSales(sList);
    setLedger(lList);
    setExpenses(eList);
    setPurchases(pList);
    setItems(iList);
  }, [shop]);

  useEffect(() => {
    if (loading) return;
    if (!shop) {
      router.replace(userId ? "/onboarding" : "/login");
      return;
    }
    void loadData();
  }, [loading, shop, userId, router, loadData]);

  const closing = useMemo(() => {
    const cashSalesPaisa = sales
      .filter((s) => s.created_at.slice(0, 10) === selectedDate)
      .reduce((sum, s) => sum + s.paid_paisa, 0);

    const udhaarGivenPaisa = ledger
      .filter(
        (e) =>
          e.entry_type === "udhaar" && e.created_at.slice(0, 10) === selectedDate
      )
      .reduce((sum, e) => sum + e.amount_paisa, 0);

    const paymentsReceivedPaisa = ledger
      .filter(
        (e) =>
          e.entry_type === "payment" && e.created_at.slice(0, 10) === selectedDate
      )
      .reduce((sum, e) => sum + e.amount_paisa, 0);

    const expensesPaisa = expenses
      .filter((e) => e.expense_date === selectedDate)
      .reduce((sum, e) => sum + e.amount_paisa, 0);

    const cashPurchasesPaisa = purchases
      .filter((p) => p.created_at.slice(0, 10) === selectedDate)
      .reduce((sum, p) => sum + p.paid_paisa, 0);

    const netCashDrawerPaisa =
      cashSalesPaisa + paymentsReceivedPaisa - expensesPaisa - cashPurchasesPaisa;

    const lowStockItems = items.filter((i) => i.stock_qty <= i.reorder_level);

    return {
      cashSalesPaisa,
      udhaarGivenPaisa,
      paymentsReceivedPaisa,
      expensesPaisa,
      cashPurchasesPaisa,
      netCashDrawerPaisa,
      lowStockItems,
    };
  }, [sales, ledger, expenses, purchases, items, selectedDate]);

  if (loading || !shop) return null;

  const waText = buildClosingWhatsappSummary({
    shopName: shop.name,
    dateIso: selectedDate,
    cashSalesPaisa: closing.cashSalesPaisa,
    udhaarGivenPaisa: closing.udhaarGivenPaisa,
    paymentsReceivedPaisa: closing.paymentsReceivedPaisa,
    expensesPaisa: closing.expensesPaisa,
    netCashDrawerPaisa: closing.netCashDrawerPaisa,
    lowStockNames: closing.lowStockItems.map((i) => `${i.name} (${i.stock_qty})`),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-extrabold text-gray-900 flex items-center gap-2">
          <CalendarCheck2 className="w-6 h-6 text-blue-900" />
          <span>{dict.closing.title}</span>
        </h1>
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm font-bold"
        />
      </div>

      {/* Main Closing Card */}
      <section className="bg-white rounded-3xl border border-gray-200 p-5 shadow-sm space-y-3">
        <div className="text-center border-b border-gray-100 pb-4">
          <div className="text-xs font-bold uppercase text-gray-500">
            {dict.closing.netCashInDrawer}
          </div>
          <div
            className={`text-3xl font-extrabold mt-1 ${
              closing.netCashDrawerPaisa >= 0
                ? "text-blue-900"
                : "text-red-700"
            }`}
          >
            {formatPkr(closing.netCashDrawerPaisa)}
          </div>
          <div className="text-xs text-gray-400 mt-1">{selectedDate}</div>
        </div>

        <div className="divide-y divide-gray-100 text-sm">
          <div className="py-2.5 flex justify-between">
            <span className="font-semibold text-gray-700">
              {dict.closing.cashSalesIn}
            </span>
            <span className="font-extrabold text-blue-900">
              +{formatPkr(closing.cashSalesPaisa)}
            </span>
          </div>
          <div className="py-2.5 flex justify-between">
            <span className="font-semibold text-gray-700">
              {dict.closing.paymentsReceived}
            </span>
            <span className="font-extrabold text-blue-900">
              +{formatPkr(closing.paymentsReceivedPaisa)}
            </span>
          </div>
          <div className="py-2.5 flex justify-between">
            <span className="font-semibold text-gray-700">
              {dict.closing.udhaarGiven}
            </span>
            <span className="font-extrabold text-amber-700">
              {formatPkr(closing.udhaarGivenPaisa)}
            </span>
          </div>
          <div className="py-2.5 flex justify-between">
            <span className="font-semibold text-gray-700">
              {dict.closing.cashExpensesOut}
            </span>
            <span className="font-extrabold text-red-700">
              -{formatPkr(closing.expensesPaisa)}
            </span>
          </div>
          <div className="py-2.5 flex justify-between">
            <span className="font-semibold text-gray-700">
              {dict.closing.cashPurchasesOut}
            </span>
            <span className="font-extrabold text-red-700">
              -{formatPkr(closing.cashPurchasesPaisa)}
            </span>
          </div>
        </div>
      </section>

      {/* Low Stock Alerts */}
      <section className="bg-white rounded-3xl border border-gray-200 p-5 shadow-sm space-y-3">
        <div className="flex items-center gap-2 font-extrabold text-sm text-gray-900">
          {closing.lowStockItems.length > 0 ? (
            <AlertTriangle className="w-5 h-5 text-amber-600" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-blue-900" />
          )}
          <span>
            {dict.closing.lowStockAlerts} ({closing.lowStockItems.length})
          </span>
        </div>

        {closing.lowStockItems.length === 0 ? (
          <p className="text-xs text-gray-500">{dict.closing.allStockHealthy}</p>
        ) : (
          <div className="divide-y divide-gray-100 text-sm">
            {closing.lowStockItems.map((item) => (
              <div key={item.id} className="py-2 flex justify-between">
                <span className="font-semibold text-gray-800">{item.name}</span>
                <span className="font-extrabold text-red-700">
                  {item.stock_qty} {item.unit}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Share / Print Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 print:hidden">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(waText)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="py-4 px-4 rounded-2xl bg-[#25D366] text-gray-950 font-extrabold flex items-center justify-center gap-2 shadow-sm"
        >
          <MessageCircle className="w-5 h-5" />
          <span>{dict.closing.shareWhatsappBtn}</span>
        </a>
        <button
          type="button"
          onClick={() => window.print()}
          className="py-4 px-4 rounded-2xl bg-gray-900 text-white font-bold flex items-center justify-center gap-2"
        >
          <Printer className="w-5 h-5" />
          <span>{dict.closing.printClosingBtn}</span>
        </button>
      </div>
    </div>
  );
}
