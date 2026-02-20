"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { getSocket } from "@/lib/socket";
import type { LocationData } from "@/types";

const MapView = dynamic(() => import("@/components/Map"), { ssr: false });

type Status = "connecting" | "active" | "expired" | "error";

interface Props {
  sessionId: string;
  isSharing: boolean;
}

export default function ShareClient({ sessionId, isSharing }: Props) {
  const [location, setLocation] = useState<LocationData | null>(null);
  const [status, setStatus] = useState<Status>("connecting");
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const watchIdRef = useRef<number | null>(null);

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/share/${sessionId}`
      : "";

  const copyLink = async () => {
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Join the session room and listen for broadcasts
  useEffect(() => {
    const socket = getSocket();

    socket.emit(
      "join-session",
      { sessionId },
      ({
        error,
        lastLocation,
        expiresAt: exp,
      }: {
        error?: string;
        lastLocation?: LocationData;
        expiresAt?: number;
        success?: boolean;
      }) => {
        if (error) {
          setStatus("expired");
          return;
        }
        setStatus("active");
        if (exp) setExpiresAt(exp);
        if (lastLocation) setLocation(lastLocation);
      }
    );

    const onBroadcast = (loc: LocationData) => setLocation(loc);
    const onExpired = () => setStatus("expired");

    socket.on("location-broadcast", onBroadcast);
    socket.on("session-expired", onExpired);

    return () => {
      socket.off("location-broadcast", onBroadcast);
      socket.off("session-expired", onExpired);
    };
  }, [sessionId]);

  // GPS watchPosition — owner only
  useEffect(() => {
    if (!isSharing) return;

    if (!navigator.geolocation) {
      setGeoError("Geolocation is not supported by your browser.");
      return;
    }

    const socket = getSocket();

    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const loc: LocationData = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: position.coords.accuracy,
          timestamp: position.timestamp,
        };
        setLocation(loc);
        socket.emit("location-update", { sessionId, ...loc });
      },
      (err) => setGeoError(err.message),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );

    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, [isSharing, sessionId]);

  if (status === "expired") {
    return (
      <main className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
        <div className="text-center">
          <div className="text-6xl mb-4">⏰</div>
          <h1 className="text-2xl font-bold text-white mb-2">
            Session Expired
          </h1>
          <p className="text-gray-400 mb-6">
            This location sharing session has ended.
          </p>
          <Link
            href="/"
            className="inline-block px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-semibold transition-colors"
          >
            Create New Session
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="h-screen flex flex-col bg-gray-950">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 bg-gray-900 border-b border-gray-800 shrink-0">
        <div className="flex items-center gap-3">
          <Link href="/" className="text-white font-black text-lg tracking-tight">
            boom<span className="text-blue-500">-share</span>
          </Link>
          {status === "active" && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-green-400">
              <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
              {isSharing ? "Sharing live" : "Watching live"}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          {expiresAt && (
            <span className="text-xs text-gray-500 hidden sm:block">
              Expires{" "}
              {new Date(expiresAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          )}
          {isSharing && (
            <button
              onClick={copyLink}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-sm rounded-lg transition-colors font-semibold"
            >
              {copied ? "Copied!" : "Copy Link"}
            </button>
          )}
        </div>
      </header>

      {/* Geo error / connecting banner */}
      {(geoError || status === "connecting") && (
        <div
          className={`px-4 py-2 text-sm text-center shrink-0 ${
            geoError
              ? "bg-red-950 text-red-300 border-b border-red-900"
              : "bg-gray-800 text-gray-400"
          }`}
        >
          {geoError ?? "Connecting to session…"}
        </div>
      )}

      {/* Waiting for location */}
      {status === "active" && !location && !geoError && (
        <div className="bg-yellow-950/50 text-yellow-300 text-xs text-center py-2 shrink-0 border-b border-yellow-900/30">
          {isSharing
            ? "Waiting for GPS fix…"
            : "Waiting for the owner to share their location…"}
        </div>
      )}

      {/* Map */}
      <div className="flex-1 relative">
        {status !== "connecting" ? (
          <MapView location={location} />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-gray-600 text-sm">
            Connecting…
          </div>
        )}
      </div>
    </main>
  );
}
