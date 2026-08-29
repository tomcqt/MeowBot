import fs from "fs";

let settings = JSON.parse(fs.readFileSync("settings.json", "utf-8"));

const createRoom = await fetch("https://jklm.fun/api/startRoom", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    creatorUserToken: settings.botToken,
    gameId: "bombparty",
    isPublic: true,
    name: `MeowBot 🐱`,
  }),
});
// console.log(await createRoom.text());
const roomData = await createRoom.json();
console.log(roomData);

settings.roomCode = roomData.roomCode;
fs.writeFileSync("settings.json", JSON.stringify(settings, null, 2));

console.log(`Set up new room with code ${roomData.roomCode}!`);
