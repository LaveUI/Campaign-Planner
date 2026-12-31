"use client";

import { ShieldCheck, Sparkles, UserCheck, Lock, LogOut } from "lucide-react";
import type { SessionUser, UserRole } from "@/lib/types";

interface HeaderProps {
  user: SessionUser | null;
  provider: string;
  switching: boolean;
  onSwitchRole: (role: UserRole) => void;
  onSignOut: () => void;
}

export default function Header({
  user,
  provider,
  switching,
  onSwitchRole,
  onSignOut,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold tracking-tight text-slate-900">
                EDMO 360
              </span>
              <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[11px] font-medium text-indigo-700">
                Campaign Planner
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Connected University · Fictional demo (example.edu)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600"
            title="Active text generation provider"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            {provider === "gemini" ? "Gemini LLM" : "Template (Offline)"}
          </span>

          {user && (
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-1">
              <button
                type="button"
                disabled={switching}
                onClick={() => onSwitchRole("marketing")}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  user.role === "marketing"
                    ? "bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <UserCheck className="h-3.5 w-3.5" />
                Marketing
              </button>
              <button
                type="button"
                disabled={switching}
                onClick={() => onSwitchRole("admissions_advisor")}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  user.role === "admissions_advisor"
                    ? "bg-amber-50 text-amber-800 shadow-sm ring-1 ring-amber-200"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Lock className="h-3.5 w-3.5" />
                Admissions Advisor
              </button>
            </div>
          )}

          {user && (
            <div className="flex items-center gap-2 pl-1">
              <div className="hidden text-right sm:block">
                <p className="text-xs font-medium text-slate-800">{user.name}</p>
                <p className="text-[11px] text-slate-500">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                title="Sign out"
                className="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
