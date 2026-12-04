import { io } from "socket.io-client";
import { getAccessToken, refreshSession } from "./api";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";

// Created once. It connects only after login (see AuthContext).
export const socket = io(SOCKET_URL, {
  autoConnect: false,
  auth: (callback) => callback({ token: getAccessToken() }),
});

let retriedAuth = false;

socket.on("connect", () => {
  retriedAuth = false;
});

// The access token lasts 15 minutes. If the server says it is no longer valid,
// get a fresh one and try once more.
socket.on("connect_error", async (error) => {
  if (error.message !== "Unauthorized" || retriedAuth) return;

  retriedAuth = true;
  try {
    await refreshSession();
    socket.connect();
  } catch {
    // The session ended, so the user is logged out anyway
  }
});

export function connectSocket() {
  if (!socket.active) socket.connect();
}

export function disconnectSocket() {
  socket.disconnect();
}