import { createServer } from "http";
import { parse } from "url";
import next from "next";
import { Server as SocketIOServer } from "socket.io";
import { v4 as uuidv4 } from "uuid";

const dev = process.env.NODE_ENV !== "production";
const hostname = "localhost";
const port = parseInt(process.env.PORT ?? "3000", 10);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

interface LocationData {
  lat: number;
  lng: number;
  accuracy: number;
  timestamp?: number;
}

interface Session {
  id: string;
  createdAt: number;
  expiresAt: number;
  lastLocation?: LocationData;
}

const sessions = new Map<string, Session>();

// Periodically remove expired sessions
const cleanupInterval = setInterval(() => {
  const now = Date.now();
  for (const [id, session] of sessions) {
    if (session.expiresAt < now) {
      sessions.delete(id);
    }
  }
}, 60_000);

app.prepare().then(() => {
  const httpServer = createServer((req, res) => {
    const parsedUrl = parse(req.url!, true);
    handle(req, res, parsedUrl);
  });

  const io = new SocketIOServer(httpServer, {
    cors: { origin: "*" },
  });

  io.on("connection", (socket) => {
    // Owner creates a new session
    socket.on(
      "create-session",
      (
        { expiryHours }: { expiryHours: number },
        callback: (result: {
          sessionId?: string;
          expiresAt?: number;
          error?: string;
        }) => void
      ) => {
        const id = uuidv4();
        const now = Date.now();
        const session: Session = {
          id,
          createdAt: now,
          expiresAt: now + expiryHours * 60 * 60 * 1000,
        };
        sessions.set(id, session);
        callback({ sessionId: id, expiresAt: session.expiresAt });

        // Notify room when session expires
        setTimeout(() => {
          if (sessions.has(id)) {
            sessions.delete(id);
            io.to(id).emit("session-expired");
          }
        }, expiryHours * 60 * 60 * 1000);
      }
    );

    // Anyone joins a session room to watch
    socket.on(
      "join-session",
      (
        { sessionId }: { sessionId: string },
        callback: (result: {
          success?: boolean;
          lastLocation?: LocationData;
          expiresAt?: number;
          error?: string;
        }) => void
      ) => {
        const session = sessions.get(sessionId);
        if (!session) {
          callback({ error: "Session not found or expired" });
          return;
        }
        if (session.expiresAt < Date.now()) {
          sessions.delete(sessionId);
          callback({ error: "Session expired" });
          return;
        }
        socket.join(sessionId);
        callback({
          success: true,
          lastLocation: session.lastLocation,
          expiresAt: session.expiresAt,
        });
      }
    );

    // Owner sends location updates
    socket.on(
      "location-update",
      ({
        sessionId,
        lat,
        lng,
        accuracy,
        timestamp,
      }: {
        sessionId: string;
        lat: number;
        lng: number;
        accuracy: number;
        timestamp?: number;
      }) => {
        const session = sessions.get(sessionId);
        if (!session || session.expiresAt < Date.now()) return;

        session.lastLocation = { lat, lng, accuracy, timestamp };
        // Join the room so the owner also receives their own broadcasts if needed
        socket.join(sessionId);
        // Broadcast to everyone else in the room
        socket.to(sessionId).emit("location-broadcast", {
          lat,
          lng,
          accuracy,
          timestamp: timestamp ?? Date.now(),
        });
      }
    );
  });

  httpServer
    .once("error", (err) => {
      console.error(err);
      process.exit(1);
    })
    .listen(port, () => {
      console.log(`> Ready on http://${hostname}:${port}`);
    });
});

process.on("SIGTERM", () => {
  clearInterval(cleanupInterval);
  process.exit(0);
});
