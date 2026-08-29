const WebSocket = require('ws');
const fs = require('fs');
const { createCatBotClient } = require('./catbotSocket');
const fetch = require('node-fetch');
const FormData = require('form-data');
// qwergle is cool and this is qwergles favourite number
async function uploadBase64ToCatbox(base64, filename = 'image.jpg') {
  const form = new FormData();
  form.append('reqtype', 'fileupload');
  form.append('fileToUpload', Buffer.from(base64, 'base64'), filename);

  const res = await fetch('https://catbox.moe/user/api.php', {
    method: 'POST',
    body: form,
  });
  const url = await res.text();
  return url.trim();
}

function safeTestRegex(regex, testStr, timeoutMs = 100) {
  return new Promise((resolve, reject) => {
    let finished = false;
    const worker = setTimeout(() => {
      if (!finished) {
        finished = true;
        reject(new Error('Regex operation timed out'));
      }
    }, timeoutMs);

    try {
      const result = regex.test(testStr);
      if (!finished) {
        finished = true;
        clearTimeout(worker);
        resolve(result);
      }
    } catch (err) {
      if (!finished) {
        finished = true;
        clearTimeout(worker);
        reject(err);
      }
    }
  });
}

// if (process.argv[4] == "start") {
//   let settings = JSON.parse(fs.readFileSync("settings.json", "utf-8"));
//   const createRoom = await fetch("https://jklm.fun/api/startRoom", {
//     method: "POST",
//     headers: {
//       "Content-Type": "application/json",
//     },
//     body: JSON.stringify({
//       creatorUserToken: settings.botToken,
//       gameId: "bombparty",
//       isPublic: false,
//       name: `🐱 MeowBot [EN]`,
//     }),
//   });
//   // console.log(await createRoom.text());
//   const roomData = await createRoom.json();
//   settings.roomURL = roomData.url;
//   settings.roomCode = roomData.roomCode;
//   fs.writeFileSync("settings.json", JSON.stringify(settings));
//   console.log("Successfully wrote data!");
// }

let alphabet = {
  a: 10,
  b: 10,
  c: 10,
  d: 10,
  e: 10,
  f: 10,
  g: 10,
  h: 10,
  i: 10,
  j: 10,
  k: 10,
  l: 10,
  m: 10,
  n: 10,
  o: 10,
  p: 10,
  q: 10,
  r: 10,
  s: 10,
  t: 10,
  u: 10,
  v: 10,
  w: 10,
  x: 10,
  y: 10,
  z: 10,
};

const extraMod = process.argv.length >= 4 ? process.argv[3] : null;

function getRandomPort(min = 1024, max = 65535) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

let port1 = 4200;
let port2 = 4201;

if (process.argv.length >= 3) {
  // randomize the ports
  port1 = getRandomPort();
  port2 = getRandomPort();
}

const wss = new WebSocket.Server({ port: port1 });

const settings = JSON.parse(fs.readFileSync('settings.json', 'utf-8'));

// const room_name = settings.roomName;

let bot_username = settings.botUser,
  bot_picture = settings.botPFP;

if (process.argv.length >= 3) {
  // check if the user has any custom settings
  const settingsData = JSON.parse(fs.readFileSync('usersettings.json'));
  if (settingsData[extraMod]) {
    const userSettings = settingsData[extraMod];
    bot_username = userSettings.name;
    bot_picture = userSettings.pfp;
  }
}

const send_join_leave_messages = settings.sendWelcomeMessages;

let message_connection = null;
let game_connection = null;

let round_players = [];
let round_eliminated = [];

let lobbyCreatorJoined = false;

let roomUrl = '';

const code =
  process.argv.length >= 3
    ? process.argv[2].toUpperCase()
    : settings.roomCode.toUpperCase();

// get the room url and start the bot
(async () => {
  console.log('sending request...');
  const response = await fetch('https://jklm.fun/api/joinRoom', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ roomCode: code }),
  });
  const data = await response.json();
  console.log(data);
  roomUrl = data.url;

  // Place code that depends on roomUrl here
  // For example:
  const stuff = createCatBotClient({
    roomURL: process.argv.length == 5 ? process.argv[4] : roomUrl,
    roomCode: code,
    userToken: settings.botToken,
    nickname: bot_username,
    picture: bot_picture,
    localBotUrl: 'ws://localhost:' + port1,
    localGameUrl: 'ws://localhost:' + port2,
  });

  console.log('continued running code');
})();

let connected_before = false;

const version = 'v' + fs.readFileSync('version.txt', 'utf-8').trim();
const botVersion = 'MeowBot ' + version;

wss.on('connection', function connection(ws) {
  console.log('A new client connected!');

  message_connection = ws;

  ws.on('message', async function incoming(message) {
    let output = await handleMessage(message);
    if (output) {
      console.log('Received: %s', message);
      console.log('Sending: %s', output);
      if (Array.isArray(output)) {
        console.log();
        output.forEach((msg) => {
          if (msg === '' || msg === null) {
            return;
          }
          if (JSON.parse(msg).type !== 'send_raw') {
            ws.send(msg);
          } else {
            if (game_connection.readyState === 1) {
              game_connection.send(msg);
            }
          }
        });
      } else {
        if (output !== undefined) {
          ws.send(output);
        }
      }
    }
  });

  ws.on('close', function () {
    console.log('Client disconnected');
  });
});

console.log('Message websocket server is running on ws://localhost:' + port1);

// run another websocket server for game connection
const gameWss = new WebSocket.Server({ port: port2 });
gameWss.on('connection', function connection(ws) {
  console.log('A new game client connected!');

  game_connection = ws;

  ws.on('message', async function incoming(message) {
    if (JSON.parse(message).type === 'connected') {
      console.log('connected');
      message_connection.send(
        JSON.stringify({
          type: 'send_message',
          message:
            '⁡\nHello, world!\nRunning MeowBot ' +
            version +
            (connected_before ? '\nReconnection successful!' : ''),
        }),
      );
      connected_before = true;
    }
    let output = await handleMessage(message);
    console.log('Recieved: %s', message);
    console.log('Sending: %s', output);
    if (Array.isArray(output)) {
      output.forEach((msg) => {
        message_connection.send(msg);
      });
    } else {
      if (output !== undefined) {
        message_connection.send(output);
      }
    }
  });

  ws.on('close', function () {
    console.log('Game client disconnected');
  });
});

// discord websocket support
const https = require('https');
const { URL } = require('url');

function sendDiscordMessage(
  webhookUrl,
  content,
  username = bot_username,
  picture = 'https://i.pinimg.com/236x/9d/20/5f/9d205f349477d2f9fc164bb17e1926ba.jpg',
) {
  const message = {
    content: content,
    username: username,
    avatar_url: picture,
  };
  const url = new URL(webhookUrl);

  const options = {
    hostname: url.hostname,
    path: url.pathname + url.search,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(JSON.stringify(message)),
    },
  };

  const req = https.request(options, (res) => {
    let data = '';
    res.on('data', (chunk) => {
      data += chunk;
    });
    res.on('end', () => {
      console.log(`Response: ${res.statusCode} ${res.statusMessage}`);
      if (data) console.log('Body:', data);
    });
  });

  req.on('error', (error) => {
    console.error('Error sending webhook:', error);
  });

  req.write(JSON.stringify(message));
  req.end();
}

const discordURL = settings.webhookURL;

console.log('Game websocket server is running on ws://localhost:' + port2);

// set up before restarting!
let currentUsers = [];
let currentPrompt = '';
let currentPlayerId = -1;

// word filter settings
const promptsToFilter = ['nigg'];
const promptsToIgnore = ['snigg'];

let validLinkCodes = [];

// definitions oh boy
const customAnswers = JSON.parse(fs.readFileSync('definitions.json', 'utf-8'));

async function fetchDefinitionFromCustom(word) {
  word = word.trim().toLowerCase();
  if (customAnswers[word]) {
    return customAnswers[word];
  }
  return null;
}

async function fetchWiktionaryDefinition(word) {
  try {
    const url = `https://en.wiktionary.org/w/api.php?action=query&prop=extracts&format=json&explaintext=1&titles=${encodeURIComponent(
      word,
    )}`;
    const res = await fetch(url);
    if (!res.ok) {
      console.log(`Wiktionary: No match for "${word}"`);
      return null;
    }

    const data = await res.json();
    const page = Object.values(data.query.pages)[0];
    const extract = page.extract?.trim();

    if (!extract || extract.length < 20) {
      console.log(`Wiktionary: No useful content for "${word}"`);
      return null;
    }

    const lines = extract.split('\n');

    let inEnglish = false;
    const englishLines = [];

    for (const line of lines) {
      if (line.trim() === '== English ==') {
        inEnglish = true;
        continue;
      }
      if (inEnglish && /^==\s[^=]+?\s==/.test(line)) {
        break;
      }
      if (inEnglish) {
        englishLines.push(line);
      }
    }

    if (englishLines.length === 0) {
      console.log(`Wiktionary: No English section for "${word}"`);
      return null;
    }

    const posPriority = [
      'Noun',
      'Verb',
      'Adjective',
      'Adverb',
      'Proper noun',
      'Interjection',
    ];
    let currentPOS = null;

    for (let i = 0; i < englishLines.length; i++) {
      const line = englishLines[i].trim();

      const match = line.match(/^===\s*(.+?)\s*===/);
      if (match) {
        const heading = match[1];
        if (posPriority.includes(heading)) {
          currentPOS = heading;
        } else {
          currentPOS = null; // non-definition section
        }
        continue;
      }

      if (!currentPOS) continue;

      if (line.toLowerCase().includes('alternative letter-case form of'))
        continue;

      if (
        line.length > 2 &&
        !line.startsWith('===') &&
        !line.startsWith('====') &&
        !line.toLowerCase().startsWith(word.toLowerCase())
      ) {
        let cleaned = line.trim();

        cleaned = cleaned.replace(/\s+/g, ' ').toLowerCase();

        if (cleaned.endsWith('.')) {
          cleaned = cleaned.slice(0, -1);
        }

        return cleaned.length > 500 ? cleaned.slice(0, 500) + '...' : cleaned;
      }
    }

    console.log(
      `Wiktionary: No usable definitions in English section for "${word}"`,
    );
    return null;
  } catch (err) {
    console.error('Wiktionary error:', err);
    return null;
  }
}

