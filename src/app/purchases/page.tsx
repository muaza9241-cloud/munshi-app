"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Banknote,
  Plus,
  ShieldAlert,
  ShoppingBag,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { useMunshi } from "@/components/MunshiProvider";
import { formatPkr, parsePkrToPaisa } from "@/lib/money";
import {
  getOfflineDb,
  queuePurchaseRecord,
  queueSupplierCreate,
  queueSupplierPayment,
} from "@/lib/offline";
import { canRecordPurchases } from "@/lib/permissions";
import type {
  Item,
  Purchase,
  Supplier,
  SupplierLedgerEntry,
} from "@/types/munshi";

interface DraftPurchaseRow {
  itemId: string;
  qty: string;
  unitBuyRs: string;
}

export default function PurchasesPage() {
  const router = useRouter();
  const { dict, shop, userId, actorName, activeRole, loading, triggerSync } =
    useMunshi();

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [supplierLedger, setSupplierLedger] = useState<SupplierLedgerEntry[]>([]);

  // Composer state
  const [showPurchaseForm, setShowPurchaseForm] = useState(false);
  const [selectedSupplierId, setSelectedSupplierId] = useState("");
  const [paymentMode, setPaymentMode] = useState<"cash" | "udhaar">("cash");
  const [invoiceNo, setInvoiceNo] = useState("");
  const [rows, setRows] = useState<DraftPurchaseRow[]>([]);
  const [savingPurchase, setSavingPurchase] = useState(false);

  // Add supplier modal
  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [supName, setSupName] = useState("");
  const [supCompany, setSupCompany] = useState("");
  const [supPhone, setSupPhone] = useState("");

  // Pay supplier modal
  const [paySupplier, setPaySupplier] = useState<Supplier | null>(null);
  const [payAmountRs, setPayAmountRs] = useState("");
  const [payNote, setPayNote] = useState("");

  const allowed = canRecordPurchases(activeRole);

  const loadData = useCallback(async () => {
    if (!shop || typeof window === "undefined") return;
    const db = getOfflineDb();
    const [supList, itemList, purList, ledgerList] = await Promise.all([
      db.suppliers.where("shop_id").equals(shop.id).toArray(),
      db.items.where("shop_id").equals(shop.id).filter((i) => i.is_active).toArray(),
      db.purchases.where("shop_id").equals(shop.id).toArray(),
      db.supplierLedger.where("shop_id").equals(shop.id).toArray(),
    ]);
    supList.sort((a, b) => a.name.localeCompare(b.name));
    itemList.sort((a, b) => a.name.localeCompare(b.name));
    purList.sort((a, b) => b.created_at.localeCompare(a.created_at));
    setSuppliers(supList);
    setItems(itemList);
    setPurchases(purList.slice(0, 15));
    setSupplierLedger(ledgerList);
  }, [shop]);

  useEffect(() => {
    if (loading) return;
    if (!shop) {
      router.replace(userId ? "/onboarding" : "/login");
      return;
    }
    void loadData();
  }, [loading, shop, userId, router, loadData]);

  const supplierBalances = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of suppliers) map.set(s.id, 0);
    for (const e of supplierLedger) {
      const prev = map.get(e.supplier_id) ?? 0;
      const delta = e.entry_type === "udhaar_purchase" ? e.amount_paisa : -e.amount_paisa;
      map.set(e.supplier_id, prev + delta);
    }
    return map;
  }, [suppliers, supplierLedger]);

  const supplierNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of suppliers) map.set(s.id, s.name);
    return map;
  }, [suppliers]);

  const openPurchaseComposer = () => {
    const firstItem = items[0];
    setSelectedSupplierId(suppliers[0]?.id ?? "");
    setPaymentMode("cash");
    setInvoiceNo("");
    setRows(
      firstItem
        ? [
            {
              itemId: firstItem.id,
              qty: "10",
              unitBuyRs: String(firstItem.buy_price_paisa / 100),
            },
          ]
        : []
    );
    setShowPurchaseForm(true);
  };

  const addDraftRow = () => {
    const firstItem = items[0];
    if (!firstItem) return;
    setRows((prev) => [
      ...prev,
      {
        itemId: firstItem.id,
        qty: "1",
        unitBuyRs: String(firstItem.buy_price_paisa / 100),
      },
    ]);
  };

  const updateRowItem = (index: number, itemId: string) => {
    const item = items.find((i) => i.id === itemId);
    setRows((prev) =>
      prev.map((r, idx) =>
        idx === index
          ? {
              ...r,
              itemId,
              unitBuyRs: item ? String(item.buy_price_paisa / 100) : r.unitBuyRs,
            }
          : r
      )
    );
  };

  const draftTotalPaisa = useMemo(() => {
    return rows.reduce((sum, r) => {
      const qty = Number(r.qty) || 0;
      const pricePaisa = parsePkrToPaisa(r.unitBuyRs || "0", { allowZero: true }) ?? 0;
      return sum + Math.round(qty * pricePaisa);
    }, 0);
  }, [rows]);

  const handleSavePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shop || !allowed) return;
    const supplier = suppliers.find((s) => s.id === selectedSupplierId);
    if (!supplier || rows.length === 0) return;

    const validLines = rows
      .map((r) => {
        const item = items.find((i) => i.id === r.itemId);
        const qty = Number(r.qty) || 0;
        const unitBuyPricePaisa =
          parsePkrToPaisa(r.unitBuyRs || "0", { allowZero: true }) ?? 0;
        if (!item || qty <= 0) return null;
        return { item, qty, unitBuyPricePaisa };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (validLines.length === 0) return;

    setSavingPurchase(true);
    try {
      await queuePurchaseRecord({
        shopId: shop.id,
        userId,
        actorName,
        supplier,
        paymentMode,
        lines: validLines,
        invoiceNo,
      });
      setShowPurchaseForm(false);
      await loadData();
      void triggerSync();
    } finally {
      setSavingPurchase(false);
    }
  };

  const handleSaveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shop || !supName.trim()) return;
    const created = await queueSupplierCreate({
      shopId: shop.id,
      userId,
      name: supName,
      company: supCompany,
      phone: supPhone,
    });
    setSupName("");
    setSupCompany("");
    setSupPhone("");
    setSupplierModalOpen(false);
    setSelectedSupplierId(created.id);
    await loadData();
    void triggerSync();
  };

  const handlePaySupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shop || !paySupplier) return;
    const paisa = parsePkrToPaisa(payAmountRs);
    if (!paisa) return;

    await queueSupplierPayment({
      shopId: shop.id,
      supplierId: paySupplier.id,
      userId,
      actorName,
      amountPaisa: paisa,
      note: payNote,
    });
    setPaySupplier(null);
    setPayAmountRs("");
    setPayNote("");
    await loadData();
    void triggerSync();
  };

  if (loading || !shop) return null;

  if (!allowed) {
    return (
      <div className="bg-amber-50 border border-amber-200 rounded-3xl p-6 text-center space-y-2">
        <ShieldAlert className="w-10 h-10 text-amber-600 mx-auto" />
        <h1 className="text-lg font-extrabold text-amber-950">
          {dict.purchases.title}
        </h1>
        <p className="text-sm text-amber-900">{dict.roles.helperRestricted}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-extrabold text-gray-900 flex items-center gap-2">
          <ShoppingBag className="w-6 h-6 text-blue-900" />
          <span>{dict.purchases.title}</span>
        </h1>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setSupplierModalOpen(true)}
            className="px-3 py-2.5 rounded-xl bg-white border border-gray-300 text-gray-800 font-bold text-xs flex items-center gap-1"
          >
            <UserPlus className="w-4 h-4" />
            <span>{dict.purchases.addSupplierBtn}</span>
          </button>
          <button
            type="button"
            onClick={openPurchaseComposer}
            className="px-3.5 py-2.5 rounded-xl bg-blue-900 text-white font-bold text-xs flex items-center gap-1"
          >
            <Plus className="w-4 h-4" />
            <span>{dict.purchases.newPurchaseBtn}</span>
          </button>
        </div>
      </div>

      {/* Purchase Composer */}
      {showPurchaseForm && (
        <section className="bg-white rounded-3xl border-2 border-blue-900 p-4 shadow-md space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold text-base text-gray-900">
              {dict.purchases.newPurchaseBtn}
            </h2>
            <button
              type="button"
              onClick={() => setShowPurchaseForm(false)}
              className="p-1.5 rounded-lg bg-gray-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSavePurchase} className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">
                {dict.purchases.selectSupplier}
              </label>
              <select
                required
                value={selectedSupplierId}
                onChange={(e) => setSelectedSupplierId(e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-3 py-3 text-base bg-white"
              >
                <option value="">{dict.purchases.chooseSupplierPrompt}</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  {dict.purchases.invoiceLabel}
                </label>
                <input
                  type="text"
                  value={invoiceNo}
                  onChange={(e) => setInvoiceNo(e.target.value)}
                  className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Mode
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPaymentMode("cash")}
                    className={`py-2.5 rounded-xl text-xs font-extrabold border ${
                      paymentMode === "cash"
                        ? "bg-blue-900 text-white border-blue-900"
                        : "bg-white text-gray-700 border-gray-300"
                    }`}
                  >
                    {dict.purchases.paymentCash}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMode("udhaar")}
                    className={`py-2.5 rounded-xl text-xs font-extrabold border ${
                      paymentMode === "udhaar"
                        ? "bg-amber-600 text-white border-amber-600"
                        : "bg-white text-gray-700 border-gray-300"
                    }`}
                  >
                    {dict.purchases.paymentUdhaar}
                  </button>
                </div>
              </div>
            </div>

            {/* Line Items */}
            <div className="space-y-2">
              {rows.map((row, idx) => (
                <div
                  key={idx}
                  className="bg-gray-50 rounded-2xl p-3 space-y-2 border border-gray-200"
                >
                  <div className="flex items-center gap-2">
                    <select
                      value={row.itemId}
                      onChange={(e) => updateRowItem(idx, e.target.value)}
                      className="flex-1 rounded-xl border border-gray-300 px-3 py-2 text-sm bg-white font-semibold"
                    >
                      {items.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name} ({item.unit})
                        </option>
                      ))}
                    </select>
                    {rows.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setRows((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-2 text-red-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-gray-600">
                        {dict.purchases.qtyLabel}
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        value={row.qty}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, qty: e.target.value } : r
                            )
                          )
                        }
                        className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm bg-white font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-gray-600">
                        {dict.purchases.unitBuyPriceLabel}
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        value={row.unitBuyRs}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, unitBuyRs: e.target.value } : r
                            )
                          )
                        }
                        className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm bg-white font-bold"
                      />
                    </div>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={addDraftRow}
                className="w-full py-2.5 rounded-xl border border-dashed border-gray-400 text-xs font-bold text-gray-700"
              >
                {dict.purchases.addLineItem}
              </button>
            </div>

            <button
              type="submit"
              disabled={savingPurchase || rows.length === 0}
              className="w-full py-4 rounded-2xl bg-blue-900 text-white font-extrabold text-base"
            >
              {dict.purchases.savePurchaseBtn} • {formatPkr(draftTotalPaisa)}
            </button>
          </form>
        </section>
      )}

      {/* Supplier Balances */}
      <section className="space-y-2">
        <h2 className="text-xs font-bold uppercase tracking-wide text-gray-500 px-1">
          {dict.purchases.supplierBalancesTitle}
        </h2>
        <div className="space-y-2">
          {suppliers.map((sup) => {
            const bal = supplierBalances.get(sup.id) ?? 0;
            return (
              <div
                key={sup.id}
                className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-bold text-base text-gray-900 truncate">
                    {sup.name}
                  </div>
                  <div className="text-xs text-gray-500">
                    {sup.company ?? ""} {sup.phone ? `• ${sup.phone}` : ""}
                  </div>
                </div>
                <div className="text-end shrink-0 space-y-1">
                  <div
                    className={`text-base font-extrabold ${
                      bal > 0 ? "text-amber-700" : "text-blue-900"
                    }`}
                  >
                    {formatPkr(bal)}
                  </div>
                  <div className="text-[11px] font-semibold text-gray-500">
                    {bal > 0 ? dict.purchases.payableLabel : dict.purchases.settledLabel}
                  </div>
                  {bal > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setPaySupplier(sup);
                        setPayAmountRs(String(Math.round(bal / 100)));
                        setPayNote("");
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 text-xs font-bold"
                    >
                      <Banknote className="w-3.5 h-3.5" />
                      <span>{dict.purchases.paySupplierBtn}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent Purchases */}
      {purchases.length > 0 && (
        <section className="space-y-2 pt-2">
          <h2 className="text-xs font-bold uppercase tracking-wide text-gray-500 px-1">
            {dict.purchases.recentPurchasesTitle}
          </h2>
          <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100">
            {purchases.map((p) => (
              <div
                key={p.id}
                className="px-4 py-3 flex items-center justify-between gap-2 text-sm"
              >
                <div>
                  <div className="font-bold text-gray-900">
                    {p.supplier_id
                      ? supplierNameMap.get(p.supplier_id) ?? "Supplier"
                      : "Supplier"}
                  </div>
                  <div className="text-xs text-gray-500">
                    {p.invoice_no ? `#${p.invoice_no} • ` : ""}
                    {new Date(p.created_at).toLocaleDateString("en-PK")}
                    {p.created_by_name ? ` • ${p.created_by_name}` : ""}
                  </div>
                </div>
                <div className="text-end">
                  <div className="font-extrabold text-gray-900">
                    {formatPkr(p.total_paisa)}
                  </div>
                  <div
                    className={`text-[11px] font-bold uppercase ${
                      p.payment_mode === "udhaar" ? "text-amber-700" : "text-blue-900"
                    }`}
                  >
                    {p.payment_mode}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Add Supplier Modal */}
      {supplierModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold">{dict.purchases.addSupplierBtn}</h3>
              <button
                type="button"
                onClick={() => setSupplierModalOpen(false)}
                className="p-2 rounded-xl bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSupplier} className="space-y-3">
              <input
                type="text"
                required
                value={supName}
                onChange={(e) => setSupName(e.target.value)}
                placeholder={dict.purchases.supplierNameLabel}
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base"
              />
              <input
                type="text"
                value={supCompany}
                onChange={(e) => setSupCompany(e.target.value)}
                placeholder={dict.purchases.supplierCompanyLabel}
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base"
              />
              <input
                type="tel"
                value={supPhone}
                onChange={(e) => setSupPhone(e.target.value)}
                placeholder={dict.purchases.supplierPhoneLabel}
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base"
              />
              <button
                type="submit"
                className="w-full py-4 rounded-2xl bg-blue-900 text-white font-extrabold"
              >
                {dict.purchases.saveSupplierBtn}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Pay Supplier Modal */}
      {paySupplier && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold">
                {dict.purchases.paySupplierBtn}: {paySupplier.name}
              </h3>
              <button
                type="button"
                onClick={() => setPaySupplier(null)}
                className="p-2 rounded-xl bg-gray-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePaySupplier} className="space-y-3">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">
                  {dict.purchases.paymentAmountLabel}
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={payAmountRs}
                  onChange={(e) => setPayAmountRs(e.target.value)}
                  className="w-full rounded-xl border border-gray-300 px-4 py-3 text-xl font-extrabold"
                />
              </div>
              <input
                type="text"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                placeholder="Note (Cash / Bank)"
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base"
              />
              <button
                type="submit"
                className="w-full py-4 rounded-2xl bg-blue-900 text-white font-extrabold"
              >
                {dict.purchases.paySupplierBtn}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
