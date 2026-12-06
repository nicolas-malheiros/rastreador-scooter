import { useCallback, useEffect, useState } from 'react';

// Relatórios do Traccar para um intervalo: /api/reports/summary, /trips e /stops.
// Viagem: startTime, endTime, distance (m), duration (ms), maxSpeed (nós), startAddress,
// endAddress, startLat/Lon, endLat/Lon. Parada: startTime, endTime, duration (ms), address,
// latitude, longitude. Resumo: distance (m), maxSpeed, engineHours (ms).

const fetchReport = async (path, query, signal) => {
  const response = await fetch(`/api/reports/${path}?${query}`, {
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!response.ok) throw new Error(response.statusText || String(response.status));
  const data = await response.json();
  return Array.isArray(data) ? data : [];
};

const initialState = { loading: true, error: null, summary: null, trips: [], stops: [] };

const useDayReport = (deviceId, from, to, { stops: withStops = true, refreshMs = 0 } = {}) => {
  const [state, setState] = useState(initialState);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!deviceId || !from || !to) {
      setState({ ...initialState, loading: false });
      return undefined;
    }
    const controller = new AbortController();
    const { signal } = controller;
    let timer;

    const load = async (silent) => {
      if (!silent) setState((previous) => ({ ...previous, loading: true, error: null }));
      const query = new URLSearchParams({ deviceId, from, to }).toString();
      const [summaryResult, tripsResult, stopsResult] = await Promise.allSettled([
        fetchReport('summary', query, signal),
        fetchReport('trips', query, signal),
        withStops ? fetchReport('stops', query, signal) : Promise.resolve([]),
      ]);
      if (signal.aborted) return;
      const failed = [summaryResult, tripsResult, stopsResult].every(
        (result) => result.status === 'rejected',
      );
      const value = (result) => (result.status === 'fulfilled' ? result.value : []);
      const summaries = value(summaryResult);
      setState({
        loading: false,
        error: failed ? tripsResult.reason?.message || 'error' : null,
        summary:
          summaries.find((it) => String(it.deviceId) === String(deviceId)) || summaries[0] || null,
        trips: value(tripsResult),
        stops: value(stopsResult),
      });
    };

    load(false).catch(() => {});
    if (refreshMs > 0) {
      timer = setInterval(() => load(true).catch(() => {}), refreshMs);
    }
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [deviceId, from, to, withStops, refreshMs, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  return { ...state, reload };
};

export const totalMovingTime = (trips) =>
  trips.reduce((sum, trip) => sum + (Number(trip.duration) || 0), 0);

export const totalDistance = (summary, trips) => {
  if (summary && summary.distance != null) return Number(summary.distance) || 0;
  return trips.reduce((sum, trip) => sum + (Number(trip.distance) || 0), 0);
};

export default useDayReport;