async function fetchDictionaryApiDefinition(word) {
  try {
    const url = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(
      word,
    )}`;
    const res = await fetch(url);
    if (!res.ok) {
      console.log(`DictionaryAPI: No match for "${word}"`);
      return null;
    }
    const data = await res.json();
    const def = data[0]?.meanings?.[0]?.definitions?.[0]?.definition;
    if (!def) {
      console.log(`DictionaryAPI: Empty result for "${word}"`);
      return null;
    }

    let cleaned = def.trim().toLowerCase();
    if (cleaned.endsWith('.')) {
      cleaned = cleaned.slice(0, -1);
    }
    return cleaned.length > 500 ? cleaned.slice(0, 500) + '...' : cleaned;
  } catch (err) {
    console.error('DictionaryAPI error:', err);
    return null;
  }
}

// custom > wiktionary > choppedapi
async function fetchDefinition(word) {
  word = word.trim().toLowerCase();
  if (!word) return null;

  const fromCustom = await fetchDefinitionFromCustom(word);
  if (fromCustom) return word + ': ' + fromCustom;

  const fromWiktionary = await fetchWiktionaryDefinition(word);
  if (fromWiktionary) return word + ': ' + fromWiktionary;

  const fromDictAPI = await fetchDictionaryApiDefinition(word);
  if (fromDictAPI) return word + ': ' + fromDictAPI;

  return null;
}

// do the filter checks
function checkForFilter(word) {
  const lowerWord = word.toLowerCase();
  const hasFiltered = promptsToFilter.some((filter) =>
    lowerWord.includes(filter),
  );
  const hasIgnore = promptsToIgnore.some((ignore) =>
    lowerWord.includes(ignore),
  );
  return hasFiltered && !hasIgnore;
}

// turn a username and auth into a user string
function userString(name, auth) {
  if (auth) {
    return `linked@${auth.service}:${auth.username}`;
  } else {
    return name;
  }
}

// handle the ranks system
function handlePrestige(username) {
  const fs = require('fs');
  const userFile = 'userdata.json';
  const ranksFile = 'ranks.json';

  if (!username.startsWith('linked@')) {
    return; // only process linked accounts
  }

  // Read user data and ranks
  let users = JSON.parse(fs.readFileSync(userFile, 'utf8'));
  let ranksObj = JSON.parse(fs.readFileSync(ranksFile, 'utf8'));

  // Find the winner, resolving alias if needed
  let user = resolveAlias(users, username);
  if (!user) return;

  // Find the new rank based on win count
  let winCount = user.roundWins || 0;
  let newRank = 'Unranked';
  for (const [rankName, range] of Object.entries(ranksObj)) {
    if (winCount >= range.min && winCount <= range.max) {
      newRank = rankName;
      break;
    }
  }

  // If rank changed, update and announce
  if (user.rank !== newRank) {
    const oldRank = user.rank || 'Unranked';
    user.rank = newRank;
    fs.writeFileSync(userFile, JSON.stringify(users, null, 2));
    if (message_connection) {
      message_connection.send(
        JSON.stringify({
          type: 'send_message',
          message: `${username} has been promoted from ${oldRank} to ${newRank}!`,
        }),
      );
    }
  }
}

class MeowTokens {
  constructor() {
    this.filePath = 'userdata.json';
    this.fs = require('fs');
  }

  _loadUsers() {
    return JSON.parse(this.fs.readFileSync(this.filePath, 'utf8'));
  }

  _saveUsers(users) {
    this.fs.writeFileSync(this.filePath, JSON.stringify(users, null, 2));
  }

  _findUser(users, username) {
    // Optionally, use resolveAlias if you want to support aliases
    return users.find((u) => u.name === username);
  }

  give(username, amount) {
    const users = this._loadUsers();
    const user = this._findUser(users, username);
    if (!user) return false;
    if (typeof user.money !== 'number') user.money = 0;
    user.money += amount;
    this._saveUsers(users);
    return true;
  }

  take(username, amount) {
    const users = this._loadUsers();
    const user = this._findUser(users, username);
    if (!user) return false;
    if (typeof user.money !== 'number') user.money = 0;
    user.money = Math.max(0, user.money - amount);
    this._saveUsers(users);
    return true;
  }

  amount(username) {
    const users = this._loadUsers();
    const user = this._findUser(users, username);
    if (!user) return 0;
    return typeof user.money === 'number' ? user.money : 0;
  }
}
const tokens = new MeowTokens();

// generate rule data to send
function generateRuleData(rules, message) {
  return [
    JSON.stringify({
      type: 'send_raw',
      data: ['setRulesLocked', false],
    }),
    JSON.stringify({
      type: 'send_raw',
      data: ['setRules', rules],
    }),
    JSON.stringify({
      type: 'send_raw',
      data: ['setRulesLocked', true],
    }),
    JSON.stringify({
      type: 'send_message',
      message: message,
    }),
  ];
}

// user data checker
function checkUserData(username, userid) {
  const filePath = 'userdata.json';
  const fileData = fs.readFileSync(filePath, 'utf8');
  const users = JSON.parse(fileData);

  // Use alias if present
  let user = resolveAlias(users, username);

  if (users.length > 0) {
    if (user) {
      return true;
    } else {
      // add new user to userdata.json
      users.push({ name: username });
      fs.writeFileSync(filePath, JSON.stringify(users, null, 2));
      console.log('New user added:', username);
      return false;
    }
  } else {
    // if userdata.json is empty, add the new user
    fs.writeFileSync(filePath, JSON.stringify([{ name: username }], null, 2));
    console.log('New user added:', username);
    return false;
  }
}

// useful!
function splitMessageByWord(message, maxLen = 512) {
  const words = message.split(' ');
  const chunks = [];
  let current = '';

  for (const word of words) {
    // If adding the next word would exceed the limit, push current and start new
    if ((current + (current ? ' ' : '') + word).length > maxLen) {
      if (current) chunks.push(current);
      current = word;
    } else {
      current += (current ? ' ' : '') + word;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}
// not anymore
// function splitMessageByWord(message, maxLen = 512) {
//   return [message];
// }

// sort the db
function sortWordsDatabase() {
  const fs = require('fs');
  const filePath = 'words.txt';
  if (fs.existsSync(filePath)) {
    let words = fs
      .readFileSync(filePath, 'utf8')
      .split(/\r?\n/)
      .filter(Boolean);
    words = words.map((w) => w.trim()).filter(Boolean);
    words.sort(); // Alphabetical sort
    fs.writeFileSync(filePath, words.join('\n'));
    console.log('words.txt sorted alphabetically.');
  }
}

// linked accounts!
function resolveAlias(users, username) {
  let user = users.find((u) => u.name === username);
  if (user && user.alias) {
    // If alias exists, find the user with the alias name
    let aliasUser = users.find((u) => u.name === user.alias);
    if (aliasUser) return aliasUser;
  }
  return user;
}

// hangman game
class Hangman {
  constructor() {
    this.word = '';
    this.guesses = [];
    this.maxAttempts = 10;
    this.attemptsLeft = this.maxAttempts;
    this.status = 'ongoing'; // ongoing, won, lost
  }
  getRandomWord() {
    const fs = require('fs');
    const words = fs
      .readFileSync('words.txt', 'utf8')
      .split(/\r?\n/)
      .filter(Boolean);
    return words[Math.floor(Math.random() * words.length)];
  }
  startNewGame(word) {
    this.word = word.toLowerCase();
    this.guesses = ['-', "'"];
    this.attemptsLeft = this.maxAttempts;
    this.status = 'ongoing';
  }
  isWordGuessed() {
    return this.word
      .split('')
      .every((letter) => this.guesses.includes(letter.toLowerCase()));
  }
  makeGuess(letter) {
    letter = letter.toLowerCase();
    if (this.guesses.includes(letter) || this.status !== 'ongoing') {
      return false; // Invalid guess
    }
    this.guesses.push(letter);
    if (!this.word.includes(letter)) {
      this.attemptsLeft--;
    }
    if (this.attemptsLeft <= 0) {
      this.status = 'lost';
    } else if (this.isWordGuessed()) {
      this.status = 'won';
    }
    return true; // Valid guess
  }
  isAnswerCorrect(guess) {
    return guess.toLowerCase() === this.word.toLowerCase();
  }
  setAnswer(word) {
    this.status = 'ongoing';
    if (this.isAnswerCorrect(word)) {
      this.status = 'won';
    } else {
      this.attemptsLeft--;
    }
    if (this.attemptsLeft <= 0) {
      this.status = 'lost';
    }
  }
  renderWord() {
    return this.word
      .split('')
      .map((letter) =>
        this.guesses.includes(letter) ? letter.toUpperCase() : '_',
      )
      .join('');
  }
  invalidLetters() {
    return this.guesses
      .filter((letter) => letter !== '-' && letter !== "'")
      .filter((letter) => !this.word.includes(letter))
      .join(', ')
      .toUpperCase();
  }
  gameMessageStarted() {
    return [
      JSON.stringify({
        type: 'send_message',
        message: '⁡\nHangman game started!',
      }),
      JSON.stringify({
        type: 'send_message',
        message: this.gameMessageOngoing(),
      }),
    ];
  }
  gameMessageOngoing() {
    return (
      '⁡\n' +
      'Hangman\n' +
      this.renderWord() +
      `\nAttempts left: ${
        this.attemptsLeft
      }\nInvalid letters: ${this.invalidLetters()}`
    );
  }
  gameMessageLost() {
    return (
      '⁡\n' +
      `You lost! The word was: ${this.word.toUpperCase()}\n` +
      'Better luck next time!'
    );
  }
  gameMessageWon(username) {
    const users = JSON.parse(fs.readFileSync('userdata.json'));
    let user = resolveAlias(users, username);
    tokens.give(user.name, 3);
    return (
      '⁡\n' +
      `${username} has won the game!\n` +
      `You guessed the word: ${this.word.toUpperCase()}\n` +
      'Congratulations!'
    );
  }
  gameMessage(username) {
    if (this.status === 'ongoing') {
      return this.gameMessageOngoing();
    } else if (this.status === 'won') {
      return this.gameMessageWon(username);
    } else if (this.status === 'lost') {
      return this.gameMessageLost();
    }
    return 'No game in progress.';
  }
  isGameOver() {
    return this.status === 'won' || this.status === 'lost';
  }
}

let hangman = null;

class TicTacToe {
  constructor(username1, username2) {
    this.board = Array(9).fill(-1); // -1 for empty, 0 for X, 1 for O
    this.currentPlayer = Math.round(Math.random()); // X starts, 0 for X, 1 for O
    this.winner = null;
    this.players = [username1, username2];
    this.playerJoined = false;
  }
  makeMove(index) {
    // indexes are 1-3 and A-C, so convert them to 0-8 (e.g. 1A -> 0, 3C -> 8)
    if (typeof index === 'string') {
      const col = parseInt(index[0]) - 1; // 1-3 to 0-2
      const row = index[1].toUpperCase().charCodeAt(0) - 'A'.charCodeAt(0); // A-C to 0-2
      index = row * 3 + col; // Convert to 0-8
    }
    if (this.winner || this.board[index] !== -1) {
      return false; // Invalid move
    }
    this.board[index] = this.currentPlayer;
    this.checkWinner();
  }
  checkWinner() {
    // check through the board for a winner
    const winningCombinations = [
      [0, 1, 2], // Row 1
      [3, 4, 5], // Row 2
      [6, 7, 8], // Row 3
      [0, 3, 6], // Column A
      [1, 4, 7], // Column B
      [2, 5, 8], // Column C
      [0, 4, 8], // Diagonal \
      [2, 4, 6], // Diagonal /
    ];
    for (const combination of winningCombinations) {
      if (
        this.board[combination[0]] !== -1 &&
        this.board[combination[0]] === this.board[combination[1]] &&
        this.board[combination[1]] === this.board[combination[2]]
      ) {
        this.winner = this.players[this.board[combination[0]]];
        const users = JSON.parse(fs.readFileSync('userdata.json'));
        let user = resolveAlias(users, this.winner);
        tokens.give(user.name, 3);
        return;
      }
    }
    // Check for a draw
    if (!this.board.includes(-1)) {
      this.winner = false; // draw
    } else {
      // Switch player
      this.currentPlayer = 1 - this.currentPlayer;
    }
  }
  renderBoard() {
    // board example:
    // Tic Tac Toe
    // [_][0][_] username2 is up.
    // [X][_][_] Use /move to make
    // [_][_][X] your move!
    // username1 (X) vs. username2 (0)
    let boardStr = '⁡\n';
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        const index = i * 3 + j;
        if (this.board[index] === -1) {
          boardStr += '[_]';
        } else {
          boardStr += `[${this.board[index] === 0 ? 'X' : '0'}]`;
        }
        if (j == 2) {
          if (i == 0) {
            boardStr += ' Tic Tac Toe\n';
          } else if (i == 1) {
            if (this.winner === null) {
              boardStr += ` ${this.players[this.currentPlayer]} is up!\n`;
            } else if (this.winner === false) {
              boardStr += ' The game is over.\n';
            } else {
              boardStr += ` The game is over.\n`;
            }
          } else if (i == 2) {
            if (this.winner === null) {
              boardStr += ' Use /move [1-3][A-C] to play.\n';
            } else {
              boardStr += ' Good game!\n';
            }
          }
        }
      }
    }
    if (this.winner !== null) {
      if (this.winner === false) {
        boardStr += "It's a draw!";
      } else {
        boardStr += `${this.winner} wins!`;
      }
    } else {
      boardStr += `${this.players[0]} (X) vs. ${this.players[1]} (0)`;
    }
    return boardStr;
  }
}

let tictactoe = [];
// games are going to be stored in an array so that multiple games can be played at once.

let leaveConfirm = 0;

const commandPrefixes = ['/', '.', '!', '?', '$'];

let streak = 0;

const rankValues = {
  0: [],
  1: ['Mod'],
  2: ['Admin'],
  3: ['Owner'],
  4: ['VIP'],
  5: ['VIP', 'Mod'],
  6: ['VIP', 'Admin'],
  7: ['VIP', 'Owner'],
  8: ['Donator'],
  9: ['Donator', 'Mod'],
  10: ['Donator', 'Admin'],
  11: ['Donator', 'Owner'],
  12: ['VIP', 'Donator'],
  13: ['VIP', 'Donator', 'Mod'],
  14: ['VIP', 'Donator', 'Admin'],
  15: ['VIP', 'Donator', 'Owner'],
};
// saved as 0-15
// +4 for vip
// +8 for donator
// manually add +1, +2, or +3 for mod, admin, and owner
function generateRanks(value) {
  if (!value) return ''; // make sure we dont crash it lmao
  const ranks = rankValues[value];
  let output = '';
  ranks.forEach((i) => {
    output += `[${i}] `;
  });
  return output.trim();
}

let promptCommandDelays = {};

async function handleMessage(message) {
  try {
    const data = JSON.parse(message);
    if (data.type === 'user_join') {
      // user join
      // const image = await uploadBase64ToCatbox(data.picture);
      sendDiscordMessage(
        'https://discord.com/api/webhooks/1386335109891751946/o8cnv8ge3nGUynJ_Wp2AV_27nT1gsPVbOEfnsbTYAbTrtBtAz2QiYLCtuZ_N0qaix7w-',
        `${data.name} has joined.`,
        'Chat Linking',
        // image
      );

      currentUsers.push(data.name);
      console.log(currentUsers);
      const fs = require('fs');

      // --- BEGIN MOD CHECK LOGIC ---
      let isMod = false;
      let mods = [];
      mods = JSON.parse(fs.readFileSync('mods.json')).usernames;
      if (extraMod !== null) {
        mods.push(extraMod);
      }
      try {
        if (data.auth && mods.includes(data.auth)) {
          isMod = true;
        }
      } catch (e) {}
      // --- END MOD CHECK LOGIC ---

      const banUsers = JSON.parse(fs.readFileSync('bans.json', 'utf-8')).users;
      if (banUsers.includes(data.auth)) {
        return [
          JSON.stringify({
            type: 'ban',
            id: data.id,
            status: true,
          }),
          JSON.stringify({
            type: 'send_message',
            message: `User ${data.name} was banned for being on the autoban list!`,
          }),
        ];
      }

      if (data.auth == extraMod && !lobbyCreatorJoined) {
        lobbyCreatorJoined = true;
        return [
          JSON.stringify({
            type: 'room_privacy',
            private: false,
          }),
          JSON.stringify({
            type: 'send_message',
            message:
              '\n' +
              `Hello, ${data.name}! 👋\n` +
              'Welcome to your new MeowBot lobby! ✨\n' +
              "You will be automatically given moderator when you join, so don't worry. 💞\n" +
              'Have a nice time! 😸',
          }),
          JSON.stringify({
            type: 'send_message',
            message:
              '\n' +
              'ℹ️ If you would like to learn more about the special commands that you can now run, please run /docs my_lobby\n🗨️ If you need help, join https://dc.gg/cat for support!',
          }),
          JSON.stringify({
            type: 'mod',
            id: data.id,
            status: true,
          }),
        ];
      }

      const users = JSON.parse(fs.readFileSync('userdata.json'));
      const user = resolveAlias(users, data.name);
      let roles = '';
      if (user && typeof user.roleId === 'number') {
        roles = generateRanks(user.roleId);
      }

      if (checkUserData(data.name, data.id)) {
        return [
          send_join_leave_messages
            ? JSON.stringify({
                type: 'send_message',
                message: `⁡\n${
                  data.auth === extraMod
                    ? 'Welcome back to your custom lobby'
                    : 'Welcome back to one of my lobbies'
                }, ${roles}${roles !== '' ? ' ' : ''}${data.name}! 👋`,
              })
            : null,
          isMod
            ? JSON.stringify({
                type: 'mod',
                id: data.id,
                status: true,
              })
            : '',
          // data.auth === "tomcatSH"
          //   ? JSON.stringify({
          //       type: "send_message",
          //       message: `Hello, creator! 😸`,
          //     })
          //   : "",
        ];
      } else {
        return send_join_leave_messages
          ? JSON.stringify({
              type: 'send_message',
              message:
                '⁡\n' +
                `Welcome to one of my lobbies, ${data.name}! 👋\n` +
                "I'm MeowBot, a bot designed to help you while not playing the game. 💞\n" +
                'If you want to learn more about what I can do, run /help, or if you want to create your own lobby, run /create! ➕️\n' +
                'Have a nice stay! 😸',
            })
          : null;
      }

      // add user to currentUsers array
    } else if (data.type === 'user_leave') {
      // const image = await uploadBase64ToCatbox(data.picture);
      sendDiscordMessage(
        'https://discord.com/api/webhooks/1386335109891751946/o8cnv8ge3nGUynJ_Wp2AV_27nT1gsPVbOEfnsbTYAbTrtBtAz2QiYLCtuZ_N0qaix7w-',
        `${data.name} has left.`,
        'Chat Linking',
        // image
      );

      console.log(data.name + ' left.');
      // remove user from currentUsers array
      const userIndex = currentUsers.indexOf(data.name);
      if (userIndex > -1) {
        currentUsers.splice(userIndex, 1);
      }
      console.log(currentUsers);
      // check if the user leaving is currently linking their account
      // let pendingCode = global.validLinkCodes.find(
      //   (entry) => entry.username === data.name && entry.valid === false
      // );
      // if (pendingCode) {
      //   pendingCode.valid = true;
      // }
      // send goodbye message
      if (send_join_leave_messages && !settings.leaveMessagesDisabled) {
        return JSON.stringify({
          type: 'send_message',
          message: `Goodbye, ${data.name}. 😿`,
        });
      }
    } else if (data.type === 'connected') {
      console.log('Client connected');
      return '{}';
    } else if (data.type === 'message') {
      // rules
      if (
        data.username == bot_username &&
        data.message == '⁡\nHello, world!\nRunning MeowBot ' + version
      ) {
        const rulesMessage = JSON.stringify({
          type: 'message',
          message: '.fixrules',
          username: 'cat',
          roles: ['moderator'],
          id: 1,
          auth: 'tomcat',
        });
        let output = await handleMessage(rulesMessage);
        if (output) {
          console.log('Received: %s', rulesMessage);
          console.log('Sending: %s', output);
          if (Array.isArray(output)) {
            console.log();
            output.forEach((msg) => {
              if (msg === '' || msg === null) {
                return;
              }
              if (JSON.parse(msg).type !== 'send_raw') {
                message_connection.send(msg);
              } else {
                if (game_connection.readyState === 1) {
                  game_connection.send(msg);
                }
              }
            });
          } else {
            if (output !== undefined) {
              message_connection.send(output);
            }
          }
        }
        message_connection.send(
          JSON.stringify({
            type: 'room_privacy',
            private: false,
          }),
        );
      }

      // webhook forwarding
      // const image = await uploadBase64ToCatbox(data.picture);
      sendDiscordMessage(
        'https://discord.com/api/webhooks/1386335109891751946/o8cnv8ge3nGUynJ_Wp2AV_27nT1gsPVbOEfnsbTYAbTrtBtAz2QiYLCtuZ_N0qaix7w-',
        data.message,
        data.username,
        // image
      );

      // check if message starts with "/"

      // removes a single (or repeated) dot messages from being calculated
      let dontCheck = false;
      commandPrefixes.forEach((i) => {
        if (data.message == i || data.message.startsWith(`${i}${i}`)) {
          dontCheck = true;
        }
      });
      if (dontCheck) {
        return;
      }

      // double check if the user is in the database
      checkUserData(data.username, data.id);

      // check if the message has anything in the filter
      if (checkForFilter(data.message) && data.username != bot_username) {
        return [
          JSON.stringify({
            type: 'ban',
            id: data.id,
            status: true,
          }),
          JSON.stringify({
            type: 'send_message',
            message: `User ${data.username} was removed because of the word filter! 🙀`,
          }),
        ];
      }

      const banUsers = JSON.parse(fs.readFileSync('bans.json', 'utf-8')).users;
      if (banUsers.includes(data.auth)) {
        return [
          JSON.stringify({
            type: 'ban',
            id: data.id,
            status: true,
          }),
          JSON.stringify({
            type: 'send_message',
            message: `User ${data.username} was banned for being on the autoban list!`,
          }),
        ];
      }

      // link detection
      const links = [
        [['discord.gg', 'discord.com'], 'Discord'],
        [['youtube.com', 'youtu.be'], 'YouTube'],
        [['twitch.tv'], 'Twitch'],
        [['reddit.com'], 'Reddit'],
        [['x.com', 'betterx.com', 'twitter.com', 'twittxr.com'], 'Twitter'],
        [['instagram.com'], 'Instagram'],
        // [["jklm.fun"], "JKLM"],
      ];

      let detected = null;
      for (const [domains, name] of links) {
        for (const domain of domains) {
          if (data.message.includes(domain)) {
            detected = name;
          }
        }
      }

      if (detected && data.username != bot_username) {
        return JSON.stringify({
          type: 'send_message',
          message: `${data.username}\nPlease do not send ${detected} links in chat.\n\nThis message was sent automatically. If it was incorrect, please contact Cat with the message you sent and the domain that was triggered.`,
        });
      }

      // single letters left: efijknoqstvwxyz
      console.log(data);
      if (
        commandPrefixes.includes(data.message[0]) &&
        data.username != bot_username
      ) {
        const command = data.message.slice(1).trim().split(' ')[0];
        if (command === 'help' || command == 'h' || command == 'docs') {
          if (data.message.split(' ').length === 1) {
            return JSON.stringify({
              type: 'send_message',
              message:
                '⁡\nThe command list can be found at https://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e.\nDo /help [command] for more information!',
            });
          } else {
            let command = data.message.split(' ')[1];
            if (command == 'money' || command == 'm' || command == 'bal') {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#money-user',
              });
            } else if (command == 'gamble') {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#gamble-amount-headstails',
              });
            } else if (
              command == 'moneyboard' ||
              command == 'mb' ||
              command == 'baltop'
            ) {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#moneyboard-page',
              });
            } else if (command == 'shop' || command == 's') {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#shop-viewbuygift-item',
              });
            } else if (command == 'pay') {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#pay-username-amount',
              });
            } else if (command == 'inventory' || command == 'i') {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#inventory-user',
              });
            } else if (command == 'help' || command == 'h') {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#help-command-optional',
              });
            } else if (command == 'users') {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#users',
              });
            } else if (command == 'info') {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#info',
              });
            } else if (
              command == 'prompt' ||
              command == 'c' ||
              command == 'word'
            ) {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#info',
              });
            } else if (command == 'mod') {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#mod-id',
              });
            } else if (command == 'unmod') {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#unmod-id',
              });
            } else if (command == 'ban') {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#ban-id',
              });
            } else if (command == 'unban') {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#unban-id',
              });
            } else if (command == 'kick') {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#kick-id',
              });
            } else if (command == 'discord') {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#discord',
              });
            } else if (command == 'leaderboard' || command == 'lb') {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#leaderboard-page',
              });
            } else if (command == 'user' || command == 'u') {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#user-username',
              });
            } else if (command == 'pet') {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#pet',
              });
            } else if (command == 'link' || command == 'account_linking') {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#link-usernamecode',
              });
            } else if (command == 'wordcount' || command == 'wc') {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#wordcount',
              });
            } else if (
              command == 'hangman' ||
              command == 'hm' ||
              command == 'guess' ||
              command == 'answer'
            ) {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#hangman-startguessanswer-letterword',
              });
            } else if (
              command == 'tictactoe' ||
              command == 't3' ||
              command == 'move'
            ) {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#tictactoe-startacceptdeclinemove-usernameposition',
              });
            } else if (
              command == 'define' ||
              command == 'definition' ||
              command == 'd'
            ) {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#define-word',
              });
            } else if (command == 'request' || command == 'req') {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#request-request',
              });
            } else if (command == 'feed') {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#feed',
              });
            } else if (command == 'create' || command == 'b') {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#create-room-name',
              });
            } else if (command == 'public' || command == 'pub') {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#public-truefalse',
              });
            } else if (command == 'my_lobby') {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#special-commands-for-custom-lobby-owners',
              });
            } else if (command == 'rules' || command == 'r') {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#rules-option-data',
              });
            } else if (
              command == 'startgame' ||
              command == 'start' ||
              command == 'startnow'
            ) {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#startgame',
              });
            } else if (command == 'leave' || command == 'quit') {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#leave',
              });
            } else if (command == 'cat') {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#cat',
              });
            } else if (command == 'rooms' || command == 'roomcount') {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#rooms',
              });
            } else if (command == 'settings' || command == 's') {
              return JSON.stringify({
                type: 'send_message',
                message:
                  '⁡\nhttps://gist.github.com/tomcqt/8d8cc5ca0909bcd8c98261a2ce47248e#settings-namepfp-bot-namepfp-link',
              });
            } else {
              return JSON.stringify({
                type: 'send_error',
                message: '⁡\nCommand not found in database!',
              });
            }
          }
        } else if (command === 'users' || command == 'population') {
          // read users from userdata.json
          const fs = require('fs');
          const filePath = 'userdata.json';
          const fileData = fs.readFileSync(filePath, 'utf8');
          const users = JSON.parse(fileData);
          // get what the number of users is closest to (without going over) compared to the populations in populations.json
          const populations = JSON.parse(
            fs.readFileSync('populations.json', 'utf8'),
          );
          // Find the closest population without going over users.length
          const popEntries = Object.entries(populations);
          let filtered = popEntries.filter(
            ([name, pop]) => pop <= users.length,
          );
          let closestEntry;
          if (filtered.length > 0) {
            // Pick the largest population not exceeding users.length
            closestEntry = filtered.reduce((prev, curr) =>
              curr[1] > prev[1] ? curr : prev,
            );
          } else {
            // If all populations are greater, pick the smallest
            closestEntry = popEntries.reduce((prev, curr) =>
              curr[1] < prev[1] ? curr : prev,
            );
          }
          let populationName = closestEntry[0];
          let closestPopulation = closestEntry[1];
          // find the next population goal
          let nextPopulationGoal = popEntries
            .filter(([name, pop]) => pop > users.length)
            .sort((a, b) => a[1] - b[1])[0];
          let nextPopulationGoalName = nextPopulationGoal
            ? nextPopulationGoal[0]
            : 'None';
          let nextPopulationGoalValue = nextPopulationGoal
            ? nextPopulationGoal[1]
            : 'None';

          return JSON.stringify({
            type: 'send_message',
            message: `There have been ${users.length} total people in the MeowBot empire! This is closest to the population of ${populationName} with ${closestPopulation} people. Our next goal is ${nextPopulationGoalName} with ${nextPopulationGoalValue} people!`,
          });
        } else if (command === 'info') {
          return JSON.stringify({
            type: 'send_message',
            message: `Info about me!\nI am a bot account. I am ${botVersion}, written by Tomcat ("cat" on JKLM). I am built to run in only one lobby, Cat's Lair. For more info, ask Tomcat through her Discord server by running /discord!`,
          });
        } else if (
          command === 'prompt' ||
          command === 'c' ||
          command === 'word'
        ) {
          const fs = require('fs');

          let prompt = data.message.split(' ').slice(1).join(' ').trim();
          let arguments = [];

          if (prompt.includes(currentPrompt) && currentPrompt != '') {
            return JSON.stringify({
              type: 'send_message',
              message:
                '⁡\nYou are not allowed to search for the current prompt!',
            });
          }

          if (data.id == currentPlayerId) {
            return JSON.stringify({
              type: 'send_message',
              message:
                '⁡\nYou are not allowed to search for words on your turn!',
            });
          }

          // Extract arguments
          let promptSplit = prompt.split(' ');
          promptSplit.forEach((part) => {
            if (part.startsWith('--') || part.startsWith('-')) {
              arguments.push(part);
            }
          });

          // Remove arguments from prompt
          arguments.forEach((arg) => {
            promptSplit.splice(promptSplit.indexOf(arg), 1);
          });
          prompt = promptSplit.join(' ').trim();

          // Detect regex-like pattern without proper slashes
          const regexHeuristic = /[.*+?|^$()[\]{}\\]/;
          if (!prompt.startsWith('/') && regexHeuristic.test(prompt)) {
            return JSON.stringify({
              type: 'send_message',
              message: `⁡\nIt looks like you're trying to use a regular expression. If so, please wrap it in slashes like \`/${prompt}/\``,
            });
          }

          console.log('Prompt:', prompt);
          console.log('Arguments:', arguments);

          // Validate args
          arguments.forEach((arg) => {
            if (
              ![
                '--hyphen',
                '-h',
                '--long',
                '-l',
                '--apostrophe',
                '-a',
                '--rare',
                '-r',
              ].includes(arg)
            ) {
              return JSON.stringify({
                type: 'send_error',
                message: `Unknown argument: ${arg}`,
              });
            }
          });

          // Detect regex with flags (e.g., /pattern/i)
          let isRegex = /^\/(.+)\/([gimsuy]*)$/.test(prompt);
          let regex = null;
          let promptParts = [];

          if (
            prompt ==
            '/(.*)(.*)(.*)(.*)(.*)(.*)(.*)(.*)(.*)(.*)\\1\\2\\3\\4\\5\\6\\7\\8\\9\\10e/'
          ) {
            return JSON.stringify({
              type: 'send_error',
              message:
                'Regex is too complex or unsafe. Please try a different regex.',
            });
          }

          if (isRegex) {
            const match = prompt.match(/^\/(.+)\/([gimsuy]*)$/);
            try {
              regex = new RegExp(match[1], match[2]); // pattern, flags
              try {
                await safeTestRegex(regex, 'abcdefghijklmnopqrstuvwxyze');
              } catch (err) {
                return JSON.stringify({
                  type: 'send_error',
                  message:
                    'Regex is too complex or unsafe. Please try a different regex.',
                });
              }
              console.log('regex!');
            } catch (err) {
              return JSON.stringify({
                type: 'send_error',
                message: `⁡\nInvalid regular expression: ${err.message}`,
              });
            }
          } else {
            // Multiple plain prompts (space-separated, case-insensitive)
            promptParts = prompt.toLowerCase().split(/\s+/).filter(Boolean);
          }

          try {
            const wordFile =
              arguments.includes('--rare') || arguments.includes('-r')
                ? 'words_rare.txt'
                : 'words.txt';
            const words = fs
              .readFileSync(wordFile, 'utf8')
              .split(/\r?\n/)
              .filter(Boolean);

            // Match logic
            let matchingWords = words.filter((word) => {
              if (isRegex) {
                return regex.test(word.toLowerCase());
              } else {
                return promptParts.every((part) =>
                  word.toLowerCase().includes(part),
                );
              }
            });

            // Hyphen filter
            if (arguments.includes('--hyphen') || arguments.includes('-h')) {
              matchingWords = matchingWords.filter((word) =>
                word.includes('-'),
              );
            }

            // Apostrophe filter
            if (
              arguments.includes('--apostrophe') ||
              arguments.includes('-a')
            ) {
              matchingWords = matchingWords.filter((word) =>
                word.includes("'"),
              );
            }

            if (matchingWords.length === 0) {
              return JSON.stringify({
                type: 'send_error',
                message: `No words found matching "${prompt}".`,
              });
            }

            // Sort by length
            let sortedWords = [...matchingWords].sort(
              (a, b) => a.length - b.length,
            );
            if (arguments.includes('--long') || arguments.includes('-l')) {
              sortedWords = [...matchingWords].sort(
                (a, b) => b.length - a.length,
              );
            }

            // Group and shuffle by length
            let groupedWords = {};
            sortedWords.forEach((word) => {
              let len = word.length;
              if (!groupedWords[len]) groupedWords[len] = [];
              groupedWords[len].push(word);
            });

            for (let len in groupedWords) {
              for (let i = groupedWords[len].length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [groupedWords[len][i], groupedWords[len][j]] = [
                  groupedWords[len][j],
                  groupedWords[len][i],
                ];
              }
            }

            let finalWords = [];
            for (let len in groupedWords) {
              finalWords = finalWords.concat(groupedWords[len]);
            }

            if (arguments.includes('--long') || arguments.includes('-l')) {
              finalWords.reverse();
            }

            finalWords = finalWords.slice(0, 10);

            let message = `[${matchingWords.length}] ${
              arguments.includes('--long') || arguments.includes('-l')
                ? 'Longest'
                : 'Shortest'
            } ${
              arguments.includes('--rare') || arguments.includes('-r')
                ? 'rare '
                : ''
            }word(s) matching "${prompt}"${
              arguments.includes('--hyphen') || arguments.includes('-h')
                ? ' & a hyphen'
                : ''
            }${
              arguments.includes('--apostrophe') || arguments.includes('-a')
                ? ' & an apostrophe'
                : ''
            }: ${finalWords.join(', ')}`;

            let messageChunks = splitMessageByWord(message, 256);
            let dataChunks = messageChunks.map((chunk) =>
              JSON.stringify({ type: 'send_message', message: chunk }),
            );
            return dataChunks;
          } catch (err) {
            console.error(err);
            return JSON.stringify({
              type: 'send_error',
              message: 'Error reading words.txt.',
            });
          }
        } else if (command == 'ban') {
          // check if the id is a number and not a string
          if (
            isNaN(data.message.split(' ')[1]) &&
            !parseInt(data.message.split(' ')[1]) == NaN
          ) {
            return JSON.stringify({
              type: 'send_error',
              message: 'Please provide a valid user ID to ban.',
            });
          }
          if (
            data.roles.includes('moderator') ||
            data.roles.includes('creator')
          ) {
            return [
              JSON.stringify({
                type: 'ban',
                id: parseInt(data.message.split(' ')[1]),
                status: true,
              }),
              JSON.stringify({
                type: 'send_message',
                message: `Successfully banned user ID #${
                  data.message.split(' ')[1]
                }.`,
              }),
            ];
          } else {
            return JSON.stringify({
              type: 'send_error',
              message: 'You need to be a moderator to do that!',
            });
          }
        } else if (command == 'unban') {
          if (
            isNaN(data.message.split(' ')[1]) &&
            !parseInt(data.message.split(' ')[1]) == NaN
          ) {
            return JSON.stringify({
              type: 'send_error',
              message: 'Please provide a valid user ID to ban.',
            });
          }
          if (
            data.roles.includes('moderator') ||
            data.roles.includes('creator')
          ) {
            return [
              JSON.stringify({
                type: 'ban',
                id: parseInt(data.message.split(' ')[1]),
                status: false,
              }),
              JSON.stringify({
                type: 'send_message',
                message: `Successfully unbanned user ID #${
                  data.message.split(' ')[1]
                }.`,
              }),
            ];
          } else {
            return JSON.stringify({
              type: 'send_error',
              message: 'You need to be a moderator to do that!',
            });
          }
        } else if (command == 'kick') {
          if (
            isNaN(data.message.split(' ')[1]) &&
            !parseInt(data.message.split(' ')[1]) == NaN
          ) {
            return JSON.stringify({
              type: 'send_error',
              message: 'Please provide a valid user ID to ban.',
            });
          }
          if (
            data.roles.includes('moderator') ||
            data.roles.includes('creator')
          ) {
            return [
              JSON.stringify({
                type: 'ban',
                id: parseInt(data.message.split(' ')[1]),
                status: true,
              }),
              JSON.stringify({
                type: 'ban',
                id: parseInt(data.message.split(' ')[1]),
                status: false,
              }),
              JSON.stringify({
                type: 'send_message',
                message: `Kicked user ID #${data.message.split(' ')[1]}.`,
              }),
            ];
          } else {
            return JSON.stringify({
              type: 'send_error',
              message: 'You need to be a moderator to do that!',
            });
          }
        } else if (command == 'mod') {
          if (
            isNaN(data.message.split(' ')[1]) &&
            !parseInt(data.message.split(' ')[1]) == NaN
          ) {
            return JSON.stringify({
              type: 'send_error',
              message: 'Please provide a valid user ID to ban.',
            });
          }
          if (
            data.roles.includes('moderator') ||
            data.roles.includes('creator')
          ) {
            return [
              JSON.stringify({
                type: 'mod',
                id: parseInt(data.message.split(' ')[1]),
                status: true,
              }),
              JSON.stringify({
                type: 'send_message',
                message: `Successfully gave user ID #${
                  data.message.split(' ')[1]
                } moderator.`,
              }),
            ];
          } else {
            return JSON.stringify({
              type: 'send_error',
              message: 'You need to be a moderator to do that!',
            });
          }
        } else if (command == 'unmod') {
          if (
            isNaN(data.message.split(' ')[1]) &&
            !parseInt(data.message.split(' ')[1]) == NaN
          ) {
            return JSON.stringify({
              type: 'send_error',
              message: 'Please provide a valid user ID to ban.',
            });
          }
          if (
            data.roles.includes('moderator') ||
            data.roles.includes('creator')
          ) {
            return [
              JSON.stringify({
                type: 'mod',
                id: parseInt(data.message.split(' ')[1]),
                status: false,
              }),
              JSON.stringify({
                type: 'send_message',
                message: `Successfully took away user ID #${
                  data.message.split(' ')[1]
                }'s moderator.`,
              }),
            ];
          } else {
            return JSON.stringify({
              type: 'send_error',
              message: 'You need to be a moderator to do that!',
            });
          }
        } else if (command == 'discord') {
          return JSON.stringify({
            type: 'send_message',
            message: 'Join the Discord!\nhttps://discord.gg/kuCm2hjsej',
          });
        } else if (command == 'leaderboard' || command == 'lb') {
          const fs = require('fs');
          const filePath = 'userdata.json';
          const fileData = fs.readFileSync(filePath, 'utf8');
          const users = JSON.parse(fileData);

          // Sort users by roundWins descending, then by name
          const sorted = users
            .filter((u) => u.name) // skip entries without a name
            .map((u) => ({ name: u.name, wins: u.roundWins || 0 }))
            .sort((a, b) => b.wins - a.wins || a.name.localeCompare(b.name));

          // Pagination: 3 users per page
          const usersPerPage = 3;
          const maxPages = Math.max(1, Math.ceil(sorted.length / usersPerPage));

          // Parse page argument (e.g. "/leaderboard 2")
          let pageArg = data.message.split(' ')[1];
          let page = parseInt(pageArg);
          if (isNaN(page) || page < 1) page = 1;
          if (page > maxPages) page = maxPages;

          const start = (page - 1) * usersPerPage;
          const end = start + usersPerPage;
          const pageUsers = sorted.slice(start, end);

          // Format leaderboard string
          let leaderboard = 'Leaderboard\n';
          pageUsers.forEach((u, i) => {
            leaderboard += `${start + i + 1}: ${u.name} - ${u.wins}\n`;
          });
          leaderboard += `Page ${page} - ${maxPages}`;

          return JSON.stringify({
            type: 'send_message',
            message: leaderboard.trim(),
          });
        } else if (command == 'user' || command == 'u') {
          const fs = require('fs');
          const filePath = 'userdata.json';
          const fileData = fs.readFileSync(filePath, 'utf8');
          const users = JSON.parse(fileData);

          // Get username argument or use sender's username (support spaces)
          let args = data.message.split(' ').slice(1);
          let username = args.length > 0 ? args.join(' ') : data.username;

          // Try exact match first
          let user = users.find((u) => u.name === username);

          // If not found, do fuzzy (case-insensitive, substring) search
          if (!user) {
            const lower = username.toLowerCase();
            user = users.find(
              (u) => u.name && u.name.toLowerCase().includes(lower),
            );
          }

          if (!user) {
            return JSON.stringify({
              type: 'send_error',
              message: `User "${username}" not found.`,
            });
          }

          user = resolveAlias(users, user.name);

          // Sort users by wins descending, then by name
          const sorted = users
            .filter((u) => u.name)
            .map((u) => ({ name: u.name, wins: u.roundWins || 0 }))
            .sort((a, b) => b.wins - a.wins || a.name.localeCompare(b.name));

          // Find user's place (1-based)
          const place = sorted.findIndex((u) => u.name === user.name) + 1;

          // Format user info
          let info = `⁡\nName: ${user.name}\nWins: ${
            user.roundWins || 0
          }\nRank: ${user.rank || 'Unranked'}\nPlace: ${place}`;

          return JSON.stringify({
            type: 'send_message',
            message: info,
          });
        } else if (command == 'pet' || command == 'p') {
          const fs = require('fs');
          const path = require('path');

          let randomSelect = (arr) =>
            arr.at(Math.floor(Math.random() * arr.length));
          let randomInt = (min, max) =>
            Math.floor(Math.random() * (max - min) + min);

          const meowData = JSON.parse(
            fs.readFileSync(path.join(__dirname, 'meowData.json'), 'utf8'),
          );

          let message = '';

          meowData.forEach((phrase) => {
            let word = randomSelect(phrase);
            word.forEach((syllableContainer) => {
              let primedSyllable = randomSelect(syllableContainer.at(0));
              let repeatCount = randomInt(
                syllableContainer.at(1).at(0),
                syllableContainer.at(1).at(1),
              );
              let finishedSyllable = primedSyllable.repeat(repeatCount);

              message += finishedSyllable;
            });
          });

          const username = data.message.split(' ').slice(1).join(' ');

          if (username) {
            let user = users.find((u) => u.name === username);

            if (!user) {
              // Fuzzy search: case-insensitive, substring match
              const lower = username.toLowerCase();
              user = users.find(
                (u) => u.name && u.name.toLowerCase().includes(lower),
              );
            }

            if (!user) {
              return JSON.stringify({
                type: 'send_error',
                message: `User "${username}" not found.`,
              });
            }

            message = `${username}\n*pet pet*\nFrom: ${data.username}`;
          }

          return JSON.stringify({
            type: 'send_message',
            message: message,
            color: '#eb9cff',
          });
        } else if (command == 'b' || command == 'create') {
          // return JSON.stringify({
          //   type: "send_message",
          //   message: "Sorry, but Cat Ultra is not allowed to leave this room.",
          // });

          // create the room
          if (data.auth === false) {
            return JSON.stringify({
              type: 'send_message',
              message: `${data.username}\nYou need to have an account linked to your profile to make a room! (Twitch/Discord)`,
            });
          }

          // check if the user already has a room
          let current = JSON.parse(
            fs.readFileSync('currentRooms.json', 'utf8'),
          ).users;
          let codes = JSON.parse(
            fs.readFileSync('currentRooms.json', 'utf8'),
          ).codes;
          if (current.includes(data.auth)) {
            return JSON.stringify({
              type: 'send_message',
              message: `${
                data.username
              }\nYou already have an active lobby! Please wait for all players to leave that lobby before creating a new one. You can join it at https://jklm.fun/${
                codes[current.indexOf(data.auth)]
              }`,
            });
          } else {
            current.push(data.auth);
            fs.writeFileSync(
              'currentRooms.json',
              JSON.stringify({
                users: current,
                codes: codes,
              }),
            );
          }

          let name = `${data.username}'s room`;
          if (data.message.split(' ').length >= 2) {
            name = data.message.split(' ').slice(1).join(' ');
          }

          // make sure the name is below 25 (30 with the prefix) characters
          if (name.length > 25) {
            name = name.slice(0, 22) + '...';
          }

          const createRoom = await fetch('https://jklm.fun/api/startRoom', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              creatorUserToken: settings.botToken,
              gameId: 'bombparty',
              isPublic: false,
              name: `(🐱) ${name}`,
            }),
          });
          // console.log(await createRoom.text());
          const roomData = await createRoom.json();
          console.log(roomData);

          const starterWs = new WebSocket('ws://localhost:6900');
          starterWs.onopen = () => {
            starterWs.send(
              JSON.stringify({
                room: roomData.roomCode,
                username: data.auth,
                type: roomData.url,
              }),
            );
            starterWs.close();
          };
          setTimeout(() => {
            message_connection.send(
              JSON.stringify({
                type: 'send_message',
                message: `\nStarted ${data.username}'s room! Join at https://jklm.fun/${roomData.roomCode}`,
              }),
            );
            current = JSON.parse(
              fs.readFileSync('currentRooms.json', 'utf8'),
            ).users;
            codes = JSON.parse(
              fs.readFileSync('currentRooms.json', 'utf8'),
            ).codes;
            codes.push(roomData.roomCode);
            fs.writeFileSync(
              'currentRooms.json',
              JSON.stringify({
                users: current,
                codes: codes,
              }),
            );
          }, 3000);
          return JSON.stringify({
            type: 'send_message',
            message:
              '⁡\nCreating your lobby...\n(please wait as it is configured)',
          });
        } else if (command == 'automod' || command == 'am') {
          // --- BEGIN MOD CHECK LOGIC ---
          let isMod = false;
          let mods = [];
          mods = JSON.parse(fs.readFileSync('mods.json')).usernames;
          if (extraMod !== null) {
            mods.push(extraMod);
          }
          try {
            if (data.auth && mods.includes(data.auth)) {
              isMod = true;
            }
          } catch (e) {}
          // --- END MOD CHECK LOGIC ---
          if (isMod) {
            return [
              JSON.stringify({
                type: 'mod',
                id: data.id,
                status: true,
              }),
              JSON.stringify({
                type: 'send_message',
                message: `${data.username}\nCongrats! You have been given moderator.`,
              }),
            ];
          } else {
            if (data.auth) {
              return JSON.stringify({
                type: 'send_error',
                message: `You do not have automod permissions.`,
              });
            } else {
              return JSON.stringify({
                type: 'send_error',
                message: `You do not have any accounts linked.`,
              });
            }
          }
        } else if (command == 'link' || command == 'l') {
          // // check if the user exists in the database
          // const fs = require("fs");
          // let users = JSON.parse(fs.readFileSync("userdata.json"));

          // let args = data.message.split(" ").slice(1);
          // let input = args.join(" ").trim();

          // if (!global.validLinkCodes) global.validLinkCodes = [];

          // console.log(input);

          // if (/^\d{6}$/.test(input)) {
          //   // find code
          //   let reqCode = global.validLinkCodes.find(
          //     (entry) => entry.code === input
          //   );
          //   if (!reqCode) {
          //     console.log("ID doesnt exist");
          //     return JSON.stringify({
          //       type: "send_error",
          //       message: "That code is invalid!",
          //     });
          //   }
          //   // if (!reqCode.valid) {
          //   //   console.log("Code not validated");
          //   //   return JSON.stringify({
          //   //     type: "send_message",
          //   //     message: "That code is invalid!",
          //   //   });
          //   // }
          //   if (Date.now() - reqCode.timestamp < 5 * 60 * 1000) {
          //     // less than 5 minutes ago
          //     if (data.username == reqCode.username) {
          //       // valid code & correct user.
          //       let user = resolveAlias(users, data.username);
          //       user.alias = reqCode.requestedBy;

          //       // get user that theyre linking to
          //       let linkedUser = resolveAlias(users, reqCode.requestedBy);
          //       if (!linkedUser) {
          //         console.log("Linked user not found");
          //         return JSON.stringify({
          //           type: "send_error",
          //           message: "User to link to not found! (how the fuck?)",
          //         });
          //       }

          //       // add wins
          //       linkedUser.roundWins =
          //         (linkedUser.roundWins || 0) + (user.roundWins || 0);
          //       user.roundWins = 0;

          //       // Save updated users array to userdata.json
          //       fs.writeFileSync(
          //         "userdata.json",
          //         JSON.stringify(users, null, 2)
          //       );

          //       let codeIndex = global.validLinkCodes.findIndex(
          //         (entry) => entry.code === reqCode.code
          //       );
          //       if (codeIndex !== -1) {
          //         global.validLinkCodes.splice(codeIndex, 1);
          //       }
          //       return JSON.stringify({
          //         type: "send_message",
          //         message: `You have successfully linked the account ${data.username} to ${reqCode.requestedBy}.`,
          //       });
          //     } else {
          //       console.log("Incorrect username");
          //       return JSON.stringify({
          //         type: "send_error",
          //         message: "That code is invalid!",
          //       });
          //     }
          //   } else {
          //     console.log("Too long of wait");
          //     return JSON.stringify({
          //       type: "send_error",
          //       message: "That code is invalid!",
          //     });
          //   }
          // } else if (input.length > 0) {
          //   let user = users.find((u) => u.name === input);
          //   if (user) {
          //     // gen code
          //     let code = Math.floor(100000 + Math.random() * 900000).toString();
          //     global.validLinkCodes.push({
          //       code: code,
          //       username: input,
          //       requestedBy: data.username,
          //       timestamp: Date.now(),
          //       valid: false,
          //     });
          //     return JSON.stringify({
          //       type: "send_message",
          //       message: `Please run /link ${code} on the account you want to link to in order to finish linking.`,
          //     });
          //   } else {
          //     return JSON.stringify({
          //       type: "send_error",
          //       message: "Username to link with not found!",
          //     });
          //   }
          // } else {
          //   return JSON.stringify({
          //     type: "send_message",
          //     message:
          //       "Usage: /link [username/code]\nFor more info, use /docs account_linking",
          //   });
          // }
          return JSON.stringify({
            type: 'send_message',
            message: 'Linking is currently disabled.',
          });
        } else if (command == 'fixtop3board') {
          // check if the user is a moderator
          if (
            data.roles.includes('moderator') ||
            data.roles.includes('creator')
          ) {
            round_players = [];
            round_eliminated = [];
            return JSON.stringify({
              type: 'send_message',
              message: 'thx 4 reset!',
            });
          } else {
            return JSON.stringify({
              type: 'send_error',
              message: 'You need to be a moderator to do that!',
            });
          }
        } else if (command === 'wordcount' || command === 'wc') {
          let words = fs.readFileSync('words.txt', 'utf-8');
          return JSON.stringify({
            type: 'send_message',
            message: `There is currently ${
              words.split('\n').length - 1
            } words in the database.`,
          });
        } else if (command === 'hangman' || command === 'hm') {
          const arguments = data.message.split(' ').slice(1);
          if (arguments.length === 0) {
            return JSON.stringify({
              type: 'send_message',
              message:
                'Usage: /hangman [start|guess|answer] [letter|word]\nStart a new game or guess a letter.\nFor more information on how to play, read /docs playing_hangman.',
            });
          }
          const subCommand = arguments[0].toLowerCase();
          if (subCommand == 'start' || subCommand == 's') {
            console.log(global.hangman);
            if (global.hangman != null || global.hangman != undefined) {
              return JSON.stringify({
                type: 'send_error',
                message:
                  'A game is already in progress. Please finish it first.',
              });
            }
            global.hangman = new Hangman();
            global.hangman.startNewGame(global.hangman.getRandomWord());
            return global.hangman.gameMessageStarted();
          } else if (global.hangman !== null) {
            if (subCommand == 'guess' || subCommand == 'g') {
              const letter = arguments[1];
              // check if letter is an actual letter
              if (
                !letter ||
                letter.length !== 1 ||
                !/^[a-zA-Z]$/.test(letter)
              ) {
                return JSON.stringify({
                  type: 'send_error',
                  message:
                    'Please provide a single letter to guess. To guess a word, use /hangman answer [word].',
                });
              }
              if (!letter || letter.length !== 1) {
                return JSON.stringify({
                  type: 'send_error',
                  message:
                    'Please provide a single letter to guess. To guess a word, use /hm answer [word].',
                });
              }
              if (global.hangman.guesses.includes(letter.toLowerCase())) {
                return JSON.stringify({
                  type: 'send_error',
                  message: `@${
                    data.username
                  }\nYou have already guessed the letter "${letter.toUpperCase()}".\nPlease try a different letter.`,
                });
              }
              global.hangman.makeGuess(letter);
              const message = global.hangman.gameMessage(data.username);
              if (global.hangman.isGameOver()) {
                global.hangman = null; // Reset the game
              }
              return JSON.stringify({
                type: 'send_message',
                message: message,
              });
            } else if (subCommand == 'answer' || subCommand == 'a') {
              const answer = arguments.slice(1).join(' ');
              if (!answer || answer.length < 2) {
                return JSON.stringify({
                  type: 'send_error',
                  message: 'Please provide a valid word as an answer.',
                });
              }
              global.hangman.setAnswer(answer);
              if (global.hangman.status === 'ongoing') {
                return JSON.stringify({
                  type: 'send_message',
                  message: `@${data.username}\nThe answer ${answer} is not the correct word. Keep guessing!\nYou have ${global.hangman.attemptsLeft} guesses left.`,
                });
              }
              const message = global.hangman.gameMessage(data.username);
              if (global.hangman.isGameOver()) {
                global.hangman = null; // Reset the game
              }
              return JSON.stringify({
                type: 'send_message',
                message: message,
              });
            } else if (
              subCommand == 'status' ||
              subCommand == 'st' ||
              subCommand == 't'
            ) {
              if (!global.hangman) {
                return JSON.stringify({
                  type: 'send_error',
                  message: 'No hangman game is currently in progress.',
                });
              }
              return JSON.stringify({
                type: 'send_message',
                message: global.hangman.gameMessage(data.username),
              });
            } else {
              return JSON.stringify({
                type: 'send_error',
                message: `Unknown sub-command: ${subCommand}. Use /hangman start, /hangman guess [letter], or /hangman answer [word].`,
              });
            }
          } else if (
            subCommand == 'guess' ||
            subCommand == 'g' ||
            subCommand == 'answer' ||
            subCommand == 'a' ||
            subCommand == 'status' ||
            subCommand == 'st' ||
            subCommand == 't'
          ) {
            return JSON.stringify({
              type: 'send_message',
              message:
                'No hangman game is currently in progress. Please start a new game with /hangman start.',
            });
          } else {
            return JSON.stringify({
              type: 'send_message',
              message: `Unknown sub-command: ${subCommand}. Use /hangman start, /hangman guess [letter], or /hangman answer [word].`,
            });
          }
        } else if (command == 'guess' || command == 'g') {
          if (!global.hangman) {
            return JSON.stringify({
              type: 'send_message',
              message: 'No hangman game is currently in progress.',
            });
          } else {
            const letter = data.message.split(' ')[1];
            // check if letter is an actual letter
            if (!letter || letter.length !== 1 || !/^[a-zA-Z]$/.test(letter)) {
              return JSON.stringify({
                type: 'send_error',
                message:
                  'Please provide a single letter to guess. To guess a word, use /hangman answer [word].',
              });
            }
            if (!letter || letter.length !== 1) {
              return JSON.stringify({
                type: 'send_error',
                message:
                  'Please provide a single letter to guess. To guess a word, use /answer [word].',
              });
            }
            if (global.hangman.guesses.includes(letter.toLowerCase())) {
              return JSON.stringify({
                type: 'send_error',
                message: `@${
                  data.username
                }\nYou have already guessed the letter "${letter.toUpperCase()}".\nPlease try a different letter.`,
              });
            }
            global.hangman.makeGuess(letter);
            const message = global.hangman.gameMessage(data.username);
            if (global.hangman.isGameOver()) {
              global.hangman = null; // Reset the game
            }
            return JSON.stringify({
              type: 'send_message',
              message: message,
            });
          }
        } else if (command == 'answer' || command == 'a') {
          if (!global.hangman) {
            return JSON.stringify({
              type: 'send_error',
              message: 'No hangman game is currently in progress.',
            });
          } else {
            const answer = data.message.split(' ').slice(1).join(' ');
            if (!answer || answer.length < 2) {
              return JSON.stringify({
                type: 'send_error',
                message: 'Please provide a valid word as an answer.',
              });
            }
            global.hangman.setAnswer(answer);
            if (global.hangman.status === 'ongoing') {
              return JSON.stringify({
                type: 'send_message',
                message: `@${data.username}\nThe answer ${answer} is not the correct word. Keep guessing!\nYou have ${global.hangman.attemptsLeft} guesses left.`,
              });
            }
            const message = global.hangman.gameMessage(data.username);
            if (global.hangman.isGameOver()) {
              global.hangman = null; // Reset the game
            }
            return JSON.stringify({
              type: 'send_message',
              message: message,
            });
          }
        } else if (command == 'tictactoe' || command == 't3') {
          const arguments = data.message.split(' ').slice(1);
          if (arguments.length === 0) {
            return JSON.stringify({
              type: 'send_message',
              message:
                'Usage: /tictactoe [start|accept|decline|move] [username|position]\nStart a new game, join an existing game, or make a move.\nFor more information on how to play, read /docs playing_tictactoe.',
            });
          }
          const subCommand = arguments[0].toLowerCase();
          if (subCommand == 'start' || subCommand == 's') {
            const usernameChallenger = data.username;
            const usernameChallengee = arguments.splice(1).join(' ');

            if (!usernameChallengee) {
              return JSON.stringify({
                type: 'send_error',
                message:
                  'Please provide a username to challenge. Usage: /tictactoe start [username].',
              });
            } else {
              // check if the user is real
              const fs = require('fs');
              let users = JSON.parse(fs.readFileSync('userdata.json'));
              let userExists = users.some(
                (user) => user.name === usernameChallengee,
              );
              if (!userExists) {
                return JSON.stringify({
                  type: 'send_error',
                  message: `User ${usernameChallengee} does not exist.`,
                });
              }
              // check if the challenger is challenging themselves
              if (usernameChallenger === usernameChallengee) {
                return JSON.stringify({
                  type: 'send_error',
                  message: `You cannot challenge yourself! Please provide a different username.`,
                });
              }
              if (usernameChallengee === bot_username) {
                return JSON.stringify({
                  type: 'send_error',
                  message: `Sorry, but I cannot play Tic Tac Toe with you. Please challenge another user.`,
                });
              }
              // check if either of the users are already in a game
              if (
                global.tictactoe &&
                global.tictactoe.some(
                  (game) =>
                    game.players.includes(usernameChallenger) ||
                    game.players.includes(usernameChallengee),
                )
              ) {
                return JSON.stringify({
                  type: 'send_error',
                  message: `Either you or ${usernameChallengee} is already in a game. Please finish that game first, or forfeit it with /tictactoe forfeit.`,
                });
              }
              // create a new game
              if (!global.tictactoe) global.tictactoe = [];
              const newGame = new TicTacToe(
                usernameChallenger,
                usernameChallengee,
              );
              global.tictactoe.push(newGame);
              return JSON.stringify({
                type: 'send_message',
                message: `@${usernameChallengee}\n${usernameChallenger} has challenged you to a game of Tic Tac Toe! Use /tictactoe accept to accept the challenge, or /tictactoe decline to decline.`,
              });
            }
          } else if (subCommand == 'accept' || subCommand == 'a') {
            // check if the user is already in a game
            if (
              global.tictactoe &&
              global.tictactoe.some(
                (game) =>
                  game.players.includes(data.username) &&
                  game.playerJoined === true,
              )
            ) {
              return JSON.stringify({
                type: 'send_error',
                message: `You are already in a game! Please finish that game first, or forfeit it with /tictactoe forfeit.`,
              });
            }
            // check if there is a game that has not been accepted yet
            const game = global.tictactoe.find(
              (g) => g.players[1] === data.username && g.playerJoined === false,
            );
            if (game) {
              game.playerJoined = true;
              return [
                JSON.stringify({
                  type: 'send_message',
                  message: `@${
                    data.username
                  }\nYou have joined the game against ${game.players[0]}! ${
                    data.currentPlayer == 1
                      ? "It's your turn."
                      : `It's ${game.players[0]}'s turn.`
                  }`,
                }),
                JSON.stringify({
                  type: 'send_message',
                  message: game.renderBoard(),
                }),
              ];
            } else {
              return JSON.stringify({
                type: 'send_error',
                message: `No pending game found for you. Please start a new game with /tictactoe start [username].`,
              });
            }
          } else if (subCommand == 'move' || subCommand == 'mv') {
            // find the game that the user is in
            const game = global.tictactoe.find(
              (g) =>
                g.players.includes(data.username) && g.playerJoined === true,
            );
            if (!game) {
              return JSON.stringify({
                type: 'send_error',
                message: `You are not in a game. Please start a new game with /tictactoe start [username].`,
              });
            }
            // check if it's the user's turn
            if (game.players[game.currentPlayer] !== data.username) {
              return JSON.stringify({
                type: 'send_message',
                message: `It's not your turn! It's currently ${
                  game.players[game.currentPlayer]
                }'s turn.`,
              });
            }
            // make the move!
            const position = arguments[1];
            console.log(position);
            if (!position || position.length !== 2) {
              return JSON.stringify({
                type: 'send_error',
                message: `Invalid move! Please provide a position in the form of [1-3][A-C] (e.g. 1A, 2B, 3C).`,
              });
            }
            let move = game.makeMove(position);
            const message = game.renderBoard();
            // check if the game is over
            if (game.winner !== null) {
              global.tictactoe = global.tictactoe.filter((g) => g !== game);
            }
            if (move !== false) {
              return JSON.stringify({
                type: 'send_message',
                message: message,
              });
            } else {
              return JSON.stringify({
                type: 'send_error',
                message: `Invalid move! Please provide a position in the form of [1-3][A-C] (e.g. 1A, 2B, 3C).`,
              });
            }
          } else if (subCommand == 'decline' || subCommand == 'd') {
            // find the game that the user is in
            const game = global.tictactoe.find(
              (g) => g.players[1] === data.username && g.playerJoined === false,
            );
            if (!game) {
              return JSON.stringify({
                type: 'send_error',
                message: `You are not in a game. Please start a new game with /tictactoe start [username].`,
              });
            }
            // remove the game
            global.tictactoe = global.tictactoe.filter((g) => g !== game);
            return JSON.stringify({
              type: 'send_message',
              message: `@${game.players[0]}\n${data.username} has declined your Tic Tac Toe challenge.`,
            });
          } else if (subCommand == 'forfeit' || subCommand == 'f') {
            // find the game that the user is in
            const game = global.tictactoe.find(
              (g) =>
                g.players.includes(data.username) && g.playerJoined === true,
            );
            if (!game) {
              return JSON.stringify({
                type: 'send_error',
                message: `You are not in a game. Please start a new game with /tictactoe start [username].`,
              });
            }
            // remove the game
            game.winner = game.players.find((p) => p !== data.username);
            const message = game.renderBoard();
            global.tictactoe = global.tictactoe.filter((g) => g !== game);
            return [
              JSON.stringify({
                type: 'send_message',
                message: `@${
                  data.username
                }\nYou have forfeited the game against ${game.players.find(
                  (p) => p !== data.username,
                )}.`,
              }),
              JSON.stringify({
                type: 'send_message',
                message: message,
              }),
            ];
          } else {
            return JSON.stringify({
              type: 'send_error',
              message: `Unknown sub-command: ${subCommand}. For how to play, read /docs playing_tictactoe.`,
            });
          }
        } else if (command == 'move' || command == 'mv') {
          const arguments = data.message.split(' ').slice(1);
          if (arguments.length === 0) {
            return JSON.stringify({
              type: 'send_message',
              message:
                'Usage: /tictactoe move [position]\nMake a move in your Tic Tac Toe game.',
            });
          }
          // find the game that the user is in
          if (!global.tictactoe || global.tictactoe.length === 0) {
            return JSON.stringify({
              type: 'send_error',
              message: `No Tic Tac Toe games are currently in progress. Please start a new game with /tictactoe start [username].`,
            });
          }
          const game = global.tictactoe.find(
            (g) => g.players.includes(data.username) && g.playerJoined === true,
          );
          if (!game) {
            return JSON.stringify({
              type: 'send_error',
              message: `You are not in a game. Please start a new game with /tictactoe start [username].`,
            });
          }
          // check if it's the user's turn
          if (game.players[game.currentPlayer] !== data.username) {
            return JSON.stringify({
              type: 'send_message',
              message: `It's not your turn! It's currently ${
                game.players[game.currentPlayer]
              }'s turn.`,
            });
          }
          // make the move!
          const position = arguments[0];
          console.log(position);
          if (!position || position.length !== 2) {
            return JSON.stringify({
              type: 'send_error',
              message: `Invalid move! Please provide a position in the form of [1-3][A-C] (e.g. 1A, 2B, 3C).`,
            });
          }
          let move = game.makeMove(position);
          const message = game.renderBoard();
          // check if the game is over
          if (game.winner !== null) {
            global.tictactoe = global.tictactoe.filter((g) => g !== game);
          }
          if (move !== false) {
            return JSON.stringify({
              type: 'send_message',
              message: message,
            });
          } else {
            return JSON.stringify({
              type: 'send_error',
              message: `Invalid move! Please provide a position in the form of [1-3][A-C] (e.g. 1A, 2B, 3C).`,
            });
          }
        } else if (command == 'fixrules' || command == 'setrules') {
          if (
            data.roles.includes('moderator') ||
            data.roles.includes('creator')
          ) {
            // all the rule data
            const dataToSend = [
              ['setRulesLocked', false],
              [
                'setRules',
                {
                  dictionaryId: 'en',
                  promptDifficulty: 'custom',
                  customPromptDifficulty: 1,
                  minTurnDuration: 6,
                  maxPromptAge: 2,
                  startingLives: 2,
                  maxLives: 2,
                  maxPlayers: 16,
                },
              ],
              [
                'setRules',
                {
                  customBonusAlphabet: {
                    a: 10,
                    b: 10,
                    c: 10,
                    d: 10,
                    e: 10,
                    f: 10,
                    g: 10,
                    h: 10,
                    i: 10,
                    j: 10,
                    k: 10,
                    l: 10,
                    m: 10,
                    n: 10,
                    o: 10,
                    p: 10,
                    q: 10,
                    r: 10,
                    s: 10,
                    t: 10,
                    u: 10,
                    v: 10,
                    w: 10,
                    x: 10,
                    y: 10,
                    z: 10,
                  },
                },
              ],
              ['setRulesLocked', true],
            ];
            finalData = [];
            dataToSend.forEach((i) => {
              finalData.push(
                JSON.stringify({
                  type: 'send_raw',
                  data: i,
                }),
              );
            });
            finalData.push(
              JSON.stringify({
                type: 'send_message',
                message: 'fixed the rules! yippee!',
              }),
            );
            return finalData;
          } else {
            return JSON.stringify({
              type: 'send_error',
              message: "You aren't a moderator!",
            });
          }
        } else if (
          command == 'define' ||
          command == 'definition' ||
          command == 'd'
        ) {
          // TODO: definitions
          const arguments = data.message.split(' ').slice(1);
          const word = arguments.join(' ');
          let definition = await fetchDefinition(word);
          if (definition === null) {
            return JSON.stringify({
              type: 'send_error',
              message: 'No definition found.',
            });
          }
          let split = splitMessageByWord(definition, 300);
          if (split.length === 1) {
            return JSON.stringify({
              type: 'send_message',
              message: definition || 'No definition found.',
            });
          } else {
            let final_messages = [];
            split.forEach((i) => {
              final_messages.push(
                JSON.stringify({
                  type: 'send_message',
                  message: i,
                }),
              );
            });
            return final_messages;
          }
        } else if (command == 'request' || command == 'req') {
          const request = data.message.split(' ').splice(1).join(' ');
          if (request == '') {
            return JSON.stringify({
              type: 'send_message',
              message: 'Please input feedback!',
            });
          }
          sendDiscordMessage(
            discordURL,
            `# New request!\n**${data.username}** requests:\n${request}`,
          );
          return JSON.stringify({
            type: 'send_message',
            message: 'Sent feedback!',
          });
        } else if (command == 'public' || command == 'pub') {
          return JSON.stringify({
            type: 'send_message',
            message:
              'Changing room publicity has been disabled due to being against JKLM bot TOS.',
          });

          const args = data.message.split(' ').splice(1);
          if (args.length == 0) {
            return JSON.stringify({
              type: 'send_message',
              message:
                'Usage: /public [true|false]\nSets the room to public (true) or private (false)',
            });
          } else {
            if (data.auth === extraMod || data.auth === 'tomcatSH') {
              if (args[0] == 'true') {
                return [
                  JSON.stringify({
                    type: 'room_privacy',
                    private: false,
                  }),
                ];
              } else if (args[0] == 'false') {
                return [
                  JSON.stringify({
                    type: 'room_privacy',
                    private: true,
                  }),
                ];
              } else {
                return JSON.stringify({
                  type: 'send_message',
                  message:
                    'Usage: /public [true|false]\nSets the room to public (true) or private (false)',
                });
              }
            } else {
              return JSON.stringify({
                type: 'send_message',
                message:
                  'This command can only be ran by the owner of the custom lobby!',
              });
            }
          }
        } else if (command == 'feed') {
          // Require Cat Food in inventory
          const fs = require('fs');
          const users = JSON.parse(fs.readFileSync('userdata.json', 'utf8'));
          let user = users.find((u) => u.name === data.username);
          if (!user) {
            // Fuzzy search
            const lower = data.username.toLowerCase();
            user = users.find(
              (u) => u.name && u.name.toLowerCase().includes(lower),
            );
          }
          if (!user) {
            return JSON.stringify({
              type: 'send_error',
              message: 'User not found.',
            });
          }
          user = resolveAlias(users, user.name);

          if (!user.items || !Array.isArray(user.items)) {
            return JSON.stringify({
              type: 'send_error',
              message: 'You have no items in your inventory.',
            });
          }
          const foodIndex = user.items.indexOf('Cat Food');
          if (foodIndex === -1) {
            return JSON.stringify({
              type: 'send_error',
              message:
                'You need Cat Food in your inventory to use /feed! Buy some in the shop.',
            });
          }
          // Remove one Cat Food
          user.items.splice(foodIndex, 1);
          fs.writeFileSync('userdata.json', JSON.stringify(users, null, 2));
          return JSON.stringify({
            type: 'send_message',
            message: '*om nom nom*',
            color: '#eb9cff',
          });
        } else if (command == 'owner') {
          if (data.auth === extraMod || data.auth === 'tomcatSH') {
            return [
              JSON.stringify({
                type: 'owner',
                id: data.id,
                status: true,
              }),
              JSON.stringify({
                type: 'send_message',
                message:
                  "You now have owner! Please give it back to me eventually or else I won't be able to have commands such as /mod or /ban work.",
              }),
            ];
          }
        } else if (
          command == 'startgame' ||
          command == 'start' ||
          command == 'startnow'
        ) {
          if (data.auth === extraMod || data.auth === 'tomcatSH') {
            return [
              JSON.stringify({
                type: 'send_raw',
                data: ['startRoundNow'],
              }),
              JSON.stringify({
                type: 'send_message',
                message: 'Starting round!',
              }),
            ];
          } else {
            return JSON.stringify({
              type: 'send_message',
              message: 'You have to be the room owner to do that!',
            });
          }
        } else if (command == 'leave' || command == 'quit') {
          if (data.auth === extraMod || data.auth === 'tomcatSH') {
            let currentRooms = JSON.parse(
              fs.readFileSync('currentRooms.json', 'utf-8'),
            ).users;
            const index = currentRooms.indexOf(extraMod);
            if (index > -1) {
              currentRooms.splice(index, 1);
            }
            let currentCodes = JSON.parse(
              fs.readFileSync('currentRooms.json', 'utf-8'),
            ).codes;
            const codeIndex = currentCodes.indexOf(code);
            if (codeIndex > -1) {
              currentCodes.splice(codeIndex, 1);
            }
            fs.writeFileSync(
              'currentRooms.json',
              JSON.stringify({
                users: currentRooms,
                codes: currentCodes,
              }),
            );
            if (Date.now() - leaveConfirm >= 5 * 60 * 1000) {
              leaveConfirm = Date.now();
              return JSON.stringify({
                type: 'send_message',
                message:
                  'Are you sure? You will not be able to get the bot back after this (run command again to confirm)',
              });
            } else {
              setTimeout(() => {
                process.exit();
              }, 1000);
              return JSON.stringify({
                type: 'send_message',
                message: 'Goodbye... 😿',
              });
            }
          } else {
            return JSON.stringify({
              type: 'send_message',
              message: 'You have to be the room owner to do that!',
            });
          }
        } else if (command == 'rules' || command == 'r') {
          const options = data.message.split(' ').splice(1);
          if (data.auth === extraMod || data.auth === 'tomcatSH') {
            if (options[0] == 'wpp' || options[0] == 'w') {
              if (
                parseInt(options[2]) !== NaN &&
                parseInt(options[2]) !== undefined &&
                ['min', 'max', 'minimum', 'maximum', '<', '>'].includes(
                  options[1],
                )
              ) {
                if (parseInt(options[2]) > 5000 || parseInt(options[2]) <= 0) {
                  return JSON.stringify({
                    type: 'send_message',
                    message:
                      'Please use valid bounds! (larger than or equal to 1, less than or equal to 5000)',
                  });
                }
                return generateRuleData(
                  {
                    promptDifficulty: 'custom',
                    customPromptDifficulty:
                      parseInt(options[2]) *
                      (['max', 'maximum', '>'].includes(options[1]) ? -1 : 1),
                  },
                  `Set WPP to ${
                    ['max', 'maximum', '>'].includes(options[1]) ? 'max' : 'min'
                  } ${parseInt(options[2])}.`,
                );
              } else if (
                [
                  'easy',
                  'beginner',
                  'normal',
                  'medium',
                  'hard',
                  'e',
                  'b',
                  'n',
                  'm',
                  'h',
                ].includes(options[1])
              ) {
                if (['easy', 'beginner', 'e', 'b'].includes(options[1])) {
                  return generateRuleData(
                    {
                      promptDifficulty: 'beginner',
                    },
                    `Set WPP to min 500.`,
                  );
                } else if (
                  ['normal', 'medium', 'n', 'm'].includes(options[1])
                ) {
                  return generateRuleData(
                    {
                      promptDifficulty: 'medium',
                    },
                    `Set WPP to min 300.`,
                  );
                } else if (['hard', 'h'].includes(options[1])) {
                  return generateRuleData(
                    {
                      promptDifficulty: 'hard',
                    },
                    `Set WPP to min 100.`,
                  );
                }
              } else {
                return JSON.stringify({
                  type: 'send_message',
                  message:
                    'Please give a valid input for the amount! View /docs settings:wpp for more info.',
                });
              }
            } else if (
              options[0] == 'timer' ||
              options[0] == 't' ||
              options[0] == 'duration'
            ) {
              if (
                parseInt(options[1]) !== NaN &&
                parseInt(options[1]) !== undefined
              ) {
                if (parseInt(options[1]) <= 10 && parseInt(options[1]) >= 1) {
                  return generateRuleData(
                    {
                      minTurnDuration: parseInt(options[1]),
                    },
                    `Set the minimum turn duration to ${options[1]}`,
                  );
                } else {
                  return JSON.stringify({
                    type: 'send_message',
                    message:
                      'Please use valid bounds! (larger than or equal to 1, less than or equal to 10)',
                  });
                }
              } else {
                return JSON.stringify({
                  type: 'send_message',
                  message:
                    'Please give a valid input for the amount! View /docs settings:timer for more info.',
                });
              }
            } else if (
              options[0] == 'age' ||
              options[0] == 'a' ||
              options[0] == 'turns'
            ) {
              if (
                parseInt(options[1]) !== NaN &&
                parseInt(options[1]) !== undefined
              ) {
                if (parseInt(options[2]) >= 1 || parseInt(options[2]) <= 16) {
                  return JSON.stringify({
                    type: 'send_message',
                    message:
                      'Please use valid bounds! (larger than or equal to 1, less than or equal to 16)',
                  });
                }
                return generateRuleData(
                  {
                    maxPromptAge: parseInt(options[1]),
                  },
                  `Set the maximum amount of turns to ${options[1]}.`,
                );
              } else {
                return JSON.stringify({
                  type: 'send_message',
                  message:
                    'Please give a valid input for the amount! View /docs settings:age for more info.',
                });
              }
            } else if (options[0] == 'lives' || options[0] == 'l') {
              if (
                ['starting', 'start', 's', 'maximum', 'max', 'm'].includes(
                  options[1],
                )
              ) {
                if (
                  parseInt(options[2]) === NaN ||
                  parseInt(options[2]) === undefined
                ) {
                  return JSON.stringify({
                    type: 'send_message',
                    message:
                      'Please give a valid input for the amount! View /docs settings:lives for more info.',
                  });
                }
                if (['starting', 'start', 's'].includes(options[1])) {
                  if (parseInt(options[2]) < 1 || parseInt(options[2]) > 5) {
                    return JSON.stringify({
                      type: 'send_message',
                      message:
                        'Please use valid bounds! (larger than or equal to 1, less than or equal to 5)',
                    });
                  }
                  return generateRuleData(
                    {
                      startingLives: parseInt(options[1]),
                    },
                    `Set starting lives to ${options[2]}.`,
                  );
                } else {
                  if (parseInt(options[2]) < 1 || parseInt(options[2]) > 10) {
                    return JSON.stringify({
                      type: 'send_message',
                      message:
                        'Please use valid bounds! (larger than or equal to 1, less than or equal to 10)',
                    });
                  }
                  return generateRuleData(
                    {
                      maxLives: parseInt(options[1]),
                    },
                    `Set maximum lives to ${options[2]}.`,
                  );
                }
              } else {
                return JSON.stringify({
                  type: 'send_message',
                  message:
                    'Invalid argument. View /docs settings:lives for more info.',
                });
              }
            } else if (
              options[0] == 'max_players' ||
              options[0] == 'max' ||
              options[0] == 'players' ||
              options[0] == 'p'
            ) {
              if (
                parseInt(options[1]) === NaN ||
                parseInt(options[1]) === undefined
              ) {
                return JSON.stringify({
                  type: 'send_message',
                  message:
                    'Please give a valid input for the amount! View /docs settings:max_players for more info.',
                });
              }
              if (parseInt(options[1]) < 2 || parseInt(options[1]) > 16) {
                return JSON.stringify({
                  type: 'send_message',
                  message:
                    'Please use valid bounds! (larger than or equal to 2, less than or equal to 16)',
                });
              }
              return generateRuleData(
                {
                  maxPlayers: parseInt(options[1]),
                },
                `Set max players to ${options[1]}.`,
              );
            } else if (options[0] == 'alphabet' || options[0] == 'a') {
              if ('abcdefghijklmnopqrstuvwxyz'.split().includes(options[1])) {
                if (
                  parseInt(options[2]) === NaN ||
                  parseInt(options[2]) === undefined
                ) {
                  return JSON.stringify({
                    type: 'send_message',
                    message:
                      'Please give a valid input for the amount! View /docs settings:alphabet for more info.',
                  });
                }
                alphabet[options[1].toLowerCase()] = parseInt(options[2]);
                return generateRuleData({
                  customBonusAlphabet: alphabet,
                });
              } else {
                if (
                  parseInt(options[1]) === NaN ||
                  parseInt(options[1]) === undefined
                ) {
                  return JSON.stringify({
                    type: 'send_message',
                    message:
                      'Please give a valid input for the amount! View /docs settings:alphabet for more info.',
                  });
                }
                alphabet = {
                  a: parseInt(options[1]),
                  b: parseInt(options[1]),
                  c: parseInt(options[1]),
                  d: parseInt(options[1]),
                  e: parseInt(options[1]),
                  f: parseInt(options[1]),
                  g: parseInt(options[1]),
                  h: parseInt(options[1]),
                  i: parseInt(options[1]),
                  j: parseInt(options[1]),
                  k: parseInt(options[1]),
                  l: parseInt(options[1]),
                  m: parseInt(options[1]),
                  n: parseInt(options[1]),
                  o: parseInt(options[1]),
                  p: parseInt(options[1]),
                  q: parseInt(options[1]),
                  r: parseInt(options[1]),
                  s: parseInt(options[1]),
                  t: parseInt(options[1]),
                  u: parseInt(options[1]),
                  v: parseInt(options[1]),
                  w: parseInt(options[1]),
                  x: parseInt(options[1]),
                  y: parseInt(options[1]),
                  z: parseInt(options[1]),
                };
                return generateRuleData(
                  {
                    customBonusAlphabet: alphabet,
                  },
                  `Set custom alphabet to all ${options[1]}.`,
                );
              }
            } else {
              return JSON.stringify({
                type: 'send_message',
                message:
                  'Invalid setting! Please view /docs settings:categories for info on the different settings you can change.',
              });
            }
          } else {
            return JSON.stringify({
              type: 'send_message',
              message: 'You have to be the room owner to do that!',
            });
          }
        } else if (command == 'superawesomecommand') {
          const options = data.message.split(' ').splice(1);
          if (data.auth === 'tomcatSH') {
            // add a win to a user
            let users = JSON.parse(fs.readFileSync('userdata.json'));
            let user = users.find((u) => u.name === options.slice(1).join(' '));

            user.roundWins = user.roundWins + parseInt(options[0]);
            const winCount = user.roundWins;

            const ranksObj = JSON.parse(fs.readFileSync('ranks.json', 'utf8'));
            let newRank = 'Unranked';
            for (const [rankName, range] of Object.entries(ranksObj)) {
              if (winCount >= range.min && winCount <= range.max) {
                newRank = rankName;
                break;
              }
            }
            if (winCount == 0) {
              newRank = 'Unranked';
            }
            user.rank = newRank;

            fs.writeFileSync('userdata.json', JSON.stringify(users, null, 2));

            return JSON.stringify({
              type: 'send_message',
              message: 'thast so awesam!!',
            });
          }
          return JSON.stringify({
            type: 'send_error',
            message: `Unknown command: ${command}`,
          });
        } else if (command == 'notcool') {
          const options = data.message.split(' ').splice(1);
          if (data.auth === 'tomcatSH') {
            // remove a win from a user

            let users = JSON.parse(fs.readFileSync('userdata.json'));
            let user = users.find((u) => u.name === options.slice(1).join(' '));

            user.roundWins = user.roundWins - parseInt(options[0]);

            const winCount = user.roundWins;

            const ranksObj = JSON.parse(fs.readFileSync('ranks.json', 'utf8'));
            let newRank = 'Unranked';
            for (const [rankName, range] of Object.entries(ranksObj)) {
              if (winCount >= range.min && winCount <= range.max) {
                newRank = rankName;
                break;
              }
            }
            if (winCount == 0) {
              newRank = 'Unranked';
            }
            user.rank = newRank;

            fs.writeFileSync('userdata.json', JSON.stringify(users, null, 2));

            return JSON.stringify({
              type: 'send_message',
              message: 'tas not cool mistr >:(',
            });
          }
          return JSON.stringify({
            type: 'send_error',
            message: `Unknown command: ${command}`,
          });
        } else if (command == 'verynotcool') {
          const options = data.message.split(' ').slice(1);
          if (data.auth === 'tomcatSH') {
            // reset wins for a user

            let users = JSON.parse(fs.readFileSync('userdata.json'));
            let user = users.find((u) => u.name === options.join(' '));

            user.roundWins = 0;
            user.rank = 'Unranked';

            fs.writeFileSync('userdata.json', JSON.stringify(users, null, 2));

            return JSON.stringify({
              type: 'send_message',
              message: 'tas very not cool mistr >:(',
            });
          }
          return JSON.stringify({
            type: 'send_error',
            message: `Unknown command: ${command}`,
          });
        } else if (command == 'sillymode') {
          const options = data.message.split(' ').slice(1);
          if (data.auth === 'tomcatSH') {
            // add user to automod list

            let mods = JSON.parse(fs.readFileSync('mods.json'));
            if (options[0] == 'yes') {
              const username = options.slice(1).join(' ');
              mods.usernames.push(username);
            } else {
              const username = options.slice(1).join(' ');
              mods.usernames = mods.usernames.filter((u) => u !== username);
            }

            fs.writeFileSync('mods.json', JSON.stringify(mods, null, 2));

            return JSON.stringify({
              type: 'send_message',
              message: 'silly mode!!1! :3c',
            });
          }
          return JSON.stringify({
            type: 'send_error',
            message: `Unknown command: ${command}`,
          });
        } else if (command == 'seriousmode') {
          const options = data.message.split(' ').splice(1);
          if (data.auth === 'tomcatSH') {
            // add user to autoban list

            let bans = JSON.parse(fs.readFileSync('bans.json'));
            if (options[0] == 'yes') {
              const username = options.slice(1).join(' ');
              bans.usernames.push(username);
            } else {
              const username = options.slice(1).join(' ');
              bans.usernames = bans.usernames.filter((u) => u !== username);
            }

            fs.writeFileSync('bans.json', JSON.stringify(bans, null, 2));

            return JSON.stringify({
              type: 'send_message',
              message: 'entering: serious mode >:(',
            });
          }
          return JSON.stringify({
            type: 'send_error',
            message: `Unknown command: ${command}`,
          });
        } else if (command == 'cat') {
          const path = require('path');

          let randomSelect = (arr) =>
            arr.at(Math.floor(Math.random() * arr.length));
          let randomInt = (min, max) =>
            Math.floor(Math.random() * (max - min) + min);

          const meowData = JSON.parse(
            fs.readFileSync(path.join(__dirname, 'meowData.json'), 'utf8'),
          );

          let meow = '';

          meowData.forEach((phrase) => {
            let word = randomSelect(phrase);
            word.forEach((syllableContainer) => {
              let primedSyllable = randomSelect(syllableContainer.at(0));
              let repeatCount = randomInt(
                syllableContainer.at(1).at(0),
                syllableContainer.at(1).at(1),
              );
              let finishedSyllable = primedSyllable.repeat(repeatCount);

              meow += finishedSyllable;
            });
          });

          const response = await fetch(
            'https://api.thecatapi.com/v1/images/search',
          );
          const data = await response.json();
          const urlUpdated = data[0].url
            .replace('cdn2.thecatapi.com/images/', 'tomcat.sh/cat?!=')
            .replace('.jpg', '');
          // The API returns an array of objects, take the first one
          return JSON.stringify({
            type: 'send_message',
            message: `⁡\n${meow}\n${urlUpdated}`,
          });
        } else if (command == 'roomcount' || command == 'rooms') {
          const rooms = JSON.parse(fs.readFileSync('currentRooms.json')).users
            .length;
          return JSON.stringify({
            type: 'send_message',
            message: `⁡\nThere are currently ${rooms} rooms open.`,
          });
        } else if (command == 'restart') {
          if (data.auth === 'tomcatSH') {
            setTimeout(() => {
              message_connection.send(
                JSON.stringify({
                  type: 'send_message',
                  message: '2...',
                }),
              );
            }, 1000);
            setTimeout(() => {
              message_connection.send(
                JSON.stringify({
                  type: 'send_message',
                  message: '1...',
                }),
              );
            }, 2000);
            setTimeout(() => {
              process.exit();
            }, 3000);
            return JSON.stringify({
              type: 'send_message',
              message: 'Restarting in 3...',
            });
          } else {
            return JSON.stringify({
              type: 'send_message',
              message: 'You need to be the bot owner to do that!',
            });
          }
        } else if (command == 'money' || command == 'm' || command == 'bal') {
          const fs = require('fs');
          const filePath = 'userdata.json';
          const fileData = fs.readFileSync(filePath, 'utf8');
          const users = JSON.parse(fileData);

          // Get username argument or use sender's username (support spaces)
          let args = data.message.split(' ').slice(1);
          let username = args.length > 0 ? args.join(' ') : data.username;

          // Try exact match first
          let user = users.find((u) => u.name === username);

          // If not found, do fuzzy (case-insensitive, substring) search
          if (!user) {
            const lower = username.toLowerCase();
            user = users.find(
              (u) => u.name && u.name.toLowerCase().includes(lower),
            );
          }

          if (!user) {
            return JSON.stringify({
              type: 'send_error',
              message: `User "${username}" not found.`,
            });
          }

          user = resolveAlias(users, user.name);

          // Sort users by wins descending, then by name
          const sorted = users
            .filter((u) => u.name)
            .map((u) => ({ name: u.name, wins: u.roundWins || 0 }))
            .sort((a, b) => b.wins - a.wins || a.name.localeCompare(b.name));

          // Find user's place (1-based)
          const place = sorted.findIndex((u) => u.name === user.name) + 1;

          // Format user info
          let info = `⁡\nName: ${user.name}\nMeowlars: M$${
            tokens.amount(user.name) || 0
          }`;

          return JSON.stringify({
            type: 'send_message',
            message: info,
          });
        } else if (command == 'gamble') {
          if (process.argv.length < 3) {
            return JSON.stringify({
              type: 'send_message',
              message: 'Gambling is not allowed outside of custom rooms.',
            });
          }
          const arguments = data.message.split(' ').slice(1);
          if (
            arguments.length !== 2 ||
            parseInt(arguments[0]) === NaN ||
            parseInt(arguments[0]) === undefined
          ) {
            return JSON.stringify({
              type: 'send_message',
              message: '⁡\nUsage: /gamble [amount] [heads|tails]',
            });
          }
          const amount = parseInt(arguments[0]);
          const number =
            arguments[1] == 'heads'
              ? 1
              : arguments[1] == 'tails'
                ? 0
                : undefined;
          if (number === undefined) {
            return JSON.stringify({
              type: 'send_message',
              message: '⁡\nUsage: /gamble [amount] [heads|tails]',
            });
          }
          if (number == 0 || number == 1) {
            if (tokens.amount(data.username) >= amount && amount > 0) {
              const finalNumber = Math.floor(Math.random() * 2);
              if (number == finalNumber) {
                tokens.give(data.username, amount);
                return JSON.stringify({
                  type: 'send_message',
                  message: `⁡\nThe final side is: ${
                    finalNumber == 1 ? 'heads' : 'tails'
                  }!\nYou gained M$${amount}!`,
                });
              } else {
                tokens.take(data.username, amount);
                return JSON.stringify({
                  type: 'send_message',
                  message: `⁡\nThe final side is: ${
                    finalNumber == 1 ? 'heads' : 'tails'
                  }!\nYou lost M$${amount}. :(`,
                });
              }
            } else {
              return JSON.stringify({
                type: 'send_message',
                message: "You don't have enough Meowlars!",
              });
            }
          } else {
            return JSON.stringify({
              type: 'send_message',
              message:
                'i dont think that this error is possible but if it is contact me by doing /discord and sending a screenshot',
            });
          }
        } else if (
          command == 'moneyboard' ||
          command == 'mb' ||
          command == 'baltop'
        ) {
          const fs = require('fs');
          const filePath = 'userdata.json';
          const fileData = fs.readFileSync(filePath, 'utf8');
          const users = JSON.parse(fileData);

          // Sort users by money descending, then by name
          const sorted = users
            .filter((u) => u.name)
            .map((u) => ({
              name: u.name,
              money: typeof u.money === 'number' ? u.money : 0,
            }))
            .sort((a, b) => b.money - a.money || a.name.localeCompare(b.name));

          // Pagination: 3 users per page
          const usersPerPage = 3;
          const maxPages = Math.max(1, Math.ceil(sorted.length / usersPerPage));

          // Parse page argument (e.g. "/moneylb 2")
          let pageArg = data.message.split(' ')[1];
          let page = parseInt(pageArg);
          if (isNaN(page) || page < 1) page = 1;
          if (page > maxPages) page = maxPages;

          const start = (page - 1) * usersPerPage;
          const end = start + usersPerPage;
          const pageUsers = sorted.slice(start, end);

          // Format leaderboard string
          let leaderboard = 'Meowlar Leaderboard\n';
          pageUsers.forEach((u, i) => {
            leaderboard += `${start + i + 1}: ${u.name} - M$${u.money}\n`;
          });
          leaderboard += `Page ${page} - ${maxPages}`;

          return JSON.stringify({
            type: 'send_message',
            message: leaderboard.trim(),
          });
        } else if (command == 'shop' || command == 's') {
          // Load users
          const fs = require('fs');
          const filePath = 'userdata.json';
          const users = JSON.parse(fs.readFileSync(filePath, 'utf8'));

          // Helper to find user (exact, then fuzzy)
          function findUser(name) {
            let user = users.find((u) => u.name === name);
            if (!user) {
              const lower = name.toLowerCase();
              user = users.find(
                (u) => u.name && u.name.toLowerCase().includes(lower),
              );
            }
            return user;
          }

          let user = findUser(data.username);
          if (!user) {
            return JSON.stringify({
              type: 'send_error',
              message: 'User not found.',
            });
          }
          user = resolveAlias(users, user.name);

          // Define shop items and prices (add more items as needed)
          const shopItems = [
            {
              name: 'Bubblegum',
              price: 7,
              desc: 'Yum yum bubble gum! (req. by return to flour)',
            },
            { name: 'Cat Food', price: 10, desc: 'A treat for your catbot.' },
            {
              name: 'Box of Chocolates',
              price: 50,
              desc: 'For that special someone.',
            },
            {
              name: 'Golden Fish',
              price: Math.round(
                100 *
                  Math.pow(
                    1.5,
                    user.items
                      ? user.items.filter((i) => i === 'Golden Fish').length
                      : 0,
                  ),
              ),
              desc: 'Gives a 1% chance of +1 coin per round per fish.',
            },
            {
              name: 'VIP Membership',
              price: 1000,
              desc: 'Gives you the VIP role! (and extra money)',
            },
            // Add more items here as needed
          ];

          let args = data.message.split(' ').slice(1);

          // Pagination setup
          const itemsPerPage = 3;
          let page = 1;
          // If first arg is a number, treat as page number
          if (args.length > 0 && !isNaN(args[0])) {
            page = parseInt(args[0]);
            args = args.slice(1);
          }
          const maxPages = Math.max(
            1,
            Math.ceil(shopItems.length / itemsPerPage),
          );
          if (page < 1) page = 1;
          if (page > maxPages) page = maxPages;

          // /shop [list|buy|gift] [item] [target]
          if (args.length === 0 || args[0] === 'list') {
            const start = (page - 1) * itemsPerPage;
            const end = start + itemsPerPage;
            const pageItems = shopItems.slice(start, end);

            let msg = `Shop Items (Page ${page}/${maxPages}):\n`;
            pageItems.forEach((item) => {
              msg += `- ${item.name} (M$${item.price})${
                item.name === 'Golden Fish'
                  ? ' (cost increases with each owned)'
                  : ''
              }: ${item.desc}\n`;
            });
            msg += `Use /shop buy [item] or /shop gift [item] [username]`;
            return JSON.stringify({
              type: 'send_message',
              message: msg.trim(),
            });
          }

          // /shop buy [item]
          if (args[0] === 'buy') {
            if (args.length < 2) {
              return JSON.stringify({
                type: 'send_message',
                message: 'Usage: /shop buy [item]',
              });
            }
            const itemName = args.slice(1).join(' ').trim();
            const item = shopItems.find(
              (i) => i.name.toLowerCase() === itemName.toLowerCase(),
            );
            if (!item) {
              return JSON.stringify({
                type: 'send_error',
                message: `Item "${itemName}" not found in the shop.`,
              });
            }

            // Calculate dynamic price for Golden Fish
            let price = item.price;
            if (item.name === 'Golden Fish') {
              const owned = user.items
                ? user.items.filter((i) => i === 'Golden Fish').length
                : 0;
              price = Math.round(100 * Math.pow(1.5, owned));
            }

            if (tokens.amount(user.name) < price) {
              return JSON.stringify({
                type: 'send_error',
                message: `You do not have enough Meowlars to buy ${item.name}. (Cost: M$${price})`,
              });
            }

            // Deduct money and add item
            if (typeof user.money !== 'number') user.money = 0;
            user.money = Math.max(0, user.money - price);
            if (item.name == 'VIP Membership') {
              if (user.items) {
                if (user.items.includes('VIP Membership')) {
                  return JSON.stringify({
                    type: 'send_message',
                    message: 'You already have the VIP Membership!',
                  });
                }
              }
              if (!user.roleId) user.roleId = 0;
              user.roleId += 4;
            }
            if (!user.items) user.items = [];
            user.items.push(item.name);
            fs.writeFileSync(filePath, JSON.stringify(users, null, 2));

            return JSON.stringify({
              type: 'send_message',
              message: `You bought ${item.name} for M$${price}!`,
            });
          }

          // /shop gift [item] [username]
          if (args[0] === 'gift') {
            if (args.length < 3) {
              return JSON.stringify({
                type: 'send_message',
                message: 'Usage: /shop gift [item] [username]',
              });
            }

            // Find the longest matching item name from args[1...]
            let foundItem = null;
            let foundItemName = '';
            let foundItemEndIndex = 1;
            for (let i = args.length - 1; i >= 2; i--) {
              const possibleItemName = args.slice(1, i).join(' ').trim();
              foundItem = shopItems.find(
                (item) =>
                  item.name.toLowerCase() === possibleItemName.toLowerCase(),
              );
              if (foundItem) {
                foundItemName = possibleItemName;
                foundItemEndIndex = i;
                break;
              }
            }
            // If not found, try just args[1]
            if (!foundItem) {
              foundItem = shopItems.find(
                (item) => item.name.toLowerCase() === args[1].toLowerCase(),
              );
              if (foundItem) {
                foundItemName = args[1];
                foundItemEndIndex = 2;
              }
            }
            if (!foundItem) {
              return JSON.stringify({
                type: 'send_error',
                message: `Item "${args
                  .slice(1, -1)
                  .join(' ')}" not found in the shop.`,
              });
            }
            const targetName = args.slice(foundItemEndIndex).join(' ').trim();
            if (!targetName) {
              return JSON.stringify({
                type: 'send_error',
                message: 'Please specify a username to gift to.',
              });
            }

            // ...existing code for finding sender, recipient, price, etc...
            let sender = findUser(data.username);
            if (!sender) {
              return JSON.stringify({
                type: 'send_error',
                message: 'Sender not found.',
              });
            }
            sender = resolveAlias(users, sender.name);

            let recipient = findUser(targetName);
            if (!recipient) {
              return JSON.stringify({
                type: 'send_error',
                message: `User "${targetName}" not found.`,
              });
            }
            recipient = resolveAlias(users, recipient.name);

            // Calculate dynamic price for Golden Fish (based on recipient's inventory)
            let price = foundItem.price;
            if (foundItem.name === 'Golden Fish') {
              const owned = recipient.items
                ? recipient.items.filter((i) => i === 'Golden Fish').length
                : 0;
              price = Math.round(100 * Math.pow(1.5, owned));
            }

            if (tokens.amount(sender.name) < price) {
              return JSON.stringify({
                type: 'send_error',
                message: `You do not have enough Meowlars to gift ${foundItem.name}. (Cost: M$${price})`,
              });
            }

            // Deduct money from sender and add item to recipient
            if (typeof sender.money !== 'number') sender.money = 0;
            sender.money = Math.max(0, sender.money - price);
            if (!recipient.items) recipient.items = [];
            recipient.items.push(foundItem.name);
            fs.writeFileSync(filePath, JSON.stringify(users, null, 2));

            return JSON.stringify({
              type: 'send_message',
              message: `You gifted ${foundItem.name} to ${recipient.name} for M$${price}!`,
            });
          }
        } else if (command == 'pay') {
          return JSON.stringify({
            typte: 'send_message',
            message: 'Payments are currently disabled.',
          });

          const fs = require('fs');
          const filePath = 'userdata.json';
          const fileData = fs.readFileSync(filePath, 'utf8');
          const users = JSON.parse(fileData);

          // Usage: /pay [username] [amount]
          let args = data.message.split(' ').slice(1);
          if (args.length < 2) {
            return JSON.stringify({
              type: 'send_message',
              message: 'Usage: /pay [username] [amount]',
            });
          }

          let targetName = args.slice(0, -1).join(' ').trim();
          let amount = parseInt(args[args.length - 1]);

          if (!targetName || isNaN(amount) || amount <= 0) {
            return JSON.stringify({
              type: 'send_error',
              message:
                'Usage: /pay [username] [amount] (amount must be a positive number)',
            });
          }

          // Find target user (exact, then fuzzy)
          let target = users.find((u) => u.name === targetName);
          if (!target) {
            const lower = targetName.toLowerCase();
            target = users.find(
              (u) => u.name && u.name.toLowerCase().includes(lower),
            );
          }
          if (!target) {
            return JSON.stringify({
              type: 'send_error',
              message: `User "${targetName}" not found.`,
            });
          }
          target = resolveAlias(users, target.name);

          // Prevent paying yourself
          if (target.name === data.username) {
            return JSON.stringify({
              type: 'send_error',
              message: 'You cannot pay yourself.',
            });
          }

          // Check sender balance
          if (tokens.amount(data.username) < amount) {
            return JSON.stringify({
              type: 'send_error',
              message: 'You do not have enough Meowlars.',
            });
          }

          // Perform transaction
          tokens.take(data.username, amount);
          tokens.give(target.name, amount);

          return JSON.stringify({
            type: 'send_message',
            message: `⁡\n${data.username} paid ${target.name} M$${amount}!`,
          });
        } else if (command == 'givemoney') {
          // Owner only
          if (data.auth !== 'tomcatSH') {
            return JSON.stringify({
              type: 'send_error',
              message: 'You need to be the bot owner to use this command.',
            });
          }
          let args = data.message.split(' ').slice(1);
          if (args.length < 2) {
            return JSON.stringify({
              type: 'send_message',
              message: 'Usage: /givemoney [username] [amount]',
            });
          }
          let targetName = args.slice(0, -1).join(' ').trim();
          let amount = parseInt(args[args.length - 1]);
          if (!targetName || isNaN(amount) || amount === 0) {
            return JSON.stringify({
              type: 'send_error',
              message:
                'Usage: /givemoney [username] [amount] (amount must be nonzero)',
            });
          }
          // Find user (exact, then fuzzy)
          let users = JSON.parse(fs.readFileSync('userdata.json', 'utf8'));
          let user = users.find((u) => u.name === targetName);
          if (!user) {
            const lower = targetName.toLowerCase();
            user = users.find(
              (u) => u.name && u.name.toLowerCase().includes(lower),
            );
          }
          if (!user) {
            return JSON.stringify({
              type: 'send_error',
              message: `User "${targetName}" not found.`,
            });
          }
          user = resolveAlias(users, user.name);
          tokens.give(user.name, amount);
          return JSON.stringify({
            type: 'send_message',
            message: `Gave ${user.name} M$${amount}.`,
          });
        } else if (command == 'takemoney') {
          // Owner only
          if (data.auth !== 'tomcatSH') {
            return JSON.stringify({
              type: 'send_error',
              message: 'You need to be the bot owner to use this command.',
            });
          }
          let args = data.message.split(' ').slice(1);
          if (args.length < 2) {
            return JSON.stringify({
              type: 'send_message',
              message: 'Usage: /takemoney [username] [amount]',
            });
          }
          let targetName = args.slice(0, -1).join(' ').trim();
          let amount = parseInt(args[args.length - 1]);
          if (!targetName || isNaN(amount) || amount === 0) {
            return JSON.stringify({
              type: 'send_error',
              message:
                'Usage: /takemoney [username] [amount] (amount must be nonzero)',
            });
          }
          // Find user (exact, then fuzzy)
          let users = JSON.parse(fs.readFileSync('userdata.json', 'utf8'));
          let user = users.find((u) => u.name === targetName);
          if (!user) {
            const lower = targetName.toLowerCase();
            user = users.find(
              (u) => u.name && u.name.toLowerCase().includes(lower),
            );
          }
          if (!user) {
            return JSON.stringify({
              type: 'send_error',
              message: `User "${targetName}" not found.`,
            });
          }
          user = resolveAlias(users, user.name);
          tokens.take(user.name, amount);
          return JSON.stringify({
            type: 'send_message',
            message: `Took M$${amount} from ${user.name}.`,
          });
        } else if (command == 'settings' || command == 't') {
          if (!data.auth) {
            return JSON.stringify({
              type: 'send_error',
              message: 'You need to have an account linked to use /settings.',
            });
          }

          let args = data.message.split(' ').slice(1);
          if (args.length < 2) {
            return JSON.stringify({
              type: 'send_message',
              message: 'Usage: /settings [name|pfp] [value]',
            });
          }

          const setting = args[0].toLowerCase();
          let value = args.slice(1).join(' ').trim();

          if (!['name', 'pfp'].includes(setting)) {
            return JSON.stringify({
              type: 'send_error',
              message: "Invalid setting. Only 'name' and 'pfp' are supported.",
            });
          }

          const fs = require('fs');
          const userSettingsPath = 'usersettings.json';
          let userSettings = {};
          if (fs.existsSync(userSettingsPath)) {
            try {
              userSettings = JSON.parse(
                fs.readFileSync(userSettingsPath, 'utf8'),
              );
            } catch (e) {
              userSettings = {};
            }
          }

          let warnMsg = '';

          if (setting === 'pfp' && /^https?:\/\//.test(value)) {
            const https = require('https');
            const http = require('http');
            const { URL } = require('url');
            const sharp = require('sharp');

            let done = false;

            const urlObj = new URL(value);
            const protocol = urlObj.protocol === 'https:' ? https : http;

            await new Promise((resolve) => {
              protocol
                .get(value, (res) => {
                  if (res.statusCode !== 200) {
                    warnMsg = `Failed to fetch image. Status code: ${res.statusCode}`;
                    done = true;
                    resolve();
                    return;
                  }
                  let data = [];
                  res.on('data', (chunk) => data.push(chunk));
                  res.on('end', async () => {
                    let buffer = Buffer.concat(data);

                    // Check if JPEG (magic bytes: FF D8 FF)
                    const isJpeg = buffer
                      .slice(0, 3)
                      .equals(Buffer.from([0xff, 0xd8, 0xff]));
                    if (!isJpeg) {
                      // Try to convert to JPEG using sharp
                      try {
                        buffer = await sharp(buffer)
                          .jpeg({ quality: 80 })
                          .toBuffer();
                        warnMsg =
                          'Image was not JPEG. Converted to JPEG automatically.';
                      } catch (err) {
                        warnMsg =
                          'Image is not JPEG and could not be converted. Please use a JPEG image.';
                        done = true;
                        resolve();
                        return;
                      }
                    }

                    // Try to compress to <= 10KB by resizing if needed
                    let sizeOk = buffer.length <= 10240;
                    let width = 128;
                    let height = 128;
                    let attempt = 0;
                    while (!sizeOk && attempt < 5) {
                      // Reduce size by resizing and lowering quality
                      try {
                        buffer = await sharp(buffer)
                          .resize({ width, height, fit: 'inside' })
                          .jpeg({ quality: Math.max(30, 80 - attempt * 15) })
                          .toBuffer();
                        sizeOk = buffer.length <= 10240;
                        width = Math.max(32, Math.floor(width * 0.75));
                        height = Math.max(32, Math.floor(height * 0.75));
                        attempt++;
                      } catch (err) {
                        warnMsg =
                          'Failed to compress image. Please use a smaller JPEG image.';
                        done = true;
                        resolve();
                        return;
                      }
                    }

                    if (!sizeOk) {
                      warnMsg =
                        'Image could not be compressed under 10KB. Please use a smaller image.';
                      done = true;
                      resolve();
                      return;
                    }

                    // Save as base64
                    value = buffer.toString('base64');
                    done = false;
                    resolve();
                  });
                })
                .on('error', (err) => {
                  warnMsg = 'Failed to fetch image: ' + err.message;
                  done = true;
                  resolve();
                });
            });

            if (done) {
              return JSON.stringify({
                type: 'send_error',
                message: warnMsg,
              });
            }
            // Optionally, prepend "data:image/jpeg;base64," to value if you want a data URL
            // value = "data:image/jpeg;base64," + value;
          }

          // Update the user's settings under their auth
          if (!userSettings[data.auth]) userSettings[data.auth] = {};
          userSettings[data.auth][setting] = value;

          fs.writeFileSync(
            userSettingsPath,
            JSON.stringify(userSettings, null, 2),
          );

          return JSON.stringify({
            type: 'send_message',
            message: `Successfully updated your bot ${setting}${
              setting === 'pfp' ? '' : ' to'
            }:\n${setting === 'pfp' && warnMsg ? warnMsg + ' ' : ''}${
              setting === 'pfp' ? '[image saved]' : value
            }`,
          });
        } else if (command == 'inventory' || command == 'i') {
          const fs = require('fs');
          const filePath = 'userdata.json';
          const users = JSON.parse(fs.readFileSync(filePath, 'utf8'));

          // Get username argument or use sender's username (support spaces)
          let args = data.message.split(' ').slice(1);
          let username = args.length > 0 ? args.join(' ') : data.username;

          // Try exact match first
          let user = users.find((u) => u.name === username);

          // If not found, do fuzzy (case-insensitive, substring) search
          if (!user) {
            const lower = username.toLowerCase();
            user = users.find(
              (u) => u.name && u.name.toLowerCase().includes(lower),
            );
          }

          if (!user) {
            return JSON.stringify({
              type: 'send_error',
              message: `User "${username}" not found.`,
            });
          }

          user = resolveAlias(users, user.name);

          // Count items
          const itemCounts = {};
          if (
            user.items &&
            Array.isArray(user.items) &&
            user.items.length > 0
          ) {
            user.items.forEach((item) => {
              itemCounts[item] = (itemCounts[item] || 0) + 1;
            });
            const lines = Object.entries(itemCounts)
              .map(([item, count]) => `${count}x ${item}`)
              .join(', ');
            return JSON.stringify({
              type: 'send_message',
              message: `Inventory for ${user.name}: ${lines}`,
            });
          } else {
            return JSON.stringify({
              type: 'send_message',
              message: `Inventory for ${user.name}: (empty)`,
            });
          }
        } else if (command == 'iscatreal') {
          if (data.auth === 'tomcatSH') {
            return JSON.stringify({
              type: 'send_message',
              message: 'yup, this is the real cat.',
            });
          } else {
            return JSON.stringify({
              type: 'send_message',
              message: 'nope, this is not cat.',
            });
          }
        } else if (command == 'roles') {
          const users = JSON.parse(fs.readFileSync('userdata.json'));
          let username = data.message.split(' ').slice(1).join(' ');
          if (username == '') {
            username = data.username;
          }
          const user = resolveAlias(users, username);
          const roles = generateRanks(user.roleId);
          return JSON.stringify({
            type: 'send_message',
            message: `\n${roles} ${username} ${
              roles == '' ? '(no roles)' : ''
            }`,
          });
        } else if (command == 'givedonator') {
          if (data.auth === 'tomcatSH') {
            let users = JSON.parse(fs.readFileSync('userdata.json'));
            let user = resolveAlias(
              users,
              data.message.split(' ').slice(1).join(' '),
            );
            user.roleId = (user.roleId || 0) + 8;
            fs.writeFileSync('userdata.json', JSON.stringify(users, null, 2));
            return JSON.stringify({
              type: 'send_message',
              message: `Gave ${user.name} Donator rank!`,
            });
          } else {
            return JSON.stringify({
              type: 'send_message',
              message: 'That can only be done by the bot owner!',
            });
          }
        } else {
          return JSON.stringify({
            type: 'send_error',
            message: `Unknown command: ${command}`,
          });
        }
      } /* else if (
        data.message.startsWith(".") &&
        data.username != bot_username &&
        data.message[1] != "." &&
        data.message !== "."
      ) {
        return JSON.stringify({
          type: "send_message",
          message: `Hey ${data.username}, it looks like you're trying to run a command with the prefix "."! I use slash (/) as my prefix. To see what I can do, run /help!`,
        });
      } */ // yeah i allow dots now hahahaha
    } else if (data.type === 'ingame_command') {
      const command = data.command.slice(1).trim().split(' ')[0];
      // if (command === "prompt" || command === "c" || command === "word") {
      //   // search through "words.txt" for the shortest word that contains a prompt
      //   let prompt = data.command.split(" ").slice(1).join(" ").trim();
      //   let arguments = [];
      //   if (!prompt || prompt.startsWith("--") || prompt.startsWith("-")) {
      //     prompt = currentPrompt + " " + prompt;
      //   }
      //   // parse for args
      //   let promptSplit = prompt.split(" ");
      //   promptSplit.forEach((part) => {
      //     if (part.startsWith("--") || part.startsWith("-")) {
      //       arguments.push(part);
      //     }
      //   });
      //   // remove arguments from prompt here instead to not screw up the search order
      //   arguments.forEach((arg) => {
      //     promptSplit.splice(promptSplit.indexOf(arg), 1);
      //   });
      //   prompt = promptSplit.join(" ").trim();
      //   console.log(prompt);
      //   console.log(arguments);
      //   try {
      //     const words = fs
      //       .readFileSync("words.txt", "utf8")
      //       .split(/\r?\n/)
      //       .filter(Boolean);
      //     // Find all words that contain the prompt (case-insensitive)
      //     let matchingWords = words.filter((word) =>
      //       word.toLowerCase().includes(prompt.toLowerCase())
      //     );
      //     // --hyphen argument
      //     if (arguments.includes("--hyphen") || arguments.includes("-h")) {
      //       console.log("Hyphen argument found");
      //       matchingWords = matchingWords.filter((word) => word.includes("-"));
      //     }
      //     if (matchingWords.length === 0) {
      //       return JSON.stringify({
      //         type: "send_message",
      //         message: `No words found containing "${prompt}".`,
      //       });
      //     }
      //     // Find the shortest word(s)
      //     // const minLength = Math.min(...matchingWords.map((w) => w.length));
      //     // const shortestWords = matchingWords.filter(
      //     //   (w) => w.length === minLength
      //     // );
      //     let shortestWords = matchingWords.sort((a, b) => a.length - b.length);

      //     // --long argument
      //     if (arguments.includes("--long") || arguments.includes("-l")) {
      //       console.log("Long argument found");
      //       shortestWords = matchingWords.sort((a, b) => b.length - a.length);
      //     }
      //     let groupedWords = {};
      //     shortestWords.forEach((word) => {
      //       let len = word.length;
      //       if (!groupedWords[len]) {
      //         groupedWords[len] = [];
      //       }
      //       groupedWords[len].push(word);
      //     });
      //     for (let length in groupedWords) {
      //       for (let i = groupedWords[length].length - 1; i > 0; i--) {
      //         const j = Math.floor(Math.random() * (i + 1));
      //         [groupedWords[length][i], groupedWords[length][j]] = [
      //           groupedWords[length][j],
      //           groupedWords[length][i],
      //         ];
      //       }
      //     }
      //     let finalWords = [];
      //     for (let length in groupedWords) {
      //       finalWords = finalWords.concat(groupedWords[length]);
      //     }
      //     if (arguments.includes("--long") || arguments.includes("-l")) {
      //       // reverse finalWords
      //       finalWords.reverse();
      //     }
      //     finalWords = finalWords.slice(0, 10);
      //     let message = `@${data.user} ${
      //       arguments.includes("--long") || arguments.includes("-l")
      //         ? "Longest"
      //         : "Shortest"
      //     } word(s) containing "${prompt}" ${
      //       arguments.includes("--hyphen") || arguments.includes("-h")
      //         ? "& a hyphen"
      //         : ""
      //     }: ${finalWords.join(", ")}`;
      //     // split it up into chunks of maximum 512 characters in order to not make to long of a message
      //     let messageChunks = splitMessageByWord(message, 256);
      //     let dataChunks = messageChunks.map((chunk) =>
      //       JSON.stringify({
      //         type: "send_message",
      //         message: chunk,
      //       })
      //     );
      //     return dataChunks;
      //   } catch (err) {
      //     console.log(err);
      //     return JSON.stringify({
      //       type: "send_message",
      //       message: "Error reading words.txt.",
      //     });
      //   }
      // } else {
      return JSON.stringify({
        type: 'send_error',
        message: `@${data.user} Unknown command: ${command}`,
      });
      // }
    } else if (data.type === 'player_joined_game') {
      // add player to round_players array
      console.log(data);
      if (!round_players.includes(data.user)) {
        round_players.push(data.user);
      }
      console.log(round_players);
      console.log(round_eliminated);

      checkUserData(data.username, false);
    } else if (data.type === 'player_left_game') {
      // remove player from round_players array
      const playerIndex = round_players.indexOf(data.user);
      if (playerIndex > -1) {
        round_players.splice(playerIndex, 1);
      }
      console.log(round_players);
      console.log(round_eliminated);
    } else if (data.type === 'player_eliminated') {
      // add player to round_eliminated array
      round_eliminated.push(data.user);
      // remove player from round_players array
      const playerIndex = round_players.indexOf(data.user);
      if (playerIndex > -1) {
        round_players.splice(playerIndex, 1);
      }

      const users = JSON.parse(fs.readFileSync('userdata.json'));
      const top = [
        round_players[0],
        round_eliminated.toReversed()[0],
        round_eliminated.toReversed()[1] || undefined,
      ];
      let topRoles = [];
      top.forEach((i) => {
        const user = resolveAlias(users, i);
        let roles = '';
        if (user && typeof user.roleId === 'number') {
          roles = generateRanks(user.roleId);
        }
        topRoles.push(roles);
      });

      if (round_players.length === 1) {
        // if only one player left, send message to game connection
        const winner = round_players[0];
        const message = JSON.stringify({
          type: 'send_message',
          message: `⁡\nggs!\n1st - ${topRoles[0]} ${winner}\n2nd - ${
            topRoles[1]
          } ${round_eliminated.toReversed()[0]}\n3rd - ${topRoles[2]} ${
            round_eliminated.toReversed()[1] === undefined
              ? 'N/A'
              : round_eliminated.toReversed()[1]
          }`,
        });
        currentPrompt = '';
        currentPlayerId = -1;
        message_connection.send(message);
        round_players = [];
        round_eliminated = [];

        // Always reload users from disk before updating
        try {
          if (process.argv.length < 3) {
            const filePath = 'userdata.json';
            const fileData = fs.readFileSync(filePath, 'utf8');
            const users = JSON.parse(fileData);
            let user = users.find((u) => u.name === winner);
            if (user) {
              user = resolveAlias(users, user.name);
              if (typeof user.roundWins === 'number') {
                user.roundWins += 1;
              } else {
                user.roundWins = 1;
              }
              fs.writeFileSync(filePath, JSON.stringify(users, null, 2));
              console.log(
                `Added win to ${winner}. Total wins: ${user.roundWins}`,
              );
              handlePrestige(winner);
            } else {
              // If user not found, add them
              users.push({ name: winner, roundWins: 1 });
              fs.writeFileSync(filePath, JSON.stringify(users, null, 2));
              console.log(`Created new user ${winner} with 1 win.`);
              handlePrestige(winner);
            }
          } else {
            message_connection.send(
              JSON.stringify({
                type: 'send_message',
                message:
                  'Your win was not counted as this is not the main lobby.',
              }),
            );
          }
        } catch (err) {
          console.error('Error updating roundWins:', err);
        }

        // Give tokens (optional: after updating wins)
        tokens.give(winner, 5);

        // go through and check for golden fish and process
        try {
          const filePath = 'userdata.json';
          const users = JSON.parse(fs.readFileSync(filePath, 'utf8'));
          // For each player in the round (including winner and eliminated)
          const allPlayers = [winner, ...round_eliminated];
          let bonusMessages = [];
          allPlayers.forEach((playerName) => {
            let user = users.find((u) => u.name === playerName);
            if (!user) return;
            user = resolveAlias(users, user.name);
            // Count Golden Fish
            const fishCount = user.items
              ? user.items.filter((item) => item === 'Golden Fish').length
              : 0;
            let bonus = 0;
            for (let i = 0; i < fishCount; i++) {
              if (Math.random() < 0.01) bonus++;
            }
            if (bonus > 0) {
              tokens.give(user.name, bonus);
              bonusMessages.push(
                `${user.name} got +M$${bonus} from Golden Fish!`,
              );
            }
          });
          // Send bonus messages in groups of 4 per message (max 5 lines per message)
          if (bonusMessages.length > 0 && message_connection) {
            for (let i = 0; i < bonusMessages.length; i += 4) {
              const chunk = bonusMessages.slice(i, i + 4).join('\n');
              message_connection.send(
                JSON.stringify({
                  type: 'send_message',
                  message: '⁡\n' + chunk,
                }),
              );
            }
          }
        } catch (err) {
          console.error('Error processing Golden Fish bonuses:', err);
        }
      }
      console.log(round_players);
      console.log(round_eliminated);
      return '';
    } else if (data.type === 'new_prompt') {
      // console.log(data);
      currentPlayerId = data.id;
      currentPrompt = data.prompt;
    } else if (data.type === 'good_word' || data.type === 'bad_word') {
      // filter out all characters except for letters, apostraphes, and hyphens
      const wordFiltered = data.word.replace(/[^a-zA-Z'-]/g, '').toLowerCase();

      if (checkForFilter(wordFiltered)) {
        return [
          JSON.stringify({
            type: 'ban',
            id: data.id,
            status: true,
          }),
          JSON.stringify({
            type: 'send_message',
            message: `User ${data.user} was removed because of the word filter! 🙀`,
          }),
        ];
      }
      // automatically update database
      if (data.type == 'good_word') {
        // check if the word is in the database, if not, add it
        // const fs = require("fs");
        const word = (wordFiltered || '').toUpperCase().trim();
        if (!word) return;
        if (!wordFiltered.toLowerCase().includes(currentPrompt.toLowerCase())) {
          return;
        }
        // const filePath = "words.txt";
        // let words = [];
        // if (fs.existsSync(filePath)) {
        //   words = fs
        //     .readFileSync(filePath, "utf8")
        //     .split(/\r?\n/)
        //     .filter(Boolean);
        // }
        // if (!words.includes(word)) {
        //   words.push(word);
        //   words.sort();
        //   fs.writeFileSync(filePath, words.join("\n"));
        //   console.log(`Added word: ${word}`);
        //   sortWordsDatabase();
        //   return JSON.stringify({
        //     type: "send_message",
        //     message: `@${data.user} Added new word: ${word}`,
        //   });
        // }
        let long = false,
          hyphen = false,
          rare = false,
          apostrophe = false;
        if (word.length >= 20) {
          long = true;
        }
        if (word.includes('-')) {
          hyphen = true;
        }
        if (word.includes("'")) {
          apostrophe = true;
        }
        const rareWords = fs
          .readFileSync('words_rare.txt', 'utf-8')
          .split('\r\n');
        // console.log(rareWords);
        if (rareWords.includes(word)) {
          rare = true;
        }
        if (long || hyphen || rare || apostrophe) {
          streak++;
          const users = JSON.parse(fs.readFileSync('userdata.json', 'utf-8'));
          let tokenCount =
            (long ? 1 : 0) +
            (hyphen ? 1 : 0) +
            (rare ? 1 : 0) +
            (apostrophe ? 1 : 0);
          let user = resolveAlias(users, data.user);
          if (generateRanks(user.roleId).includes('VIP')) {
            tokenCount *= 3;
          }
          tokens.give(user.name, tokenCount);
          return JSON.stringify({
            type: 'send_message',
            message: `⁡\n${data.user} used a ${long ? 'long ' : ''}${
              hyphen ? 'hyphenated ' : ''
            }${rare ? 'rare ' : ''}${
              apostrophe ? 'apostrophized ' : ''
            }word: ${streak}x\n${word}`,
          });
        } else {
          const oldStreak = streak;
          streak = 0;
          if (oldStreak > 1) {
            return JSON.stringify({
              type: 'send_message',
              message: `${oldStreak}x Streak broken by ${data.user}!`,
            });
          }
        }
      } else {
        // check if the word is in the database, if so, remove it
        // check if the word matches the prompt
        // if (!wordFiltered.toLowerCase().includes(currentPrompt.toLowerCase())) {
        //   return;
        // }
        // if (data.used) {
        //   return;
        // }
        // const fs = require("fs");
        // const word = (wordFiltered || "").toUpperCase().trim();
        // if (!word) return;
        // const filePath = "words.txt";
        // if (fs.existsSync(filePath)) {
        //   let words = fs
        //     .readFileSync(filePath, "utf8")
        //     .split(/\r?\n/)
        //     .filter(Boolean);
        //   const newWords = words.filter((w) => w !== word);
        //   if (newWords.length !== words.length) {
        //     fs.writeFileSync(filePath, newWords.join("\n"));
        //     console.log(`Removed word: ${word}`);
        //     return JSON.stringify({
        //       type: "send_message",
        //       message: `@${data.user} Removed non-working word: ${word}`,
        //     });
        //   }
        // }
      }
    } else if (data.type === 'new_roles') {
      if (data.roles.includes('leader')) {
        return JSON.stringify({
          type: 'send_message',
          message:
            '⁡\nThank you for giving me owner back!\nYou can run /automod to get mod back now.',
        });
      } else {
        return '';
      }
    } else if (data.type === 'player_count') {
      console.log('there are now %s players', data.count);
      if (data.count === 1 && process.argv.length > 3) {
        console.log('no more users, leaving.');
        let currentRooms = JSON.parse(
          fs.readFileSync('currentRooms.json', 'utf-8'),
        ).users;
        const index = currentRooms.indexOf(extraMod);
        if (index > -1) {
          currentRooms.splice(index, 1);
        }
        let currentCodes = JSON.parse(
          fs.readFileSync('currentRooms.json', 'utf-8'),
        ).codes;
        const codeIndex = currentCodes.indexOf(code);
        if (codeIndex > -1) {
          currentCodes.splice(codeIndex, 1);
        }
        fs.writeFileSync(
          'currentRooms.json',
          JSON.stringify({
            users: currentRooms,
            codes: currentCodes,
          }),
        );
        process.exit();
      }
    } else if (data.type === 'new_code') {
      let settings = JSON.parse(fs.readFileSync('settings.json'));
      settings.roomCode = data.code;
      fs.writeFileSync('settings.json', JSON.stringify(settings, null, 2));
      process.exit();
    } else {
      console.log('Unknown message type:', data.type);
      console.log('Message:', message);
      return JSON.stringify({ type: 'error', message: 'Unknown message type' });
    }
  } catch (error) {
    console.error('Error parsing JSON:', error);
    return JSON.stringify({ type: 'error', message: 'Invalid JSON format' });
  }
}

// automatically send the discord link every 30 minutes
setInterval(
  () => {
    if (message_connection.readyState === 1) {
      message_connection.send(
        JSON.stringify({
          type: 'send_message',
          message:
            'Join the Discord!\nhttps://dc.gg/cat\nThis message is sent automatically every 30 minutes.',
        }),
      );
    }
  },
  30 * 60 * 1000,
);
