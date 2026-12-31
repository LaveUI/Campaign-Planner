"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Calendar, DollarSign, Target, Users } from "lucide-react";
import type { CampaignBriefInput, CampaignDTO } from "@/lib/types";

interface BriefStepProps {
  campaign: CampaignDTO | null;
  busy: boolean;
  onSaveAndRecommend: (brief: CampaignBriefInput) => Promise<void>;
}

const DEFAULT_BRIEF: CampaignBriefInput = {
  title: "Spring Online MBA Virtual Info Session",
  eventType: "Webinar",
  program: "Online MBA",
  eventDateTime: "2027-01-14T18:00",
  audience: "Mid-career professionals (3–8 years experience) in the US",
  registrationGoal: 120,
  paidBudget: 4000,
};

export default function BriefStep({
  campaign,
  busy,
  onSaveAndRecommend,
}: BriefStepProps) {
  const [form, setForm] = useState<CampaignBriefInput>(
    campaign
      ? {
          title: campaign.title,
          eventType: campaign.eventType,
          program: campaign.program,
          eventDateTime: campaign.eventDateTime,
          audience: campaign.audience,
          registrationGoal: campaign.registrationGoal,
          paidBudget: campaign.paidBudget,
        }
      : DEFAULT_BRIEF
  );

  useEffect(() => {
    if (campaign) {
      setForm({
        title: campaign.title,
        eventType: campaign.eventType,
        program: campaign.program,
        eventDateTime: campaign.eventDateTime,
        audience: campaign.audience,
        registrationGoal: campaign.registrationGoal,
        paidBudget: campaign.paidBudget,
      });
    }
  }, [campaign]);

  const isLaunched = campaign?.status === "launched";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await onSaveAndRecommend(form);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
    >
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Step 1 — Event Brief
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Describe the Connected University recruitment event so the planner
            can propose channel allocations and registration projections.
          </p>
        </div>
        {isLaunched && (
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">
            Launched (Read-only)
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-xs font-medium text-slate-700">
            Event Title
          </label>
          <input
            type="text"
            required
            disabled={isLaunched || busy}
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g., Spring Online MBA Virtual Info Session"
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 shadow-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-50"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700">
            Event Type
          </label>
          <select
            disabled={isLaunched || busy}
            value={form.eventType}
            onChange={(e) => setForm({ ...form, eventType: e.target.value })}
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-50"
          >
            <option value="Webinar">Webinar</option>
            <option value="Virtual Open House">Virtual Open House</option>
            <option value="Application Workshop">Application Workshop</option>
            <option value="Campus Tour">Campus Tour</option>
            <option value="Faculty Q&A">Faculty Q&amp;A</option>
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700">
            Academic Program
          </label>
          <input
            type="text"
            required
            disabled={isLaunched || busy}
            value={form.program}
            onChange={(e) => setForm({ ...form, program: e.target.value })}
            placeholder="e.g., Online MBA, MS Data Science"
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 shadow-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-50"
          />
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-700">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            Date &amp; Time
          </label>
          <input
            type="datetime-local"
            required
            disabled={isLaunched || busy}
            value={form.eventDateTime}
            onChange={(e) =>
              setForm({ ...form, eventDateTime: e.target.value })
            }
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 shadow-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-50"
          />
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-700">
            <Users className="h-3.5 w-3.5 text-slate-400" />
            Target Audience
          </label>
          <input
            type="text"
            required
            disabled={isLaunched || busy}
            value={form.audience}
            onChange={(e) => setForm({ ...form, audience: e.target.value })}
            placeholder="e.g., Working professionals in the US"
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 shadow-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-50"
          />
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-700">
            <Target className="h-3.5 w-3.5 text-slate-400" />
            Registration Goal
          </label>
          <input
            type="number"
            min={1}
            max={50000}
            required
            disabled={isLaunched || busy}
            value={form.registrationGoal}
            onChange={(e) =>
              setForm({
                ...form,
                registrationGoal: Number(e.target.value) || 0,
              })
            }
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 shadow-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-50"
          />
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-700">
            <DollarSign className="h-3.5 w-3.5 text-slate-400" />
            Paid Media Budget (USD)
          </label>
          <input
            type="number"
            min={0}
            step={50}
            required
            disabled={isLaunched || busy}
            value={form.paidBudget}
            onChange={(e) =>
              setForm({ ...form, paidBudget: Number(e.target.value) || 0 })
            }
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 shadow-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-50"
          />
        </div>
      </div>

      {!isLaunched && (
        <div className="mt-7 flex items-center justify-end gap-3 border-t border-slate-100 pt-5">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {busy
              ? "Generating recommendations…"
              : "Save Brief & Generate Recommendations"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </form>
  );
}
