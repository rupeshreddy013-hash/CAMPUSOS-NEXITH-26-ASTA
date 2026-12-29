/// <reference types="google.maps" />
import React, { useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertTriangle,
  Bus,
  Compass,
  ExternalLink,
  MapPin,
  Navigation,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  AuthMode,
  CampusLocationMarker,
  GroundedPlace,
  PortalRole,
} from '../../types/campus';
import {
  defaultMarkersForCollege,
  runMapsGroundingQuery,
} from '../../lib/aiServices';
import {
  loadTenantMarkers,
  persistTenantMarker,
  removeTenantMarker,
} from '../../lib/firestorePersistence';

interface CampusMapsModuleProps {
  authMode: AuthMode;
  activeRole: PortalRole;
  collegeId: string;
  collegeName: string;
  isSrec?: boolean;
  canManageMarkers?: boolean;
  compactPublic?: boolean;
}

interface RouteDetails {
  distanceMeters: number;
  durationMillis: number;
}

type ComputeRoutesPromise = ReturnType<
  typeof google.maps.routes.Route.computeRoutes
>;

function RouteOverlay({
  origin,
  destination,
  travelMode,
  onSummary,
}: {
  origin: string;
  destination: string;
  travelMode: 'DRIVING' | 'WALKING';
  onSummary: (d: RouteDetails | null, err?: string) => void;
}) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');

  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{ key: string; promise: ComputeRoutesPromise } | null>(null);
  const onSummaryRef = useRef(onSummary);

  useEffect(() => {
    onSummaryRef.current = onSummary;
  });

  const originKey = origin.trim();
  const destKey = destination.trim();

  useEffect(() => {
    if (!originKey || !destKey) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;
      onSummaryRef.current(null);
      return;
    }
    if (!routesLib || !map) return;

    const requestKey = `${originKey}->${destKey}:${travelMode}`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      return;
    }

    let cancelled = false;
    let activePromise: ComputeRoutesPromise;

    if (inFlightRef.current?.key === requestKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;
      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: originKey,
        destination: destKey,
        travelMode,
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      };
      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    activePromise
      .then(({ routes }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) inFlightRef.current = null;
        lastFetchedKeyRef.current = requestKey;
        if (!routes || routes.length === 0) {
          onSummaryRef.current(null, 'No route found between those points.');
          return;
        }
        const primary = routes[0];
        const newPolylines = primary.createPolylines();
        newPolylines.forEach((pl: google.maps.Polyline) => {
          pl.setOptions({ strokeColor: '#7C3AED', strokeWeight: 5 });
          pl.setMap(map);
        });
        polylinesRef.current = newPolylines;
        if (primary.viewport) {
          map.fitBounds(primary.viewport);
        }
        onSummaryRef.current({
          distanceMeters: primary.distanceMeters ?? 0,
          durationMillis: primary.durationMillis ?? 0,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) inFlightRef.current = null;
        lastFetchedKeyRef.current = requestKey;
        const msg = err instanceof Error ? err.message : 'Unable to compute route.';
        if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('OVER_QUERY_LIMIT')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onSummaryRef.current(null, msg);
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, originKey, destKey, travelMode]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}

