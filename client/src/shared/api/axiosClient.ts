import axios, { AxiosError, type InternalAxiosRequestConfig, type Method } from "axios";

export interface Envelope<T> {
  message: string;
  data: T;
}

export interface User {
  _id: string;
  name: string;
  email: string;
}

export interface Session {
  user: User;
  accessToken: string;
}

const client = axios.create({ baseURL: import.meta.env.VITE_API_URL ?? "/api", withCredentials: true });

// the access token stays in memory only; the refresh cookie is not readable by scripts
let accessToken = "";
let onSignedOut = () => {};
let refreshing: Promise<Session> | null = null;

export const setAccessToken = (token: string) => { accessToken = token; };
export const setSignedOutHandler = (handler: () => void) => { onSignedOut = handler; };

/** Gets a new access token. Calls made at the same moment share one request. */
export function refreshSession() {
  refreshing ??= client.post<Envelope<Session>>("/auth/refresh")
    .then(({ data }) => {
      accessToken = data.data.accessToken;
      return data.data;
    })
    .finally(() => { refreshing = null; });
  return refreshing;
}

client.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

client.interceptors.response.use(undefined, async (error: AxiosError<{ message?: string }>) => {
  const config = error.config as (InternalAxiosRequestConfig & { retried?: boolean }) | undefined;
  if (error.response?.status === 401 && config && !config.retried && !config.url?.startsWith("/auth/")) {
    config.retried = true;
    try {
      await refreshSession();
    } catch {
      onSignedOut();
      throw new Error("Please sign in again.");
    }
    return client(config);
  }
  throw new Error(error.response?.data?.message ?? "Cannot reach the server.");
});

/** Reads data from the API. */
export async function get<T>(url: string, params?: object) {
  const { data } = await client.get<Envelope<T>>(url, { params });
  return data.data;
}

/** Changes something and returns the server's answer, including its message. */
export async function send<T = null>(method: Method, url: string, body?: object) {
  const { data } = await client.request<Envelope<T>>({ method, url, data: body });
  return data;
}
