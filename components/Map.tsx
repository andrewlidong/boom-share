"use client";

import { useEffect, useRef } from "react";
import type { Map as LeafletMap, CircleMarker } from "leaflet";
import type { LocationData } from "@/types";

interface MapProps {
  location: LocationData | null;
}

export default function Map({ location }: MapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<CircleMarker | null>(null);

  // Mount the map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    let mounted = true;

    const initMap = async () => {
      const L = (await import("leaflet")).default;

      if (!mounted || !containerRef.current || mapRef.current) return;

      const map = L.map(containerRef.current, {
        center: [20, 0],
        zoom: 2,
        zoomControl: true,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
      }).addTo(map);

      mapRef.current = map;
    };

    initMap();

    return () => {
      mounted = false;
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  // Update marker whenever location changes
  useEffect(() => {
    if (!location) return;

    const updateMarker = async () => {
      // Wait for map to be ready
      if (!mapRef.current) {
        await new Promise<void>((resolve) => {
          const interval = setInterval(() => {
            if (mapRef.current) {
              clearInterval(interval);
              resolve();
            }
          }, 100);
        });
      }

      const L = (await import("leaflet")).default;
      const map = mapRef.current;
      if (!map) return;

      const latlng = L.latLng(location.lat, location.lng);

      if (markerRef.current) {
        markerRef.current.setLatLng(latlng);
      } else {
        markerRef.current = L.circleMarker(latlng, {
          radius: 10,
          color: "#1d4ed8",
          fillColor: "#3b82f6",
          fillOpacity: 0.85,
          weight: 3,
        }).addTo(map);
      }

      map.setView(latlng, Math.max(map.getZoom(), 15), { animate: true });
    };

    updateMarker();
  }, [location]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full"
      style={{ minHeight: 300 }}
    />
  );
}
