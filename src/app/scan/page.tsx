"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import { createWorker } from "tesseract.js";
import { getMemberById, markMemberFound } from "@/lib/storage";
import { Member } from "@/lib/types";

type ScanPhase =
  | "select" // Choose camera or upload
  | "camera" // Camera viewfinder live
  | "upload" // File picker shown
  | "processing" // Tesseract is analyzing
  | "confirm" // OCR done, show detected ID, ask confirm
  | "result" // Member found, show details
  | "not-found"; // ID not in database

export default function ScanPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [phase, setPhase] = useState<ScanPhase>("select");
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrRawText, setOcrRawText] = useState("");
  const [detectedId, setDetectedId] = useState<string | null>(null);
  const [result, setResult] = useState<Member | null>(null);
  const [foundMessage, setFoundMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);

  // Cleanup camera on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const startCamera = async () => {
    setError(null);
    try {
      // Preference: back camera first, then front
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
        });
      } catch {
        // Fallback to any camera
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 } },
        });
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setPhase("camera");
    } catch {
      setError("Camera access denied. Use the Upload Image option instead, or allow camera permissions in your browser settings.");
    }
  };

  const captureFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    // Flash effect
    setFlash(true);
    setTimeout(() => setFlash(false), 150);

    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.95);
    setCapturedImage(dataUrl);

    // Stop camera
    stopCamera();

    // Run OCR
    runOcr(dataUrl);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    const reader = new FileReader();
    reader.onload = (evt) => {
      const dataUrl = evt.target?.result as string;
      setCapturedImage(dataUrl);
      runOcr(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const runOcr = async (imageSource: string) => {
    setPhase("processing");
    setOcrProgress(0);
    setOcrRawText("");
    setDetectedId(null);
    setResult(null);

    try {
      const worker = await createWorker("eng", 1, {
        logger: (m) => {
          if (m.status === "recognizing text") {
            setOcrProgress(Math.round(m.progress * 100));
          }
        },
      });

      const { data } = await worker.recognize(imageSource);
      await worker.terminate();

      const text = data.text.trim();
      setOcrRawText(text);
      setOcrProgress(100);

      // Extract Position ID: 4-6 digit number
      const match = text.match(/\b(\d{4,6})\b/);
      if (match) {
        const id = match[1];
        setDetectedId(id);

        // Auto-check if this ID exists
        const member = getMemberById(id);
        if (member) {
          setResult(member);
          setPhase("result");
        } else {
          setPhase("confirm"); // Show detected ID, ask user to confirm
        }
      } else {
        setDetectedId(null);
        setPhase("confirm"); // Show raw text, let user enter ID manually
      }
    } catch (e) {
      setError(
        e instanceof Error
          ? `OCR failed: ${e.message}`
          : "OCR processing failed. Try a clearer image."
      );
      setPhase("select");
    }
  };

  const handleConfirm = () => {
    if (!detectedId) return;
    const member = getMemberById(detectedId);
    if (member) {
      setResult(member);
      setPhase("result");
    } else {
      setPhase("not-found");
    }
  };

  const handleManualSearch = (id: string) => {
    setDetectedId(id);
    const member = getMemberById(id);
    if (member) {
      setResult(member);
      setPhase("result");
    } else {
      setPhase("not-found");
    }
  };

  const handleMarkFound = () => {
    if (!result || result.found) return;
    const success = markMemberFound(result.positionId);
    if (success) {
      setFoundMessage(`${result.positionId} marked as found! ✅`);
      setResult({ ...result, found: true });
    }
  };

  const handleScanAnother = () => {
    setPhase("select");
    setOcrRawText("");
    setDetectedId(null);
    setResult(null);
    setFoundMessage(null);
    setError(null);
    setCapturedImage(null);
    setOcrProgress(0);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <main className="min-h-dvh bg-slate-50 flex flex-col items-center px-4 py-6">
      {/* Header */}
      <header className="w-full max-w-lg flex items-center justify-between mb-4">
        <Link href="/" className="text-blue-600 font-semibold text-base hover:underline">
          &larr; Home
        </Link>
        <h1 className="text-xl font-bold text-slate-800">Scan Label</h1>
        <Link href="/search" className="text-blue-600 font-semibold text-base hover:underline">
          Manual &rarr;
        </Link>
      </header>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* Hidden canvas for frame capture */}
      <canvas ref={canvasRef} className="hidden" />

      {/* ===== SELECT MODE ===== */}
      {phase === "select" && (
        <div className="w-full max-w-lg space-y-4">
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 text-center">
            <p className="text-xl font-bold text-slate-800 mb-6">
              How do you want to scan?
            </p>
            <div className="space-y-3">
              <button
                onClick={startCamera}
                className="w-full py-5 text-xl font-bold text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 rounded-xl transition-colors"
              >
                📸 Use Camera
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-5 text-xl font-bold text-white bg-green-600 hover:bg-green-700 active:bg-green-800 rounded-xl transition-colors"
              >
                🖼️ Upload Photo
              </button>
              <Link
                href="/search"
                className="block w-full py-4 text-lg font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl text-center transition-colors"
              >
                ⌨️ Type Position ID
              </Link>
            </div>
          </div>

          {/* Camera permission troubleshooting */}
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800">
            <p className="font-semibold mb-1">Tip:</p>
            <p>
              On iPhone, use <strong>Safari</strong> and allow camera access.
              On Android, use <strong>Chrome</strong>.
              If the camera doesn&apos;t start, use Upload Photo instead.
            </p>
          </div>
        </div>
      )}

      {/* ===== CAMERA MODE ===== */}
      {phase === "camera" && (
        <div className="w-full max-w-lg">
          <div className="relative bg-black rounded-2xl overflow-hidden border-2 border-blue-500">
            {/* Viewfinder overlay */}
            <div className="absolute inset-0 border-[12px] border-transparent pointer-events-none z-10">
              <div className="w-full h-full border-2 border-dashed border-white/40 rounded-lg" />
            </div>

            {/* Position ID hint overlay */}
            <div className="absolute top-3 left-3 bg-black/60 text-white text-xs px-3 py-1.5 rounded-full z-20">
              Point at label number
            </div>

            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full aspect-[4/3] object-cover"
            />

            {/* Flash overlay */}
            {flash && (
              <div className="absolute inset-0 bg-white z-30 transition-opacity duration-150" />
            )}
          </div>

          <div className="flex gap-3 mt-4">
            <button
              onClick={captureFrame}
              className="flex-1 py-5 text-2xl font-bold text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 rounded-xl transition-colors"
            >
              📸 CAPTURE
            </button>
            <button
              onClick={() => {
                stopCamera();
                handleScanAnother();
              }}
              className="py-5 px-6 text-lg font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* ===== PROCESSING ===== */}
      {phase === "processing" && (
        <div className="w-full max-w-lg bg-white rounded-2xl shadow-sm border border-slate-200 p-8 text-center">
          {/* Captured image preview */}
          {capturedImage && (
            <img
              src={capturedImage}
              alt="Captured"
              className="w-full max-h-48 object-contain rounded-xl mb-4 bg-slate-100"
            />
          )}
          <p className="text-xl font-bold text-slate-800 mb-3">Reading Label...</p>

          {/* Progress bar */}
          <div className="w-full bg-slate-200 rounded-full h-4 overflow-hidden mb-2">
            <div
              className="h-full bg-blue-500 rounded-full transition-all duration-300"
              style={{ width: `${ocrProgress}%` }}
            />
          </div>
          <p className="text-sm text-slate-500">{ocrProgress}%</p>
          <p className="text-xs text-slate-400 mt-3">
            First scan downloads OCR data (~5MB). Subsequent scans are instant.
          </p>
        </div>
      )}

      {/* ===== CONFIRM ===== */}
      {(phase === "confirm" || phase === "not-found") && (
        <div className="w-full max-w-lg space-y-4">
          {/* OCR Raw Result */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
            <p className="text-sm text-slate-500 uppercase tracking-wide font-medium mb-2">
              OCR Detected Text
            </p>
            <p className="text-lg font-mono bg-slate-100 rounded-lg p-3 text-slate-700 break-all">
              {ocrRawText || "(no text detected)"}
            </p>

            {/* Extracted ID */}
            <div className="mt-4">
              <label className="text-sm text-slate-500 uppercase tracking-wide font-medium block mb-2">
                Detected Position ID
              </label>
              {detectedId ? (
                <>
                  <p className="text-4xl font-bold text-blue-700 text-center mb-3">
                    {detectedId}
                  </p>
                  {phase === "not-found" ? (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-center text-amber-700">
                      &ldquo;{detectedId}&rdquo; not found in database.
                    </div>
                  ) : (
                    <button
                      onClick={handleConfirm}
                      className="w-full py-5 text-2xl font-bold text-white bg-green-600 hover:bg-green-700 active:bg-green-800 rounded-xl transition-colors"
                    >
                      ✅ CONFIRM
                    </button>
                  )}
                </>
              ) : (
                <>
                  <p className="text-base text-amber-700 text-center mb-3">
                    No number detected. Enter manually below.
                  </p>
                </>
              )}

              {/* Manual entry fallback */}
              <div className="mt-4 pt-4 border-t border-slate-200">
                <label className="text-sm text-slate-500 block mb-2">
                  Or enter Position ID manually:
                </label>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const form = e.target as HTMLFormElement;
                    const input = form.elements.namedItem("manualId") as HTMLInputElement;
                    if (input.value.trim()) handleManualSearch(input.value.trim());
                  }}
                  className="flex gap-2"
                >
                  <input
                    name="manualId"
                    type="text"
                    inputMode="numeric"
                    placeholder="e.g. 9384"
                    className="flex-1 text-2xl font-bold text-center p-3 border-2 border-slate-300 rounded-xl focus:border-blue-500 outline-none"
                  />
                  <button
                    type="submit"
                    className="px-6 py-3 text-lg font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl whitespace-nowrap"
                  >
                    Search
                  </button>
                </form>
              </div>
            </div>
          </div>

          <button
            onClick={handleScanAnother}
            className="w-full py-4 text-lg font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
          >
            Scan Another Label
          </button>
        </div>
      )}

      {/* ===== RESULT ===== */}
      {phase === "result" && result && (
        <div className="w-full max-w-lg space-y-4">
          {/* Captured image preview */}
          {capturedImage && (
            <img
              src={capturedImage}
              alt="Scanned"
              className="w-full max-h-32 object-contain rounded-xl bg-slate-100"
            />
          )}

          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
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

              {/* Sub Assembly */}
              <div className="text-center">
                <span className="text-sm text-slate-500 uppercase tracking-wide font-medium">
                  Sub Assembly
                </span>
                <p className="text-3xl font-bold text-blue-700 mt-1">
                  {result.subAssembly}
                </p>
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

              {/* Sequence */}
              <div className="bg-slate-100 rounded-xl p-4 text-center">
                <span className="text-sm text-slate-500 uppercase tracking-wide font-medium">
                  Sequence
                </span>
                <p className="text-6xl font-black text-slate-900 mt-1">
                  {result.sequence}
                </p>
                <p className="text-sm text-slate-500 mt-1">
                  Place in {result.subAssembly} bundle at position {result.sequence}
                </p>
              </div>

              {/* Mark Found */}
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
            </div>
          </div>

          <button
            onClick={handleScanAnother}
            className="w-full py-4 text-lg font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-xl transition-colors"
          >
            Scan Next Label
          </button>
        </div>
      )}

      {/* ===== ERROR ===== */}
      {error && (
        <div className="w-full max-w-lg mt-4 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
          <p className="font-semibold mb-1">Error:</p>
          <p>{error}</p>
          <button
            onClick={() => setError(null)}
            className="mt-3 py-2 px-4 text-sm font-semibold text-red-600 bg-red-100 hover:bg-red-200 rounded-lg"
          >
            Dismiss
          </button>
        </div>
      )}
    </main>
  );
}