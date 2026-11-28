"use client";

import { Car, MapPin, Minus, Plus, RotateCcw } from "lucide-react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CITY_BOUNDARIES } from "@/lib/city-boundaries";
import { VEHICLES } from "@/lib/fleet";
import {
  CITIES_BY_ID,
  CITY_REGIONS,
  getCityVisitCounts,
  type CityId,
  type MockUser,
} from "@/lib/mock-users";
import { cn } from "@/lib/utils";

const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";
const INITIAL_CENTER: [number, number] = [12, 20];
const INITIAL_ZOOM = 0.25;

function visitTier(count: number): 0 | 1 | 2 | 3 {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count <= 3) return 2;
  return 3;
}

export function CityVisitMap({ user }: { user: MockUser }) {
  const counts = useMemo(() => getCityVisitCounts(user), [user]);

  const defaultCity = useMemo<CityId>(() => {
    const sorted = (Object.entries(counts) as [CityId, number][]).sort((a, b) => b[1] - a[1]);
    return sorted[0]?.[1] > 0 ? sorted[0][0] : "munich";
  }, [counts]);

  const [selectedCity, setSelectedCity] = useState<CityId>(defaultCity);
  const [zoom, setZoom] = useState(INITIAL_ZOOM);
  const [mapReady, setMapReady] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);

  const pointsGeoJson = useMemo<GeoJSON.FeatureCollection<GeoJSON.Point>>(() => {
    return {
      type: "FeatureCollection",
      features: CITY_REGIONS.map((city) => {
        const count = counts[city.id] ?? 0;
        return {
          type: "Feature",
          properties: {
            id: city.id,
            name: city.name,
            count,
            tier: visitTier(count),
            selected: selectedCity === city.id ? 1 : 0,
          },
          geometry: {
            type: "Point",
            coordinates: city.coords,
          },
        };
      }),
    };
  }, [counts, selectedCity]);

  const limitsGeoJson = useMemo<GeoJSON.FeatureCollection<GeoJSON.Polygon>>(() => {
    return {
      type: "FeatureCollection",
      features: CITY_REGIONS.map((city) => {
        const count = counts[city.id] ?? 0;
        const geo = CITY_BOUNDARIES[city.id];
        return {
          type: "Feature",
          properties: {
            id: city.id,
            name: city.name,
            count,
            tier: visitTier(count),
            selected: selectedCity === city.id ? 1 : 0,
          },
          geometry: {
            type: "Polygon",
            coordinates: [[...geo.limits, geo.limits[0]]],
          },
        };
      }),
    };
  }, [counts, selectedCity]);

  const districtsGeoJson = useMemo<GeoJSON.FeatureCollection<GeoJSON.LineString>>(() => {
    return {
      type: "FeatureCollection",
      features: CITY_REGIONS.flatMap((city) => {
        const count = counts[city.id] ?? 0;
        const geo = CITY_BOUNDARIES[city.id];
        return geo.districts.map((coords) => ({
          type: "Feature" as const,
          properties: {
            id: city.id,
            tier: visitTier(count),
          },
          geometry: {
            type: "LineString" as const,
            coordinates: coords,
          },
        }));
      }),
    };
  }, [counts]);

  // Keep latest GeoJSON in refs for initial map load
  const pointsRef = useRef(pointsGeoJson);
  const limitsRef = useRef(limitsGeoJson);
  const districtsRef = useRef(districtsGeoJson);
  useEffect(() => {
    pointsRef.current = pointsGeoJson;
    limitsRef.current = limitsGeoJson;
    districtsRef.current = districtsGeoJson;
  }, [pointsGeoJson, limitsGeoJson, districtsGeoJson]);

  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container) return;

    maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");

    const map = new maplibregl.Map({
      container,
      style: STYLE_URL,
      center: INITIAL_CENTER,
      zoom: INITIAL_ZOOM,
      minZoom: 0,
      maxZoom: 15,
      attributionControl: false,
      pitchWithRotate: false,
      dragRotate: false,
    });

    mapRef.current = map;

    map.on("zoom", () => {
      setZoom(Number(map.getZoom().toFixed(1)));
    });

    map.on("load", () => {
      map.addSource("cities-limits", {
        type: "geojson",
        data: limitsRef.current,
      });

      map.addSource("cities-districts", {
        type: "geojson",
        data: districtsRef.current,
      });

      map.addSource("cities-points", {
        type: "geojson",
        data: pointsRef.current,
      });

      // Radial gradient-like glow above visited cities (visible even when zoomed out)
      map.addLayer({
        id: "cities-glow",
        type: "circle",
        source: "cities-points",
        filter: [">", ["get", "tier"], 0],
        paint: {
          "circle-color": "#ff5f00",
          "circle-blur": 0.9,
          "circle-radius": ["match", ["get", "tier"], 1, 15, 2, 21, 3, 28, 0],
          "circle-opacity": ["match", ["get", "tier"], 1, 0.28, 2, 0.46, 3, 0.68, 0],
        },
      });

      // City limit polygon fill & border when zoomed in
      map.addLayer({
        id: "cities-limits-fill",
        type: "fill",
        source: "cities-limits",
        minzoom: 6,
        paint: {
          "fill-color": ["case", [">", ["get", "tier"], 0], "#ff5f00", "#8b9298"],
          "fill-opacity": ["match", ["get", "tier"], 0, 0.08, 1, 0.14, 2, 0.24, 3, 0.36, 0.1],
        },
      });

      map.addLayer({
        id: "cities-limits-line",
        type: "line",
        source: "cities-limits",
        minzoom: 6,
        paint: {
          "line-color": [
            "case",
            ["==", ["get", "selected"], 1],
            "#17150f",
            [">", ["get", "tier"], 0],
            "#ff5f00",
            "#6b6860",
          ],
          "line-width": ["case", ["==", ["get", "selected"], 1], 2.2, 1.4],
          "line-dasharray": [2, 1.5],
        },
      });

      map.addLayer({
        id: "cities-districts-line",
        type: "line",
        source: "cities-districts",
        minzoom: 9,
        paint: {
          "line-color": ["case", [">", ["get", "tier"], 0], "#ff5f00", "#6b6860"],
          "line-opacity": 0.45,
          "line-width": 1,
          "line-dasharray": [1.5, 2],
        },
      });

      // Crisp city marker dot
      map.addLayer({
        id: "cities-dot",
        type: "circle",
        source: "cities-points",
        paint: {
          "circle-color": ["case", [">", ["get", "tier"], 0], "#ff5f00", "#7e858b"],
          "circle-radius": [
            "case",
            ["==", ["get", "selected"], 1],
            6,
            [">", ["get", "tier"], 0],
            4.5,
            3,
          ],
          "circle-stroke-color": ["case", ["==", ["get", "selected"], 1], "#17150f", "#ffffff"],
          "circle-stroke-width": ["case", ["==", ["get", "selected"], 1], 2.2, 1.4],
        },
      });

      // Generous invisible hit target for clicking/tapping cities
      map.addLayer({
        id: "cities-hit",
        type: "circle",
        source: "cities-points",
        paint: {
          "circle-radius": 14,
          "circle-opacity": 0,
        },
      });

      map.on("click", "cities-hit", (e: maplibregl.MapLayerMouseEvent) => {
        const id = e.features?.[0]?.properties?.id as CityId | undefined;
        if (id && CITIES_BY_ID[id]) {
          setSelectedCity(id);
        }
      });

      map.on("mouseenter", "cities-hit", () => {
        map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", "cities-hit", () => {
        map.getCanvas().style.cursor = "";
      });

      setMapReady(true);
    });

    return () => {
      setMapReady(false);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update GeoJSON sources when selectedCity or user changes
  useEffect(() => {
    if (!mapReady || !mapRef.current) return;
    const pts = mapRef.current.getSource("cities-points") as maplibregl.GeoJSONSource | undefined;
    const lms = mapRef.current.getSource("cities-limits") as maplibregl.GeoJSONSource | undefined;
    const dst = mapRef.current.getSource("cities-districts") as maplibregl.GeoJSONSource | undefined;
    pts?.setData(pointsGeoJson);
    lms?.setData(limitsGeoJson);
    dst?.setData(districtsGeoJson);
  }, [mapReady, pointsGeoJson, limitsGeoJson, districtsGeoJson]);

  const focusCity = useCallback((cityId: CityId) => {
    setSelectedCity(cityId);
    const city = CITIES_BY_ID[cityId];
    if (!city || !mapRef.current) return;
    mapRef.current.flyTo({
      center: city.coords,
      zoom: Math.max(mapRef.current.getZoom(), 9.5),
      duration: 850,
    });
  }, []);

  const resetView = useCallback(() => {
    mapRef.current?.flyTo({
      center: INITIAL_CENTER,
      zoom: INITIAL_ZOOM,
      duration: 700,
    });
  }, []);

  const activeCity = CITIES_BY_ID[selectedCity];
  const activeCount = counts[selectedCity] ?? 0;
  const activeRentals = useMemo(
    () => user.rentals.filter((r) => r.cityId === selectedCity),
    [user.rentals, selectedCity],
  );

  const visitedCities = useMemo(
    () =>
      CITY_REGIONS.filter((c) => (counts[c.id] ?? 0) > 0).sort(
        (a, b) => (counts[b.id] ?? 0) - (counts[a.id] ?? 0),
      ),
    [counts],
  );

  return (
    <div className="space-y-4">
      {/* Header + Legend */}
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-ink">
            World map
          </h2>
          <p className="text-[13px] text-graphite">
            Zoom in for city limits, districts &amp; names
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-graphite tnum" aria-label="Visit frequency legend">
          <span>0</span>
          <span className="size-3 rounded-[4px] border border-hairline bg-[#dfe4e7]" title="0 trips" />
          <span
            className="size-3 rounded-[4px] border border-signal/30"
            style={{ background: "radial-gradient(circle, rgba(255,95,0,0.34) 0%, rgba(255,95,0,0.08) 100%)" }}
            title="1 trip"
          />
          <span
            className="size-3 rounded-[4px] border border-signal/55"
            style={{ background: "radial-gradient(circle, rgba(255,95,0,0.62) 0%, rgba(255,95,0,0.22) 100%)" }}
            title="2–3 trips"
          />
          <span
            className="size-3 rounded-[4px] border border-signal"
            style={{ background: "radial-gradient(circle, rgba(255,95,0,0.92) 0%, rgba(255,95,0,0.42) 100%)" }}
            title="4+ trips"
          />
          <span>4+</span>
        </div>
      </div>

      {/* MapLibre GL World Map */}
      <div className="relative overflow-hidden rounded-[20px] border border-hairline bg-[#f2f3f0]">
        <div
          ref={mapContainerRef}
          className="h-[260px] w-full"
          aria-label={`Interactive world map for ${user.name}`}
        />

        {/* Zoom Controls Overlay */}
        <div className="absolute right-2.5 bottom-2.5 z-10 flex items-center gap-1 rounded-full bg-sheet/92 p-1 ring-1 ring-hairline backdrop-blur-sm">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut({ duration: 250 })}
            disabled={zoom <= 0.1}
            aria-label="Zoom out"
            className="flex size-7 items-center justify-center rounded-full text-ink transition-colors hover:bg-studio disabled:opacity-35"
          >
            <Minus className="size-3.5" />
          </button>
          <span className="min-w-[34px] text-center text-[11px] font-medium text-graphite tnum">
            {zoom.toFixed(1)}×
          </span>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn({ duration: 250 })}
            disabled={zoom >= 15}
            aria-label="Zoom in"
            className="flex size-7 items-center justify-center rounded-full text-ink transition-colors hover:bg-studio disabled:opacity-35"
          >
            <Plus className="size-3.5" />
          </button>
          {zoom > 0.5 && (
            <button
              type="button"
              onClick={resetView}
              aria-label="Reset map zoom"
              className="flex size-7 items-center justify-center rounded-full text-graphite transition-colors hover:bg-studio hover:text-ink"
            >
              <RotateCcw className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Quick jump chips for visited cities */}
      {visitedCities.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
          {visitedCities.map((city) => {
            const count = counts[city.id] ?? 0;
            const active = selectedCity === city.id;
            return (
              <button
                key={city.id}
                type="button"
                onClick={() => focusCity(city.id)}
                className={cn(
                  "shrink-0 rounded-full px-3 py-1 text-[12px] font-medium transition-colors tnum",
                  active
                    ? "bg-ink text-white"
                    : "bg-studio text-ink ring-1 ring-hairline hover:bg-secondary",
                )}
              >
                {city.name} · {count}
              </button>
            );
          })}
        </div>
      )}

      {/* Selected City Details */}
      <AnimatePresence mode="wait">
        <motion.div
          key={selectedCity}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18 }}
          className="rounded-[20px] border border-hairline bg-white p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "flex size-8 items-center justify-center rounded-full",
                  activeCount > 0 ? "bg-signal/12 text-signal-ink" : "bg-secondary text-graphite",
                )}
              >
                <MapPin className="size-4" />
              </span>
              <div>
                <p className="font-display text-[17px] font-semibold leading-tight text-ink">
                  {activeCity.name}
                </p>
                <p className="text-[12px] text-graphite">{activeCity.country}</p>
              </div>
            </div>

            <span
              className={cn(
                "rounded-full px-3 py-1 text-[12px] font-medium tnum",
                activeCount > 0 ? "bg-signal/12 text-signal-ink" : "bg-secondary text-graphite",
              )}
            >
              {activeCount} {activeCount === 1 ? "rental" : "rentals"}
            </span>
          </div>

          {activeRentals.length > 0 ? (
            <ul className="mt-3 divide-y divide-hairline/70">
              {activeRentals.map((rental) => {
                const vehicle = VEHICLES[rental.vehicleId];
                return (
                  <li key={rental.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-medium text-ink">{rental.tripTitle}</p>
                      <p className="flex items-center gap-1.5 text-[12px] text-graphite">
                        <Car className="size-3.5 shrink-0" />
                        <span>{vehicle?.name ?? rental.vehicleId}</span>
                      </p>
                    </div>
                    <div className="shrink-0 text-right tnum">
                      <p className="text-[12px] font-medium text-ink">{rental.durationLabel}</p>
                      <p className="text-[11px] text-graphite">{rental.dateLabel}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-3 text-[13px] text-graphite">
              No rentals in {activeCity.name} yet.
            </p>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
