import axios from "axios";

const baseURL = import.meta.env.VITE_API_URL || "/api";
const api = axios.create({ baseURL });

// --- token storage (localStorage keeps this example simple; see README for trade-offs)
export const getAccess = () => localStorage.getItem("access");
export const getRefresh = () => localStorage.getItem("refresh");
export const setTokens = (access, refresh) => {
  localStorage.setItem("access", access);
  if (refresh) localStorage.setItem("refresh", refresh);
};
export const clearTokens = () => {
  localStorage.removeItem("access");
  localStorage.removeItem("refresh");
};

// --- attach the access token to every request
api.interceptors.request.use((config) => {
  const token = getAccess();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// --- on 401, refresh once and replay the request
let refreshing = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const isAuthCall = /\/auth\/(login|refresh|register)\//.test(original?.url || "");

    if (error.response?.status === 401 && !original._retry && !isAuthCall && getRefresh()) {
      original._retry = true;
      try {
        // share one refresh call between all requests that failed at the same time
        refreshing =
          refreshing ||
          axios
            .post(`${baseURL}/auth/refresh/`, { refresh: getRefresh() })
            .finally(() => (refreshing = null));
        const { data } = await refreshing;
        setTokens(data.access, data.refresh);
        original.headers.Authorization = `Bearer ${data.access}`;
        return api(original);
      } catch {
        clearTokens();
        window.dispatchEvent(new Event("auth:logout"));
      }
    }
    return Promise.reject(error);
  }
);

export default api;
