"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getSocket } from "@/lib/socket";
import type { ExpiryHours } from "@/types";

const EXPIRY_OPTIONS: { value: ExpiryHours; label: string }[] = [
  { value: 1, label: "1 hour" },
  { value: 8, label: "8 hours" },
  { value: 24, label: "24 hours" },
];

export default function Home() {
  const [expiry, setExpiry] = useState<ExpiryHours>(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const createSession = () => {
    setLoading(true);
    setError(null);
    const socket = getSocket();
    socket.emit(
      "create-session",
      { expiryHours: expiry },
      ({
        sessionId,
        error: err,
      }: {
        sessionId?: string;
        error?: string;
      }) => {
        if (err || !sessionId) {
          setError(err ?? "Failed to create session. Is the server running?");
          setLoading(false);
          return;
        }
        router.push(`/share/${sessionId}?sharing=true`);
      }
    );

    // Timeout if socket doesn't respond
    setTimeout(() => {
      if (loading) {
        setError("Connection timed out. Is the server running?");
        setLoading(false);
      }
    }, 8000);
  };

  return (
    <main className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-10">
          <h1 className="text-5xl font-black text-white tracking-tight mb-2">
            boom<span className="text-blue-500">-share</span>
          </h1>
          <p className="text-gray-400">Share your live location with anyone</p>
        </div>

        {/* Card */}
        <div className="bg-gray-900 rounded-2xl p-6 border border-gray-800 shadow-2xl">
          {/* Expiry selector */}
          <div className="mb-6">
            <p className="text-gray-400 text-sm font-medium mb-3">
              Session expires after
            </p>
            <div className="grid grid-cols-3 gap-2">
              {EXPIRY_OPTIONS.map(({ value, label }) => (
                <button
                  key={value}
                  onClick={() => setExpiry(value)}
                  className={`py-2.5 rounded-xl text-sm font-semibold transition-all ${
                    expiry === value
                      ? "bg-blue-600 text-white shadow-lg shadow-blue-600/20"
                      : "bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-gray-200"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Create button */}
          <button
            onClick={createSession}
            disabled={loading}
            className="w-full py-3 bg-blue-600 hover:bg-blue-500 disabled:bg-blue-900 disabled:cursor-not-allowed text-white font-bold rounded-xl transition-colors shadow-lg shadow-blue-600/20"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Creating session…
              </span>
            ) : (
              "Create Session"
            )}
          </button>

          {error && (
            <p className="mt-3 text-red-400 text-sm text-center">{error}</p>
          )}
        </div>

        <p className="text-center text-gray-600 text-xs mt-6">
          Anyone with your link sees your GPS dot update live.
        </p>
      </div>
    </main>
  );
}
