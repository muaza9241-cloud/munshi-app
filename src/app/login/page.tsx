"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Mail, Sparkles, Store } from "lucide-react";
import { useMunshi } from "@/components/MunshiProvider";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const {
    dict,
    shop,
    userId,
    loading,
    supabaseAvailable,
    enterDemoMode,
    refreshState,
  } = useMunshi();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (loading) return;
    if (shop) {
      router.replace("/app");
    } else if (userId) {
      router.replace("/onboarding");
    }
  }, [loading, shop, userId, router]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError(dict.auth.supabaseMissing);
      return;
    }

    setSubmitting(true);
    setError(null);
    setMessage(null);

    try {
      if (mode === "signup") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (signUpError) throw signUpError;

        if (data.session) {
          await refreshState();
          router.replace("/onboarding");
        } else {
          setMessage(dict.auth.checkEmail);
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) throw signInError;
        await refreshState();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoStart = async () => {
    setSubmitting(true);
    try {
      await enterDemoMode();
      router.replace("/app");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-4 space-y-5">
      <div className="bg-white rounded-3xl shadow-sm border border-gray-200 p-6 space-y-5">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-blue-100 text-blue-900 flex items-center justify-center">
            <Store className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-gray-900">
            {dict.auth.title}
          </h1>
          <p className="text-sm text-gray-600">{dict.auth.subtitle}</p>
        </div>

        {!supabaseAvailable && (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium leading-relaxed">
            {dict.auth.supabaseMissing}
          </div>
        )}

        {error && (
          <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-sm font-medium">
            {error}
          </div>
        )}

        {message && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-medium">
            {message}
          </div>
        )}

        <form onSubmit={handleAuthSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              {dict.auth.emailLabel}
            </label>
            <div className="relative">
              <Mail className="w-5 h-5 text-gray-400 absolute left-3.5 top-3.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="shop@example.com"
                dir="ltr"
                className="w-full rounded-xl border border-gray-300 pl-11 pr-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              {dict.auth.passwordLabel}
            </label>
            <div className="relative">
              <Lock className="w-5 h-5 text-gray-400 absolute left-3.5 top-3.5" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                dir="ltr"
                className="w-full rounded-xl border border-gray-300 pl-11 pr-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !supabaseAvailable}
            className="w-full py-4 rounded-2xl bg-blue-900 hover:bg-blue-800 text-white font-bold text-base shadow-sm disabled:opacity-50"
          >
            {mode === "signin" ? dict.auth.signInBtn : dict.auth.signUpBtn}
          </button>
        </form>

        <button
          type="button"
          onClick={() => {
            setMode(mode === "signin" ? "signup" : "signin");
            setError(null);
            setMessage(null);
          }}
          className="w-full text-center text-sm font-semibold text-blue-900 hover:underline py-1"
        >
          {mode === "signin" ? dict.auth.switchToSignUp : dict.auth.switchToSignIn}
        </button>
      </div>

      {/* Instant Offline Demo Mode */}
      <div className="bg-slate-900 text-white rounded-3xl p-5 shadow-sm space-y-3">
        <button
          type="button"
          onClick={handleDemoStart}
          disabled={submitting}
          className="w-full py-4 px-4 rounded-2xl bg-amber-400 hover:bg-amber-300 text-gray-950 font-extrabold text-base flex items-center justify-center gap-2 shadow"
        >
          <Sparkles className="w-5 h-5 shrink-0" />
          <span>{dict.auth.demoBtn}</span>
        </button>
        <p className="text-xs text-slate-200 text-center leading-relaxed">
          {dict.auth.demoHint}
        </p>
      </div>
    </div>
  );
}