export function CampusMapsModule({
  authMode,
  activeRole,
  collegeId,
  collegeName,
  isSrec = false,
  canManageMarkers = false,
  compactPublic = false,
}: CampusMapsModuleProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const [markers, setMarkers] = useState<CampusLocationMarker[]>(() =>
    defaultMarkersForCollege(collegeId, isSrec)
  );
  const [selectedMarker, setSelectedMarker] = useState<CampusLocationMarker | null>(null);

  // Route planner state
  const [origin, setOrigin] = useState(
    isSrec ? 'Tirupati Railway Station, Andhra Pradesh' : ''
  );
  const [destination, setDestination] = useState(
    isSrec ? 'Sree Rama Engineering College, Karakambadi Road, Tirupati' : collegeName
  );
  const [appliedRoute, setAppliedRoute] = useState<{ o: string; d: string; m: 'DRIVING' | 'WALKING' } | null>(null);
  const [travelMode, setTravelMode] = useState<'DRIVING' | 'WALKING'>('DRIVING');
  const [routeSummary, setRouteSummary] = useState<RouteDetails | null>(null);
  const [routeError, setRouteError] = useState('');

  // Add marker form (Admin/Transport)
  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState<CampusLocationMarker['category']>('Transport Stop');
  const [newLat, setNewLat] = useState(isSrec ? '13.642' : '17.39');
  const [newLng, setNewLng] = useState(isSrec ? '79.442' : '78.49');
  const [newDesc, setNewDesc] = useState('');

  // Google Maps Grounding state
  const [groundQuery, setGroundQuery] = useState('Hospitals, hostels, banks, and bus stands');
  const [manualLocation, setManualLocation] = useState(
    isSrec ? 'Tirupati, Andhra Pradesh' : 'Hyderabad, Telangana'
  );
  const [geoCoords, setGeoCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [groundLoading, setGroundLoading] = useState(false);
  const [groundError, setGroundError] = useState('');
  const [groundResult, setGroundResult] = useState<{
    reply: string;
    places: GroundedPlace[];
    verifiedAt: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    loadTenantMarkers(authMode, collegeId, isSrec).then((loaded) => {
      if (active) setMarkers(loaded);
    });
    return () => {
      active = false;
    };
  }, [authMode, collegeId, isSrec]);

  const primaryCenter = markers[0]
    ? { lat: markers[0].lat, lng: markers[0].lng }
    : isSrec
      ? { lat: 13.6512, lng: 79.4547 }
      : { lat: 17.385, lng: 78.4867 };

  const handleAddMarker = (e: React.FormEvent) => {
    e.preventDefault();
    const lat = Number(newLat);
    const lng = Number(newLng);
    if (!newName.trim() || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
    const item: CampusLocationMarker = {
      id: `loc_${Date.now()}`,
      collegeId,
      name: newName.trim(),
      category: newCat,
      lat,
      lng,
      description: newDesc.trim() || `${newCat} added by ${activeRole}.`,
    };
    const next = [...markers, item];
    setMarkers(next);
    void persistTenantMarker(authMode, item);
    setNewName('');
    setNewDesc('');
  };

  const handleDeleteMarker = (id: string) => {
    const next = markers.filter((m) => m.id !== id);
    setMarkers(next);
    void removeTenantMarker(authMode, collegeId, id);
    if (selectedMarker?.id === id) setSelectedMarker(null);
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setGroundError('Browser geolocation is unavailable. Enter a city or address manually.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setGroundError('');
      },
      () => {
        setGroundError('Location permission denied. Using your manual location text instead.');
      }
    );
  };

  const handleGroundSearch = async (e?: React.FormEvent, presetQ?: string) => {
    if (e) e.preventDefault();
    const q = (presetQ || groundQuery).trim();
    if (!q || groundLoading) return;
    if (presetQ) setGroundQuery(presetQ);
    setGroundError('');
    setGroundLoading(true);
    try {
      const res = await runMapsGroundingQuery({
        query: q,
        locationLabel: geoCoords ? undefined : manualLocation,
        latitude: geoCoords?.lat,
        longitude: geoCoords?.lng,
        authMode,
        role: activeRole,
      });
      setGroundResult({
        reply: res.reply,
        places: res.places,
        verifiedAt: res.verifiedAt,
      });
    } catch (err) {
      setGroundError(
        err instanceof Error ? err.message : 'Unable to fetch grounded Google Maps places.'
      );
    } finally {
      setGroundLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Honest GPS Disclaimer (Transport safety / anti-fake requirement) */}
      {!compactPublic && (
        <div className="flex flex-wrap items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          <Bus className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <strong>Live GPS Tracking Unavailable:</strong> Connect an authorized vehicle GPS hardware feed to display moving buses in real time. Routes, stops, distances, and travel ETAs below use real Google Maps Platform routing — no simulated GPS locations are shown.
          </div>
        </div>
      )}

      {/* Interactive Map + Route Planner */}
      <div className="campus-card-glow overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-card)] p-4">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[#A855F7]" />
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              Interactive Campus Map &amp; Route Planner — {collegeName}
            </h3>
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">
            {markers.length} saved campus locations
          </span>
        </div>

        {/* Route controls */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setRouteError('');
            setAppliedRoute({ o: origin, d: destination, m: travelMode });
          }}
          className="grid gap-2.5 border-b border-[var(--border-card)] bg-[var(--bg-surface-elevated)] p-3 sm:grid-cols-12"
        >
          <input
            value={origin}
            onChange={(e) => setOrigin(e.target.value)}
            placeholder="Starting point (e.g. Railway Station / City)"
            className="campus-input sm:col-span-4 px-3 py-2 text-xs"
          />
          <input
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="Destination campus or stop"
            className="campus-input sm:col-span-4 px-3 py-2 text-xs"
          />
          <select
            value={travelMode}
            onChange={(e) => setTravelMode(e.target.value as 'DRIVING' | 'WALKING')}
            className="campus-input sm:col-span-2 px-2 py-2 text-xs"
          >
            <option value="DRIVING">Driving</option>
            <option value="WALKING">Walking</option>
          </select>
          <button
            type="submit"
            className="campus-btn-primary sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-bold"
          >
            <Navigation className="h-3.5 w-3.5" /> Directions
          </button>
        </form>

        {(routeSummary || routeError) && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-card)] bg-[#080D1C] px-4 py-2 text-xs">
            {routeSummary ? (
              <span className="font-semibold text-emerald-300">
                Route Distance: {(routeSummary.distanceMeters / 1000).toFixed(2)} km · Estimated Time:{' '}
                {Math.max(1, Math.round(routeSummary.durationMillis / 60000))} mins ({travelMode})
              </span>
            ) : (
              <span className="text-rose-300">{routeError}</span>
            )}
          </div>
        )}

        {/* Map Canvas */}
        <div className={compactPublic ? 'h-[360px] w-full' : 'h-[440px] w-full'}>
          {!apiKey ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 bg-[#080D1C] p-6 text-center text-xs text-slate-300">
              <AlertTriangle className="h-6 w-6 text-amber-400" />
              <div className="font-bold text-white">Google Maps Key Not Loaded</div>
              <p className="max-w-md text-slate-400">
                Configure <code>VITE_GOOGLE_MAPS_API_KEY</code> in the environment and restart the app to render interactive maps and routes.
              </p>
            </div>
          ) : (
            <APIProvider apiKey={apiKey} language="en" region="IN">
              <GoogleMap
                defaultCenter={primaryCenter}
                defaultZoom={isSrec ? 13 : 12}
                mapId="DEMO_MAP_ID"
                gestureHandling="greedy"
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                style={{ width: '100%', height: '100%' }}
              >
                {markers.map((m) => (
                  <AdvancedMarker
                    key={m.id}
                    position={{ lat: m.lat, lng: m.lng }}
                    title={m.name}
                    onClick={() => setSelectedMarker(m)}
                  >
                    <Pin
                      background={m.category === 'Campus' ? '#7C3AED' : m.category === 'Transport Stop' ? '#2563EB' : '#10B981'}
                      borderColor="#ffffff"
                      glyphColor="#ffffff"
                    />
                  </AdvancedMarker>
                ))}

                {selectedMarker && (
                  <InfoWindow
                    position={{ lat: selectedMarker.lat, lng: selectedMarker.lng }}
                    onCloseClick={() => setSelectedMarker(null)}
                  >
                    <div className="max-w-xs p-1 text-slate-900">
                      <div className="text-[10px] font-bold uppercase text-purple-700">
                        {selectedMarker.category}
                      </div>
                      <div className="text-xs font-bold">{selectedMarker.name}</div>
                      <p className="mt-1 text-[11px] text-slate-600">{selectedMarker.description}</p>
                      <button
                        onClick={() => {
                          setDestination(`${selectedMarker.lat},${selectedMarker.lng}`);
                          setAppliedRoute({
                            o: origin || `${primaryCenter.lat},${primaryCenter.lng}`,
                            d: `${selectedMarker.lat},${selectedMarker.lng}`,
                            m: travelMode,
                          });
                        }}
                        className="mt-1.5 text-[11px] font-semibold text-blue-700 underline"
                      >
                        Route to this location
                      </button>
                    </div>
                  </InfoWindow>
                )}

                {appliedRoute && (
                  <RouteOverlay
                    origin={appliedRoute.o}
                    destination={appliedRoute.d}
                    travelMode={appliedRoute.m}
                    onSummary={(d, err) => {
                      setRouteSummary(d);
                      setRouteError(err || '');
                    }}
                  />
                )}
              </GoogleMap>
            </APIProvider>
          )}
        </div>
      </div>

      {/* Admin / Transport Marker Manager */}
      {canManageMarkers && !compactPublic && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="campus-card p-5 lg:col-span-5 space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <Plus className="h-4 w-4 text-[#A855F7]" /> Add Campus / Stop Marker
            </h3>
            <form onSubmit={handleAddMarker} className="space-y-2.5">
              <input
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Location name (e.g. Exam Center Block B)"
                className="campus-input w-full px-3 py-2 text-xs"
              />
              <select
                value={newCat}
                onChange={(e) => setNewCat(e.target.value as CampusLocationMarker['category'])}
                className="campus-input w-full px-3 py-2 text-xs"
              >
                {['Campus', 'Building', 'Library', 'Hostel', 'Transport Stop', 'Exam Center', 'Placement Venue', 'Hospital', 'Bank / ATM'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input required value={newLat} onChange={(e) => setNewLat(e.target.value)} placeholder="Latitude" className="campus-input px-3 py-2 font-mono-num text-xs" />
                <input required value={newLng} onChange={(e) => setNewLng(e.target.value)} placeholder="Longitude" className="campus-input px-3 py-2 font-mono-num text-xs" />
              </div>
              <input
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Short description / pickup timing"
                className="campus-input w-full px-3 py-2 text-xs"
              />
              <button type="submit" className="campus-btn-primary w-full rounded-xl py-2 text-xs font-bold">
                Save Marker
              </button>
            </form>
          </div>

          <div className="campus-card p-5 lg:col-span-7 space-y-2.5">
            <h3 className="text-sm font-bold">Managed Locations ({markers.length})</h3>
            <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
              {markers.map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-surface-elevated)] p-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold truncate">{m.name}</div>
                    <div className="text-[11px] text-[var(--text-muted)] truncate">
                      {m.category} · {m.lat.toFixed(4)}, {m.lng.toFixed(4)}
                    </div>
                  </div>
                  <button
                    onClick={() => handleDeleteMarker(m.id)}
                    className="rounded-lg p-1.5 text-rose-300 hover:bg-rose-500/15"
                    aria-label={`Remove ${m.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Google Maps Grounding: Nearby Places Assistant */}
      <div className="campus-card p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-400">
              <Compass className="h-4 w-4" /> Google Maps Grounding
            </div>
            <h3 className="mt-1 text-base font-bold text-[var(--text-primary)]">
              Find Nearby Verified Places &amp; Travel Guidance
            </h3>
          </div>
          <button
            onClick={handleUseMyLocation}
            className="campus-btn-secondary rounded-lg px-3 py-1.5 text-[11px] font-semibold"
          >
            {geoCoords ? 'Using Browser Location ✓' : 'Use My Location (Optional)'}
          </button>
        </div>

        <form onSubmit={(e) => void handleGroundSearch(e)} className="grid gap-2.5 sm:grid-cols-12">
          <input
            value={groundQuery}
            onChange={(e) => setGroundQuery(e.target.value)}
            placeholder="e.g. Student hostels, hospitals, ATMs, libraries, railway station..."
            className="campus-input sm:col-span-6 px-3.5 py-2 text-xs"
          />
          <input
            value={manualLocation}
            onChange={(e) => {
              setManualLocation(e.target.value);
              setGeoCoords(null);
            }}
            placeholder="City or area (manual fallback)"
            className="campus-input sm:col-span-4 px-3.5 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={groundLoading}
            className="campus-btn-primary sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-bold disabled:opacity-60"
          >
            <Search className="h-3.5 w-3.5" /> {groundLoading ? 'Finding...' : 'Search'}
          </button>
        </form>

        <div className="flex flex-wrap gap-1.5">
          {[
            'Emergency hospitals and pharmacies',
            'Student hostels and PGs',
            'Banks and ATMs',
            'Railway stations and bus stands',
            'Bookstores and stationery shops',
            'Auditoria and placement venues',
          ].map((preset) => (
            <button
              key={preset}
              onClick={() => void handleGroundSearch(undefined, preset)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)] hover:border-sky-400 hover:text-white"
            >
              {preset}
            </button>
          ))}
        </div>

        {groundError && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200">
            {groundError}
          </div>
        )}

        {groundResult && (
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] p-4 lg:col-span-7 text-xs">
              <div className="prose prose-invert prose-sm max-w-none prose-p:my-1 prose-ul:my-1">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{groundResult.reply}</ReactMarkdown>
              </div>
              <div className="mt-2 font-mono-num text-[10px] text-[var(--text-muted)]">
                Grounded via Google Maps · {new Date(groundResult.verifiedAt).toLocaleString()}
              </div>
            </div>
            <div className="space-y-2 lg:col-span-5">
              <div className="text-xs font-bold">Verified Google Maps Links ({groundResult.places.length})</div>
              {groundResult.places.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  No direct place URLs returned. Try a more specific locality.
                </p>
              ) : (
                groundResult.places.map((p) => (
                  <a
                    key={p.url}
                    href={p.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-elevated)] p-3 text-xs hover:border-sky-400/60"
                  >
                    <div className="flex items-start justify-between gap-2 font-semibold text-white">
                      <span>{p.name}</span>
                      <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" />
                    </div>
                    {p.reviewSnippets && p.reviewSnippets.length > 0 && (
                      <p className="mt-1 text-[11px] text-[var(--text-muted)] line-clamp-2">
                        &ldquo;{p.reviewSnippets[0]}&rdquo;
                      </p>
                    )}
                  </a>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
