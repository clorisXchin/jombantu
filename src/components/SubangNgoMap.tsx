import { useEffect, useRef, useState } from "react";
import type { CircleMarker, Map as LeafletMap } from "leaflet";
import { MapPin } from "lucide-react";

import { SUBANG_JAYA_CENTER, type SubangNgo } from "@/data/subang-ngos";

// Free map: Leaflet + OpenStreetMap's standard tiles.
// No API key or billing account needed, and it works on any domain (Vercel, Lovable, localhost).
// OSM's tile policy allows light use like this demo, with the attribution below kept visible:
// https://operations.osmfoundation.org/policies/tiles/
type LeafletModule = typeof import("leaflet");

const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

// Earth-tone pin colours matching the site theme (--primary / --muted-foreground / --card).
const PIN_SELECTED = "#b4532f";
const PIN_DEFAULT = "#7d6a58";
const PIN_STROKE = "#fffaf2";

interface SubangNgoMapProps {
  ngos: readonly SubangNgo[];
  selectedSlug: string | null;
  onSelect: (ngo: SubangNgo) => void;
}

export function SubangNgoMap({ ngos, selectedSlug, onSelect }: SubangNgoMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const leafletRef = useRef<LeafletModule | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markersRef = useRef<CircleMarker[]>([]);
  const onSelectRef = useRef(onSelect);
  const [mapReady, setMapReady] = useState(false);
  const [mapFallback, setMapFallback] = useState(false);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  // Leaflet touches `window` when imported, so load it only in the browser.
  useEffect(() => {
    let cancelled = false;

    Promise.all([import("leaflet"), import("leaflet/dist/leaflet.css")])
      .then(([mod]) => {
        if (cancelled || !containerRef.current || mapRef.current) return;
        const L = ((mod as { default?: LeafletModule }).default ?? mod) as LeafletModule;
        leafletRef.current = L;

        const map = L.map(containerRef.current, {
          center: [SUBANG_JAYA_CENTER.lat, SUBANG_JAYA_CENTER.lng],
          zoom: 13,
          zoomControl: true,
          // Don't hijack page scrolling; zoom with the +/- buttons, pinch or double-click.
          scrollWheelZoom: false,
        });
        L.tileLayer(TILE_URL, {
          maxZoom: 19,
          attribution: TILE_ATTRIBUTION,
        }).addTo(map);

        mapRef.current = map;
        setMapReady(true);
      })
      .catch(() => {
        if (!cancelled) setMapFallback(true);
      });

    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markersRef.current = [];
    };
  }, []);

  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!mapReady || !L || !map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    for (const ngo of ngos) {
      const isSelected = ngo.slug === selectedSlug;
      const label = document.createElement("span");
      label.textContent = `${ngo.name} (${ngo.category})`;

      const marker = L.circleMarker([ngo.lat, ngo.lng], {
        radius: isSelected ? 10 : 7,
        color: PIN_STROKE,
        weight: 2,
        fillColor: isSelected ? PIN_SELECTED : PIN_DEFAULT,
        fillOpacity: 1,
      })
        .bindTooltip(label, { direction: "top", offset: [0, -8] })
        .on("click", () => onSelectRef.current(ngo))
        .addTo(map);

      if (isSelected) marker.bringToFront();
      markersRef.current.push(marker);
    }

    const selected = ngos.find((n) => n.slug === selectedSlug);
    if (selected) {
      map.panTo([selected.lat, selected.lng]);
    }
  }, [mapReady, ngos, selectedSlug]);

  if (mapFallback) {
    // Clean interactive coordinate radar fallback if the map library cannot load
    const minLat = 2.99;
    const maxLat = 3.085;
    const minLng = 101.56;
    const maxLng = 101.615;

    return (
      <div className="relative h-[520px] w-full overflow-hidden rounded-xl border border-border bg-card">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,color-mix(in_oklab,var(--primary)_10%,transparent)_1px,transparent_1px)] [background-size:28px_28px]" />
        <div className="absolute top-4 left-4 z-10 rounded-md border border-border bg-background/90 px-3 py-1.5 text-xs text-muted-foreground backdrop-blur">
          Subang Jaya Coordinate Map · {ngos.length} sample NGOs (demo)
        </div>
        {ngos.map((ngo) => {
          const leftPct = Math.min(92, Math.max(8, ((ngo.lng - minLng) / (maxLng - minLng)) * 100));
          const topPct = Math.min(90, Math.max(10, ((maxLat - ngo.lat) / (maxLat - minLat)) * 100));
          const active = ngo.slug === selectedSlug;
          return (
            <button
              key={ngo.slug}
              type="button"
              onClick={() => onSelect(ngo)}
              style={{ left: `${leftPct}%`, top: `${topPct}%` }}
              className={`group absolute -translate-x-1/2 -translate-y-1/2 transition-transform ${
                active ? "z-20 scale-125" : "z-10 hover:scale-110"
              }`}
              aria-label={`Select ${ngo.name}`}
            >
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-full border-2 border-background shadow-md ${
                  active
                    ? "bg-primary text-primary-foreground shadow-accent"
                    : "bg-secondary text-foreground"
                }`}
              >
                <MapPin className="h-3.5 w-3.5" />
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    // `isolate` keeps Leaflet's internal z-indexes below the sticky navbar.
    // The tile filter softens OSM's bright colours toward the site's earth tones.
    <div className="relative isolate h-[520px] w-full overflow-hidden rounded-xl border border-border bg-card [&_.leaflet-tile-pane]:[filter:grayscale(0.6)_sepia(0.15)_brightness(1.03)]">
      <div ref={containerRef} className="h-full w-full bg-card" />
      {!mapReady && (
        <div className="absolute inset-0 z-[1000] flex items-center justify-center bg-card/85 text-sm text-muted-foreground">
          Loading Subang Jaya map…
        </div>
      )}
    </div>
  );
}
