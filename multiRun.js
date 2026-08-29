const WebSocket = require("ws");
const { spawn } = require("child_process");

const PORT = 6900; // Change if needed
const wsServer = new WebSocket.Server({ port: PORT });

console.log(`WebSocket server listening on ws://localhost:${PORT}`);

let totalBots = 0;

wsServer.on("connection", (ws) => {
  console.log("Client connected");
  ws.on("message", (message) => {
    try {
      const data = JSON.parse(message);
      const { room, username, type } = data;
      if (room && username) {
        console.log(
          `Starting index.js with room: ${room}, username: ${username}`
        );
        totalBots++;
        const child = spawn("node", ["index.js", room, username, type], {
          stdio: "inherit",
        });
        child.on("exit", (code, signal) => {
          console.log(`index.js exited with code ${code} and signal ${signal}`);
          totalBots--;
          console.log("There are %s bots running.", totalBots);
        });
        console.log("There are %s bots running.", totalBots);
      } else {
        console.log("Invalid data received:", data);
      }
    } catch (err) {
      console.error("Error parsing message:", err);
    }
  });
  ws.on("close", () => {
    console.log("Client disconnected");
  });
});
