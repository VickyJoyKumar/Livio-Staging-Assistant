"use client";

import { useRouter } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import {
  loadAppData,
  saveAppData,
  getMemberCount,
  getFoundCount,
  clearAllData,
} from "@/lib/storage";
import { parseCsvContent } from "@/lib/csv";

export default function HomePage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [hasData, setHasData] = useState(false);
  const [memberCount, setMemberCount] = useState(0);
  const [foundCount, setFoundCount] = useState(0);
  const [csvFileName, setCsvFileName] = useState<string | null>(null);
  const [uploadedAt, setUploadedAt] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [showConfirmClear, setShowConfirmClear] = useState(false);

  const refreshStats = () => {
    const data = loadAppData();
    setHasData(data.members.length > 0);
    setMemberCount(getMemberCount());
    setFoundCount(getFoundCount());
    setCsvFileName(data.csvFileName);
    setUploadedAt(data.uploadedAt);
  };

  useEffect(() => {
    refreshStats();
  }, []);

  const handleFile = async (file: File) => {
    if (!file.name.endsWith(".csv")) {
      setError("Please upload a .csv file.");
      return;
    }
    setError(null);
    setImporting(true);

    try {
      const text = await file.text();
      const result = parseCsvContent(text);

      if (!result.success) {
        setError(result.error || "Failed to parse CSV.");
        setImporting(false);
        return;
      }

      const data = loadAppData();
      data.members = result.members;
      data.csvFileName = file.name;
      data.uploadedAt = new Date().toLocaleString();
      saveAppData(data);
      refreshStats();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Failed to read file."
      );
    } finally {
      setImporting(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => setIsDragging(false);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  const handleClear = () => {
    clearAllData();
    setShowConfirmClear(false);
    refreshStats();
  };

  return (
    <main className="min-h-dvh bg-slate-50 flex flex-col items-center px-4 py-6">
      {/* Header */}
      <header className="w-full max-w-lg text-center mb-4">
        <h1 className="text-3xl font-bold text-slate-800 tracking-tight">
          Livio Staging
        </h1>
        <p className="text-base text-slate-500 mt-1">
          Panel staging assistant
        </p>
      </header>

      {/* Main Card */}
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-sm border border-slate-200 p-6 mb-4">
        <h2 className="text-xl font-semibold text-slate-800 mb-4">
          {hasData ? "Data Loaded" : "Upload BOM CSV"}
        </h2>

        {hasData ? (
          /* Data loaded state */
          <div className="space-y-4">
            {/* Stats cards */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-blue-50 rounded-xl p-4 text-center">
                <div className="text-3xl font-bold text-blue-700">
                  {memberCount}
                </div>
                <div className="text-sm text-blue-600 font-medium">
                  Total Members
                </div>
              </div>
              <div className="bg-green-50 rounded-xl p-4 text-center">
                <div className="text-3xl font-bold text-green-700">
                  {foundCount}
                </div>
                <div className="text-sm text-green-600 font-medium">
                  Found
                </div>
              </div>
            </div>

            {/* File info */}
            {csvFileName && (
              <div className="text-sm text-slate-500 text-center">
                {csvFileName}
                {uploadedAt && <> &middot; {uploadedAt}</>}
              </div>
            )}

            {/* Action buttons */}
            <div className="space-y-3 pt-2">
              <button
                onClick={() => router.push("/search")}
                className="w-full py-4 text-xl font-bold text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 rounded-xl transition-colors"
              >
                SEARCH POSITION ID
              </button>
              <button
                onClick={() => router.push("/scan")}
                className="w-full py-4 text-xl font-bold text-white bg-purple-600 hover:bg-purple-700 active:bg-purple-800 rounded-xl transition-colors"
              >
                📸 SCAN LABEL (OCR)
              </button>
              <button
                onClick={() => router.push("/dashboard")}
                className="w-full py-4 text-xl font-bold text-white bg-green-600 hover:bg-green-700 active:bg-green-800 rounded-xl transition-colors"
              >
                VIEW DASHBOARD
              </button>
              <button
                onClick={() => {
                  fileInputRef.current?.click();
                }}
                className="w-full py-3 text-base font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 active:bg-blue-200 rounded-xl transition-colors"
              >
                Upload Different CSV
              </button>
              {showConfirmClear ? (
                <div className="bg-red-50 rounded-xl p-4 space-y-3">
                  <p className="text-sm text-red-700 text-center font-medium">
                    Clear all data? This cannot be undone.
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={handleClear}
                      className="flex-1 py-3 text-base font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl"
                    >
                      YES, CLEAR
                    </button>
                    <button
                      onClick={() => setShowConfirmClear(false)}
                      className="flex-1 py-3 text-base font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl"
                    >
                      CANCEL
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setShowConfirmClear(true)}
                  className="w-full py-3 text-sm font-medium text-red-500 hover:text-red-700 transition-colors"
                >
                  Clear All Data
                </button>
              )}
            </div>
          </div>
        ) : (
          /* Upload state */
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors ${
              isDragging
                ? "border-blue-500 bg-blue-50"
                : "border-slate-300 hover:border-blue-400 hover:bg-slate-50"
            }`}
          >
            <div className="text-5xl mb-3">📄</div>
            <p className="text-lg font-semibold text-slate-700">
              Tap to select CSV
            </p>
            <p className="text-sm text-slate-500 mt-2">
              or drag and drop here
            </p>
          </div>
        )}

        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv"
          onChange={handleFileSelect}
          className="hidden"
        />

        {/* Error message */}
        {error && (
          <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700 text-center">
            {error}
          </div>
        )}

        {/* Loading */}
        {importing && (
          <div className="mt-4 p-3 bg-blue-50 rounded-xl text-sm text-blue-700 text-center font-medium">
            Processing CSV...
          </div>
        )}
      </div>

      {/* Quick nav card */}
      {!hasData && (
        <div className="w-full max-w-lg bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <h3 className="text-lg font-semibold text-slate-700 mb-2">
            CSV Format
          </h3>
          <p className="text-sm text-slate-500 mb-3">
            Your CSV needs at least these columns (names auto-detected):
          </p>
          <code className="block text-xs bg-slate-100 rounded-lg p-3 text-slate-600 font-mono leading-loose">
            Sub-assembly name,Advanced position id,Type,Reported length
            <br />
            CT057-5,4184,362S162-43(50),&quot;1&apos; - 2 9/16&quot;&quot;&quot;
            <br />
            CT057-5,6311,362T150-43,&quot;24&apos; - 11 3/8&quot;&quot;&quot;
            <br />
            CT058-5,6313,362S162-43(50),&quot;1&apos; - 3 1/8&quot;&quot;&quot;
          </code>
          <p className="text-xs text-slate-400 mt-2">
            Also accepts: position_id,subassembly,member_type,sequence
          </p>
        </div>
      )}

      {/* Footer */}
      <p className="text-xs text-slate-400 mt-6 text-center">
        All data stored locally in your browser.
      </p>
    </main>
  );
}