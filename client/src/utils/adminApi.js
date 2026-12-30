const apiBaseUrl = (
  import.meta.env.VITE_SERVER_URL ||
  import.meta.env.VITE_BACKEND_URL ||
  "http://localhost:3000"
).replace(/\/$/, "");

const request = async (path, options = {}) => {
  const response = await fetch(`${apiBaseUrl}/api/admin${path}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || "Unable to complete the request.");
    error.status = response.status;
    throw error;
  }
  return data;
};

export const loginAdmin = (password) =>
  request("/login", {
    method: "POST",
    body: JSON.stringify({ password }),
  });

export const logoutAdmin = () => request("/logout", { method: "POST" });

export const getAdminOverview = () => request("/overview");

export const setMaintenanceMode = (enabled) =>
  request("/maintenance", {
    method: "PATCH",
    body: JSON.stringify({ enabled }),
  });
