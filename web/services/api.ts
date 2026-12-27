import { getToken } from "firebase/app-check";
import { appCheck, auth } from "../firebase";

const configuredApiBase = import.meta.env.VITE_API_BASE || "http://127.0.0.1:8000";

export const API_BASE = configuredApiBase.replace(/\/$/, "");

export const apiUrl = (path: string) => {
  if (
    !path.startsWith("/") ||
    path.startsWith("//") ||
    path.split("?")[0].split("/").some((part) => part === "." || part === "..")
  ) {
    throw new Error("Authenticated API requests must use a safe backend-relative path.");
  }

  return `${API_BASE}${path}`;
};

export const authenticatedFetch = async (
  path: string,
  init: RequestInit = {},
): Promise<Response> => {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Sign in to continue.");
  }

  const idToken = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${idToken}`);

  if (appCheck) {
    const appCheckToken = await getToken(appCheck);
    headers.set("X-Firebase-AppCheck", appCheckToken.token);
  }

  return fetch(apiUrl(path), {
    ...init,
    headers,
  });
};

export const fetchAuthenticatedBlob = async (
  path: string,
  signal?: AbortSignal,
): Promise<Blob> => {
  const response = await authenticatedFetch(path, { signal });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `Asset request failed with HTTP ${response.status}${detail ? `: ${detail.slice(0, 200)}` : ""}`,
    );
  }

  return response.blob();
};
