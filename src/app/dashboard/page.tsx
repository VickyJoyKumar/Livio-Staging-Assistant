"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  getSubAssemblySummaries,
  getMemberCount,
  getFoundCount,
  loadAppData,
} from "@/lib/storage";
import { SubAssemblySummary } from "@/lib/types";

export default function DashboardPage() {
  const router = useRouter();
  const [summaries, setSummaries] = useState<SubAssemblySummary[]>([]);
  const [totalMembers, setTotalMembers] = useState(0);
  const [totalFound, setTotalFound] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    refresh();
  }, []);

  const refresh = () => {
    setSummaries(getSubAssemblySummaries());
    setTotalMembers(getMemberCount());
    setTotalFound(getFoundCount());
  };

  const overallProgress =
    totalMembers > 0 ? Math.round((totalFound / totalMembers) * 100) : 0;
  const allComplete = totalMembers > 0 && totalFound >= totalMembers;

  // Members in a sub-assembly (for expanded view)
  const membersForSub = (sa: string) => {
    const data = loadAppData();
    return data.members.filter((m) => m.subAssembly === sa);
  };

  const statusColor = (s: SubAssemblySummary) => {
    if (s.found === 0) return "red";
    if (s.found >= s.required) return "green";
    return "yellow";
  };

  const statusLabel = (color: string) => {
    switch (color) {
      case "green":
        return "COMPLETE";
      case "yellow":
        return "IN PROGRESS";
      case "red":
        return "NOT STARTED";
      default:
        return "";
    }
  };

  return (
    <main className="min-h-dvh bg-slate-50 flex flex-col items-center px-4 py-6">
      {/* Header */}
      <header className="w-full max-w-lg flex items-center justify-between mb-4">
        <Link
          href="/"
          className="text-blue-600 font-semibold text-base hover:underline"
        >
          &larr; Home
        </Link>
        <h1 className="text-xl font-bold text-slate-800">Dashboard</h1>
        <div className="flex gap-3">
          <Link
            href="/scan"
            className="text-purple-600 font-semibold text-base hover:underline"
          >
            Scan
          </Link>
          <Link
            href="/search"
            className="text-blue-600 font-semibold text-base hover:underline"
          >
            Search &rarr;
          </Link>
        </div>
      </header>

      {/* Overall Progress */}
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-sm border border-slate-200 p-6 mb-4">
        <div className="grid grid-cols-3 gap-3 mb-4">
          <div className="bg-blue-50 rounded-xl p-4 text-center">
            <div className="text-3xl font-bold text-blue-700">
              {totalMembers}
            </div>
            <div className="text-sm text-blue-600 font-medium">Total</div>
          </div>
          <div className="bg-green-50 rounded-xl p-4 text-center">
            <div className="text-3xl font-bold text-green-700">
              {totalFound}
            </div>
            <div className="text-sm text-green-600 font-medium">Found</div>
          </div>
          <div className="bg-amber-50 rounded-xl p-4 text-center">
            <div className="text-3xl font-bold text-amber-700">
              {totalMembers - totalFound}
            </div>
            <div className="text-sm text-amber-600 font-medium">
              Remaining
            </div>
          </div>
        </div>

        {/* Progress bar */}
        <div className="w-full bg-slate-200 rounded-full h-5 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              allComplete ? "bg-green-500" : "bg-blue-500"
            }`}
            style={{ width: `${overallProgress}%` }}
          />
        </div>
        <p className="text-sm text-slate-500 text-center mt-1">
          {overallProgress}% complete
        </p>
      </div>

      {/* Sub-Assembly List */}
      <div className="w-full max-w-lg space-y-2">
        {summaries.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 text-center">
            <p className="text-lg font-medium text-slate-500">
              No data loaded
            </p>
            <p className="text-sm text-slate-400 mt-1">
              Upload a BOM CSV from the home screen to get started.
            </p>
            <button
              onClick={() => router.push("/")}
              className="mt-4 py-3 px-6 text-base font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl"
            >
              Go to Home
            </button>
          </div>
        ) : (
          summaries.map((s) => {
            const color = statusColor(s);
            return (
              <div
                key={s.subAssembly}
                className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden"
              >
                {/* Summary row */}
                <button
                  onClick={() =>
                    setExpanded(
                      expanded === s.subAssembly ? null : s.subAssembly
                    )
                  }
                  className="w-full p-4 flex items-center gap-3 hover:bg-slate-50 transition-colors text-left"
                >
                  {/* Status dot */}
                  <span
                    className={`w-4 h-4 rounded-full flex-shrink-0 ${
                      color === "green"
                        ? "bg-green-500"
                        : color === "yellow"
                          ? "bg-yellow-400"
                          : "bg-red-400"
                    }`}
                  />

                  <div className="flex-1 min-w-0">
                    <p className="text-lg font-bold text-slate-800">
                      {s.subAssembly}
                    </p>
                    <p className="text-sm text-slate-500">
                      {s.found} / {s.required} found
                    </p>
                  </div>

                  {/* Status badge */}
                  <span
                    className={`text-sm font-bold px-3 py-1 rounded-full ${
                      color === "green"
                        ? "bg-green-100 text-green-700"
                        : color === "yellow"
                          ? "bg-yellow-100 text-yellow-700"
                          : "bg-red-100 text-red-700"
                    }`}
                  >
                    {statusLabel(color)}
                  </span>

                  {/* Expand indicator */}
                  <span className="text-slate-400 text-lg">
                    {expanded === s.subAssembly ? "▲" : "▼"}
                  </span>
                </button>

                {/* Expanded detail */}
                {expanded === s.subAssembly && (
                  <div className="border-t border-slate-100 px-4 pb-3">
                    <div className="mt-2 mb-3">
                      <p className="text-sm font-medium text-slate-600">
                        Required: {s.required} &middot; Found: {s.found}{" "}
                        &middot; Remaining: {s.required - s.found}
                      </p>
                      {/* Mini progress */}
                      <div className="w-full bg-slate-200 rounded-full h-2 mt-1">
                        <div
                          className={`h-full rounded-full ${
                            s.found >= s.required
                              ? "bg-green-500"
                              : "bg-blue-500"
                          }`}
                          style={{
                            width: `${Math.round((s.found / s.required) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>

                    {/* Quick search buttons for unfound members */}
                    {(() => {
                      const unfound = membersForSub(s.subAssembly).filter(
                        (m) => !m.found
                      );
                      if (unfound.length === 0) return null;
                      return (
                        <div>
                          <p className="text-xs text-slate-400 font-medium uppercase mb-1">
                            Unfound members
                          </p>
                          <div className="flex flex-wrap gap-1">
                            {unfound.slice(0, 20).map((m) => (
                              <button
                                key={m.positionId}
                                onClick={() =>
                                  router.push(
                                    `/search?q=${m.positionId}`
                                  )
                                }
                                className="px-2 py-1 text-xs font-mono bg-slate-100 text-slate-600 rounded hover:bg-blue-100 hover:text-blue-700 transition-colors"
                              >
                                {m.positionId}
                              </button>
                            ))}
                            {unfound.length > 20 && (
                              <span className="px-2 py-1 text-xs text-slate-400">
                                +{unfound.length - 20} more
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Refresher note */}
      {summaries.length > 0 && (
        <p className="text-xs text-slate-400 mt-6 text-center">
          Data refreshes automatically as you mark members found.
        </p>
      )}
    </main>
  );
}