import { useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";

import { SUBANG_JAYA_CENTER, type SubangNgo } from "@/data/subang-ngos";

interface GoogleMapsLike {
  Map: new (
    el: HTMLElement,
    opts: {
      center: { lat: number; lng: number };
      zoom: number;
      clickableIcons: boolean;
      disableDefaultUI: boolean;
      zoomControl: boolean;
      styles: Array<Record<string, unknown>>;
    },
  ) => { panTo: (pos: { lat: number; lng: number }) => void; setZoom: (z: number) => void };
  Marker: new (opts: {
    position: { lat: number; lng: number };
    map: unknown;
    title: string;
    icon?: {
      path: number;
      scale: number;
      fillColor: string;
      fillOpacity: number;
      strokeColor: string;
      strokeWeight: number;
    };
  }) => {
    setMap: (map: unknown) => void;
    addListener: (event: string, fn: () => void) => void;
  };
  SymbolPath: { CIRCLE: number };
}

declare global {
  interface Window {
    google?: { maps?: GoogleMapsLike };
    __hulurInitGoogleMaps?: () => void;
    gm_authFailure?: () => void;
  }
}

const DARK_MAP_STYLES: Array<Record<string, unknown>> = [
  { elementType: "geometry", stylers: [{ color: "#11151d" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#8c96a8" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#0b0e14" }] },
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#1d2432" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#273347" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#0c121e" }] },
];

interface SubangNgoMapProps {
  ngos: readonly SubangNgo[];
  selectedSlug: string | null;
  onSelect: (ngo: SubangNgo) => void;
}

export function SubangNgoMap({ ngos, selectedSlug, onSelect }: SubangNgoMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<InstanceType<GoogleMapsLike["Map"]> | null>(null);
  const markersRef = useRef<Array<InstanceType<GoogleMapsLike["Marker"]>>>([]);
  const [mapReady, setMapReady] = useState(false);
  const [mapFallback, setMapFallback] = useState(false);

  useEffect(() => {
    // Prefer our own Google Maps key (works on any domain we allow, e.g. Vercel).
    // Fall back to Lovable's connector key, which Google only accepts on Lovable domains.
    const ownKey = import.meta.env["VITE_GOOGLE_MAPS_API_KEY"];
    const apiKey = ownKey || import.meta.env["VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY"];
    // The tracking channel belongs to Lovable's key only.
    const trackingId = ownKey ? "" : (import.meta.env["VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_TRACKING_ID"] ?? "");

    if (!apiKey) {
      setMapFallback(true);
      return;
    }

    window.gm_authFailure = () => {
      setMapFallback(true);
    };

    const initMap = () => {
      const maps = window.google?.maps;
      if (!maps || !containerRef.current) return;
      if (!mapRef.current) {
        mapRef.current = new maps.Map(containerRef.current, {
          center: SUBANG_JAYA_CENTER,
          zoom: 13,
          clickableIcons: false,
          disableDefaultUI: true,
          zoomControl: true,
          styles: DARK_MAP_STYLES,
        });
      }
      setMapReady(true);
    };

    if (window.google?.maps?.Map) {
      initMap();
      return;
    }

    window.__hulurInitGoogleMaps = initMap;
    const existingScript = document.getElementById("hulur-google-maps-js");
    if (!existingScript) {
      const script = document.createElement("script");
      script.id = "hulur-google-maps-js";
      script.async = true;
      script.defer = true;
      const channelParam = trackingId ? `&channel=${encodeURIComponent(trackingId)}` : "";
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&loading=async&callback=__hulurInitGoogleMaps${channelParam}`;
      script.onerror = () => setMapFallback(true);
      document.head.appendChild(script);
    }
  }, []);

  useEffect(() => {
    const maps = window.google?.maps;
    const map = mapRef.current;
    if (!mapReady || !maps || !map) return;

    markersRef.current.forEach((m) => m.setMap(null));
    markersRef.current = [];

    for (const ngo of ngos) {
      const isSelected = ngo.slug === selectedSlug;
      const marker = new maps.Marker({
        position: { lat: ngo.lat, lng: ngo.lng },
        map,
        title: `${ngo.name} (${ngo.category})`,
        icon: {
          path: maps.SymbolPath.CIRCLE,
          scale: isSelected ? 10 : 7,
          fillColor: isSelected ? "#3b82f6" : "#94a3b8",
          fillOpacity: 1,
          strokeColor: "#0b0e14",
          strokeWeight: 2,
        },
      });
      marker.addListener("click", () => onSelect(ngo));
      markersRef.current.push(marker);
    }

    const selected = ngos.find((n) => n.slug === selectedSlug);
    if (selected) {
      map.panTo({ lat: selected.lat, lng: selected.lng });
    }
  }, [mapReady, ngos, selectedSlug, onSelect]);

  if (mapFallback) {
    // Clean interactive coordinate radar fallback if Maps key cannot load on current origin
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
                  active ? "bg-primary text-primary-foreground shadow-accent" : "bg-secondary text-foreground"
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
    <div className="relative h-[520px] w-full overflow-hidden rounded-xl border border-border bg-card">
      <div ref={containerRef} className="h-full w-full" />
      {!mapReady && (
        <div className="absolute inset-0 flex items-center justify-center bg-card/85 text-sm text-muted-foreground">
          Loading Subang Jaya map…
        </div>
      )}
    </div>
  );
}