"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { getMemberById, markMemberFound, getSubAssemblySummaries } from "@/lib/storage";
import { Member, SubAssemblySummary } from "@/lib/types";

export default function SearchPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<Member | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [foundMessage, setFoundMessage] = useState<string | null>(null);
  const [subAssemblyTotals, setSubAssemblyTotals] = useState<Record<string, SubAssemblySummary>>({});
  const [recentFound, setRecentFound] = useState<string[]>([]);

  useEffect(() => {
    // Read query param from URL (e.g. /search?q=9384)
    const params = new URLSearchParams(window.location.search);
    const q = params.get("q");
    if (q) {
      handleSearch(q.trim());
    }

    // Preload sub-assembly totals for reference
    const summaries = getSubAssemblySummaries();
    const map: Record<string, SubAssemblySummary> = {};
    for (const s of summaries) {
      map[s.subAssembly] = s;
    }
    setSubAssemblyTotals(map);
    inputRef.current?.focus();
  }, []);

  const handleSearch = (value: string) => {
    setQuery(value);
    setFoundMessage(null);

    if (!value.trim()) {
      setResult(null);
      setNotFound(false);
      return;
    }

    const member = getMemberById(value.trim());
    if (member) {
      setResult(member);
      setNotFound(false);
    } else {
      setResult(null);
      setNotFound(true);
    }
  };

  const handleMarkFound = () => {
    if (!result || result.found) return;

    const success = markMemberFound(result.positionId);
    if (success) {
      setFoundMessage(`${result.positionId} marked as found! ✅`);
      setResult({ ...result, found: true });
      setRecentFound((prev) => [result.positionId, ...prev].slice(0, 10));

      // Refresh totals
      const summaries = getSubAssemblySummaries();
      const map: Record<string, SubAssemblySummary> = {};
      for (const s of summaries) {
        map[s.subAssembly] = s;
      }
      setSubAssemblyTotals(map);
    }
  };

  const handleNextMember = () => {
    setQuery("");
    setResult(null);
    setNotFound(false);
    setFoundMessage(null);
    inputRef.current?.focus();
  };

  const totalForSub = (sa: string): SubAssemblySummary | undefined =>
    subAssemblyTotals[sa];

  return (
    <main className="min-h-dvh bg-slate-50 flex flex-col items-center px-4 py-6">
      {/* Header */}
      <header className="w-full max-w-lg flex items-center justify-between mb-4">
        <Link href="/" className="text-blue-600 font-semibold text-base hover:underline">
          &larr; Home
        </Link>
        <h1 className="text-xl font-bold text-slate-800">Search</h1>
        <div className="flex gap-3">
          <Link href="/scan" className="text-purple-600 font-semibold text-base hover:underline">
            Scan
          </Link>
          <Link
            href="/dashboard"
            className="text-green-600 font-semibold text-base hover:underline"
          >
            Dashboard &rarr;
          </Link>
        </div>
      </header>

      {/* Search Input - Extra large for factory use */}
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-sm border border-slate-200 p-6 mb-4">
        <label
          htmlFor="position-search"
          className="block text-lg font-medium text-slate-700 mb-3"
        >
          Enter Position ID
        </label>
        <input
          ref={inputRef}
          id="position-search"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="e.g. 9384"
          value={query}
          onChange={(e) => handleSearch(e.target.value)}
          className="w-full text-3xl font-bold text-center p-5 border-2 border-blue-400 rounded-xl focus:border-blue-600 focus:ring-4 focus:ring-blue-100 outline-none bg-white text-slate-800 placeholder-slate-300"
        />

        {/* Hint */}
        <p className="text-sm text-slate-400 text-center mt-2">
          Enter the number from the label (e.g. 9384 from &quot;9384/WB&quot;)
        </p>
      </div>

      {/* Search Result */}
      {result && (
        <div className="w-full max-w-lg bg-white rounded-2xl shadow-sm border border-slate-200 p-6 mb-4">
          <div className="space-y-4">
            {/* Position ID */}
            <div className="text-center">
              <span className="text-sm text-slate-500 uppercase tracking-wide font-medium">
                Position ID
              </span>
              <p className="text-4xl font-bold text-slate-900 mt-1">
                {result.positionId}
              </p>
            </div>

            <div className="h-px bg-slate-200" />

            {/* Sub Assembly - Large */}
            <div className="text-center">
              <span className="text-sm text-slate-500 uppercase tracking-wide font-medium">
                Sub Assembly
              </span>
              <p className="text-3xl font-bold text-blue-700 mt-1">
                {result.subAssembly}
              </p>
              {(() => {
                const t = totalForSub(result.subAssembly);
                return t ? (
                  <p className="text-sm text-slate-500 mt-1">
                    {t.found} / {t.required} found
                  </p>
                ) : null;
              })()}
            </div>

            {/* Member Type */}
            <div className="text-center">
              <span className="text-sm text-slate-500 uppercase tracking-wide font-medium">
                Member Type
              </span>
              <p className="text-2xl font-bold text-slate-800 mt-1">
                {result.memberType}
              </p>
            </div>

            {/* Sequence - Very Large */}
            <div className="bg-slate-100 rounded-xl p-4 text-center">
              <span className="text-sm text-slate-500 uppercase tracking-wide font-medium">
                Sequence
              </span>
              <p className="text-6xl font-black text-slate-900 mt-1">
                {result.sequence}
              </p>
              <p className="text-sm text-slate-500 mt-1">
                Place in {result.subAssembly} bundle at position{" "}
                {result.sequence}
              </p>
            </div>

            {/* Mark Found Button */}
            {!result.found ? (
              <button
                onClick={handleMarkFound}
                className="w-full py-5 text-2xl font-bold text-white bg-green-600 hover:bg-green-700 active:bg-green-800 rounded-xl transition-colors shadow-lg"
              >
                MARK FOUND
              </button>
            ) : (
              <div className="w-full py-4 text-xl font-bold text-green-700 bg-green-50 border-2 border-green-300 rounded-xl text-center">
                ALREADY FOUND ✓
              </div>
            )}

            {foundMessage && (
              <div className="p-3 bg-green-50 border border-green-200 rounded-xl text-center text-base font-medium text-green-700">
                {foundMessage}
              </div>
            )}

            {/* Next search */}
            <button
              onClick={handleNextMember}
              className="w-full py-3 text-base font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 active:bg-blue-200 rounded-xl transition-colors"
            >
              Search Next Member
            </button>
          </div>
        </div>
      )}

      {/* Not found state */}
      {notFound && query.trim() && (
        <div className="w-full max-w-lg bg-amber-50 border border-amber-200 rounded-2xl p-6 mb-4 text-center">
          <p className="text-xl font-bold text-amber-800">
            Position ID Not Found
          </p>
          <p className="text-base text-amber-700 mt-2">
            &ldquo;{query.trim()}&rdquo; was not found in the loaded data.
          </p>
          <p className="text-sm text-amber-600 mt-2">
            Check the label and try again, or upload the correct CSV from the
            home screen.
          </p>
        </div>
      )}

      {/* Recent found members */}
      {recentFound.length > 0 && !result && (
        <div className="w-full max-w-lg bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <h3 className="text-base font-semibold text-slate-700 mb-2">
            Recently Found
          </h3>
          <div className="flex flex-wrap gap-2">
            {recentFound.map((id) => (
              <button
                key={id}
                onClick={() => handleSearch(id)}
                className="px-3 py-2 bg-green-50 text-green-700 text-sm font-medium rounded-lg hover:bg-green-100 transition-colors"
              >
                {id}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* No data warning */}
      {!result && !notFound && !query.trim() && (
        <div className="w-full max-w-lg">
          <div className="bg-slate-100 rounded-2xl p-6 text-center text-slate-500">
            <p className="text-lg font-medium">Ready to search</p>
            <p className="text-sm mt-1">
              Type a Position ID above to look up a member.
            </p>
          </div>
        </div>
      )}
    </main>
  );
}