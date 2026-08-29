const { spawn } = require("child_process");

function startProcess(script) {
  let proc = spawn("node", [script], { stdio: "inherit" });

  proc.on("exit", (code) => {
    console.log(`${script} exited with code ${code}. Restarting...`);
    setTimeout(() => startProcess(script), 1000);
  });

  proc.on("error", (err) => {
    console.error(`Failed to start ${script}:`, err);
    setTimeout(() => startProcess(script), 1000);
  });
}

startProcess("index.js");
startProcess("multiRun.js");
startProcess("discordBot.js");
