const apiBaseUrl = (
  import.meta.env.VITE_SERVER_URL ||
  import.meta.env.VITE_BACKEND_URL ||
  "http://localhost:3000"
).replace(/\/$/, "");

const request = async (path, options = {}) => {
  const response = await fetch(`${apiBaseUrl}/api/maintenance${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || "Unable to check maintenance status.");
  }
  return data;
};

export const getMaintenanceStatus = () => request("");
