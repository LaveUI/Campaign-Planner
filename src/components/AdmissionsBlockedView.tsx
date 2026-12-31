"use client";

import { ShieldAlert, ArrowRightLeft } from "lucide-react";
import type { SessionUser } from "@/lib/types";

interface AdmissionsBlockedViewProps {
  user: SessionUser;
  apiStatusMessage: string | null;
  onSwitchToMarketing: () => void;
}

export default function AdmissionsBlockedView({
  user,
  apiStatusMessage,
  onSwitchToMarketing,
}: AdmissionsBlockedViewProps) {
  return (
    <div className="mx-auto max-w-xl px-4 py-20">
      <div className="rounded-2xl border border-amber-200 bg-white p-8 shadow-sm">
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-semibold text-slate-900">
          Access Restricted
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          You are currently signed in as{" "}
          <span className="font-medium text-slate-900">{user.name}</span> (
          <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">
            {user.email}
          </code>
          ) with the <strong>Admissions Advisor</strong> role.
        </p>
        <p className="mt-3 text-sm leading-relaxed text-slate-600">
          The Campaign Planner is restricted to Connected University{" "}
          <strong>Marketing</strong> users. Both the UI and every planner API
          endpoint enforce this rule on the server.
        </p>

        {apiStatusMessage && (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 font-mono text-xs text-amber-900">
            Server response: {apiStatusMessage}
          </div>
        )}

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onSwitchToMarketing}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700"
          >
            <ArrowRightLeft className="h-4 w-4" />
            Switch to Marketing Demo Account
          </button>
        </div>
      </div>
    </div>
  );
}
