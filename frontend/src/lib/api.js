import axios from "axios";
import { toast } from "sonner";

export const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || "";
export const API = `${BACKEND_URL}/api`;

export const http = axios.create({ baseURL: API, timeout: 30000 });

export function errMsg(e) {
  const d = e?.response?.data?.detail;
  if (typeof d === "string") return d;
  if (Array.isArray(d)) return d.map((x) => x.msg).join("; ");
  return e?.message || "Ошибка";
}

export async function call(method, url, body, { success, silent } = {}) {
  try {
    const r = await http.request({ method, url, data: body });
    if (success) toast.success(success);
    return r.data;
  } catch (e) {
    if (!silent) toast.error(errMsg(e));
    throw e;
  }
}

export const get = (u) => http.get(u).then((r) => r.data);
