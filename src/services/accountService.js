import api, { setAccessToken } from "./api";
import { socket } from "./socket";

export async function updateProfile(name) {
  const { data } = await api.patch("/users/me", { name });
  return data.user;
}

// Signs the account out of every other device. This device gets a fresh
// session in the reply, so the person stays logged in here.
export async function changePassword(currentPassword, newPassword) {
  const { data } = await api.post("/auth/change-password", {
    currentPassword,
    newPassword,
  });
  setAccessToken(data.accessToken);
  socket.disconnect().connect(); // reconnect with the new token
  return data.user;
}

// proof is { password } for password accounts, or { credential } (a fresh
// Google ID token) for accounts that only use Google
export async function deleteAccount(proof) {
  await api.post("/users/me/delete", { confirmation: "DELETE", ...proof });
}
