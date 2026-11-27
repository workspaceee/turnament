import { useCallback, useEffect, useRef, useState } from "react";
import { BACKEND_URL, get, errMsg } from "./api";

// ---- single shared WebSocket with auto-reconnect
const listeners = new Set();
let socket = null;
let retry = 0;
let status = "connecting";
const statusListeners = new Set();

function setStatus(s) {
  status = s;
  statusListeners.forEach((f) => f(s));
}

function connect() {
  if (socket && (socket.readyState === 0 || socket.readyState === 1)) return;
  const url = (BACKEND_URL || window.location.origin).replace(/^http/, "ws") + "/api/ws";
  try {
    socket = new WebSocket(url);
  } catch (e) {
    setStatus("offline");
    return setTimeout(connect, 3000);
  }
  socket.onopen = () => {
    retry = 0;
    setStatus("online");
  };
  socket.onmessage = (ev) => {
    try {
      const msg = JSON.parse(ev.data);
      listeners.forEach((f) => f(msg));
    } catch (_) {}
  };
  socket.onclose = () => {
    setStatus("offline");
    retry = Math.min(retry + 1, 6);
    setTimeout(connect, 500 * 2 ** retry);
  };
  socket.onerror = () => {
    try { socket.close(); } catch (_) {}
  };
  // keepalive
}
setInterval(() => {
  if (socket && socket.readyState === 1) {
    try { socket.send("ping"); } catch (_) {}
  }
}, 20000);

export function useLive(handler) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    connect();
    const f = (m) => ref.current(m);
    listeners.add(f);
    return () => listeners.delete(f);
  }, []);
}

export function useWsStatus() {
  const [s, setS] = useState(status);
  useEffect(() => {
    connect();
    statusListeners.add(setS);
    return () => statusListeners.delete(setS);
  }, []);
  return s;
}

/** Fetch + auto-refetch when a matching live event arrives (and slow polling as safety net). */
export function useApi(path, { types = [], filter, poll = 15000 } = {}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const timer = useRef(null);
  const load = useCallback(async () => {
    if (!path) return;
    try {
      const d = await get(path);
      setData(d);
      setError(null);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, [path]);
  useEffect(() => {
    setLoading(true);
    load();
    if (!poll) return;
    const iv = setInterval(load, poll);
    return () => clearInterval(iv);
  }, [load, poll]);
  useLive((msg) => {
    if (!types.includes(msg.type)) return;
    if (filter && !filter(msg)) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(load, 120);
  });
  return { data, setData, error, loading, reload: load };
}
