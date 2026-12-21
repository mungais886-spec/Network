const API_BASE_URL =
  import.meta.env.VITE_API_URL1 || "http://localhost:3000/api";

export const API_ORIGIN = new URL(API_BASE_URL).origin;

export async function apiRequest(path, options = {}) {
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...options.headers,
  };

  if (options.body && !isFormData) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: "include",
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(
      data.message || "Something went wrong. Please try again."
    );

    error.status = response.status;
    error.code = data.code;
    error.errors = data.errors;

    throw error;
  }

  return data;
}