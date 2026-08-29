const fs = require("fs");

const userFile = "userdata.json";
const ranksFile = "ranks.json";

let users = JSON.parse(fs.readFileSync(userFile, "utf8"));
let ranksObj = JSON.parse(fs.readFileSync(ranksFile, "utf8"));

users.forEach((user) => {
  let winCount = user.roundWins || 0;
  let newRank = "Unranked";
  for (const [rankName, range] of Object.entries(ranksObj)) {
    if (winCount >= range.min && winCount <= range.max) {
      newRank = rankName;
      break;
    }
  }
  if (winCound == 0) {
    newRank = "Unranked";
  }
  user.rank = newRank;
});

fs.writeFileSync(userFile, JSON.stringify(users, null, 2));
console.log("All user ranks recalculated and updated in userdata.json.");
