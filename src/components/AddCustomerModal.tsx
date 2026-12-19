"use client";

import React, { useState } from "react";
import { X } from "lucide-react";
import { useMunshi } from "@/components/MunshiProvider";
import { parsePkrToPaisa } from "@/lib/money";
import { queueCustomerCreate } from "@/lib/offline";
import type { Customer } from "@/types/munshi";

interface AddCustomerModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (customer: Customer) => void;
}

export function AddCustomerModal({
  open,
  onClose,
  onCreated,
}: AddCustomerModalProps) {
  const { dict, shop, userId, triggerSync } = useMunshi();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [creditLimitRs, setCreditLimitRs] = useState(
    shop ? String(Math.round(shop.default_credit_limit_paisa / 100)) : "5000"
  );
  const [dueDays, setDueDays] = useState("15");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open || !shop) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError(dict.customerModal.nameLabel);
      return;
    }

    // Credit limit is optional: blank or 0 means no limit enforced
    const limitPaisa = creditLimitRs.trim()
      ? parsePkrToPaisa(creditLimitRs, { allowZero: true }) ?? 0
      : 0;
    const parsedDueDays = Math.min(365, Math.max(1, Number.parseInt(dueDays || "15", 10) || 15));

    setSaving(true);
    setError(null);
    try {
      const created = await queueCustomerCreate({
        shopId: shop.id,
        userId,
        name,
        phone,
        whatsappPhone: phone,
        address,
        creditLimitPaisa: limitPaisa,
        dueDays: parsedDueDays,
        notes,
      });

      setName("");
      setPhone("");
      setAddress("");
      setNotes("");
      onCreated(created);
      onClose();
      // Sync in background if online
      void triggerSync();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error saving customer");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-100 px-5 py-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-gray-900">
            {dict.customerModal.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700"
            aria-label={dict.customerModal.cancelBtn}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-medium">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              {dict.customerModal.nameLabel}
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={dict.customerModal.namePlaceholder}
              className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-900"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              {dict.customerModal.phoneLabel}
            </label>
            <input
              type="tel"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={dict.customerModal.phonePlaceholder}
              className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                {dict.customerModal.creditLimitLabel}
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={creditLimitRs}
                onChange={(e) => setCreditLimitRs(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
              <p className="text-[11px] text-gray-500 mt-1">
                {dict.customerModal.creditLimitOptionalHint}
              </p>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                {dict.customerModal.dueDaysLabel}
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={365}
                value={dueDays}
                onChange={(e) => setDueDays(e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              {dict.customerModal.addressLabel}
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-900"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              {dict.customerModal.notesLabel}
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-gray-300 px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-900"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3.5 rounded-xl border border-gray-300 text-gray-700 font-semibold text-base"
            >
              {dict.customerModal.cancelBtn}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-3.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-bold text-base shadow-sm disabled:opacity-60"
            >
              {dict.customerModal.saveBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
