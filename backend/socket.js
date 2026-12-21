const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const User = require("./models/User");

let io = null;

function initSocket(httpServer, allowedOrigins) {
  io = new Server(httpServer, {
    cors: { origin: allowedOrigins, credentials: true },
  });

  // Only logged-in users can connect
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (typeof token !== "string") throw new Error("Missing token");

      const payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET, {
        algorithms: ["HS256"],
      });

      const user = await User.findById(payload.id).select("_id passwordChangedAt");
      if (!user) throw new Error("User not found");

      const changedAt = user.passwordChangedAt
        ? Math.floor(user.passwordChangedAt.getTime() / 1000)
        : 0;
      if (payload.iat < changedAt) throw new Error("Password was changed");

      socket.data.userId = user._id.toString();
      next();
    } catch {
      next(new Error("Unauthorized"));
    }
  });

  // Each user gets a private room. Clients cannot join rooms themselves.
  io.on("connection", (socket) => {
    socket.join(`user:${socket.data.userId}`);
  });

  return io;
}

function emitToUser(userId, event, payload) {
  if (io) io.to(`user:${userId}`).emit(event, payload);
}

function disconnectUser(userId) {
  if (io) io.in(`user:${userId}`).disconnectSockets(true);
}

module.exports = { initSocket, emitToUser, disconnectUser };