const { io } = require('socket.io-client');
const WebSocket = require('ws');

function textToSpecial(text) {
  // const normalAlphabet = Array.from(
  //   "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
  // );
  // const boldedAlphabet = [
  //   ...("𝗮𝗯𝗰𝗱𝗲𝗳𝗴𝗵𝗶𝗷𝗸𝗹𝗺𝗻𝗼𝗽𝗾𝗿𝘀𝘁𝘂𝘃𝘄𝘅𝘆𝘇" +
  //     "𝗔𝗕𝗖𝗗𝗘𝗙𝗚𝗛𝗜𝗝𝗞𝗟𝗠𝗡𝗢𝗣𝗤𝗥𝗦𝗧𝗨𝗩𝗪𝗫𝗬𝗭" +
  //     "𝟬𝟭𝟮𝟯𝟰𝟱𝟲𝟳𝟴𝟵"),
  // ];
  // let result = "";
  // for (const char of Array.from(text)) {
  //   const idx = normalAlphabet.indexOf(char);
  //   if (idx !== -1) {
  //     result += boldedAlphabet[idx];
  //   } else {
  //     result += char;
  //   }
  // }
  // return result;
  return text;
}

/**
 * CatBotClient connects to JKLM chat/game and local bot servers.
 * @param {Object} config - Configuration object
 * @param {string} config.roomURL - The JKLM server URL
 * @param {string} config.roomCode - The room code to join
 * @param {string} config.userToken - The user token (16 chars)
 * @param {string} config.nickname - The bot's nickname
 * @param {string} [config.language="en-US"] - Language code
 * @param {string} [config.picture=""] - Base64 profile picture
 * @param {string} [config.localBotUrl="ws://localhost:4200"] - Local bot WebSocket URL
 * @param {string} [config.localGameUrl="ws://localhost:4201"] - Local game WebSocket URL
 * @returns {Object} - { chatSocket, gameSocket, botWs, botWsGame }
 */

function createCatBotClient({
  roomURL,
  roomCode,
  userToken,
  nickname,
  language = 'en-US',
  picture = '',
  localBotUrl = 'ws://localhost:4200',
  localGameUrl = 'ws://localhost:4201',
}) {
  console.log('attempting to connect');
  // Connect to chat
  const chatSocket = io(roomURL, {
    path: '/socket.io',
    transports: ['websocket'],
    extraHeaders: {
      'User-Agent': 'CatBot/1.0',
    },
  });

  // Connect to game

  gameSocket = io(roomURL, {
    path: '/socket.io',
    transports: ['websocket'],
    extraHeaders: {
      'User-Agent': 'CatBot/1.0',
    },
  });

  // Join room and game on connect
  chatSocket.on('connect', () => {
    chatSocket.emit(
      'joinRoom',
      {
        roomCode,
        userToken,
        nickname,
        language,
        picture,
        // auth: {
        //   service: "jklm",
        //   username: "MeowBot",
        //   token: "[[REMOVED]]",
        //   expiration: Date.now() + 7 * 24 * 3600 * 1000,
        // },
        // auth: {
        //   service: "discord",
        //   username: "meowbot.jklm",
        //   token: "[[REMOVED]]",
        //   expiration: Date.now() + 7 * 24 * 3600 * 1000, // 7 days from now
        // },
        auth: {
          service: 'twitch',
          username: 'meowbotjklm',
          token: '[[REMOVED]]',
          expiration: Date.now() + 7 * 24 * 3600 * 1000,
        },
      },
      () => {
        startTheThing();
      },
    );
    console.log('Started the things!');
  });

  // Local bot/game WebSocket connections
  let botWs = null;
  let botWsGame = null;

  function startTheThing() {
    if (gameSocket.connected) {
      console.log('sending the game connect data (already connected)');
      gameSocket.emit('joinGame', 'bombparty', roomCode, userToken);
    } else {
      gameSocket.on('connect', () => {
        console.log('sending the game connect data (on connect event)');
        gameSocket.emit('joinGame', 'bombparty', roomCode, userToken);
      });
    }

    botWs = new WebSocket(localBotUrl);
    botWs.onopen = () => {
      console.log('Connected to bot server');
      botWs.send(JSON.stringify({ type: 'connected' }));

      console.log('opening other server');

      botWsGame = new WebSocket(localGameUrl);

      botWsGame.on('open', () => {
        console.log('Bot WebSocket connection opened');
        botWsGame.send(JSON.stringify({ type: 'connected' }));
      });

      botWsGame.onmessage = (event) => {
        if (event.data === '') return;
        const data = JSON.parse(event.data);
        console.log(event.data);
        if (data.type == 'send_raw') {
          const type = data.data[0];
          const out = data.data[1];
          console.log('sending data');
          console.log(type);
          console.log(out);
          gameSocket.emit(type, out);
        }
      };
    };

    // Handle messages from local bot
    botWs.onmessage = (event) => {
      if (event.data === '') return;
      // console.log("data: " + event.data);
      const data = JSON.parse(event.data);
      if (data.type === 'send_message') {
        chatSocket.emit('chat', textToSpecial(data.message), {
          color: data.color ? data.color : '#a47dff',
          // "text-decoration": "#a47dff dotted underline",
          // "font-style": "italic",
          'font-weight': 'bold',
        });
      } else if (data.type === 'send_error') {
        chatSocket.emit('chat', textToSpecial(data.message), {
          color: '#fc6a6a',
          // "text-decoration": "#a47dff dotted underline",
          // "font-style": "italic",
          'font-weight': 'bold',
        });
      } else if (data.type === 'mod') {
        let id = data.id;
        if (typeof id === 'string' || id == null) return;
        chatSocket.emit('setUserModerator', id, data.status, () => {});
      } else if (data.type === 'ban') {
        let id = data.id;
        if (typeof id === 'string' || id == null) return;
        chatSocket.emit('setUserBanned', id, data.status, () => {});
      } else if (data.type === 'room_privacy') {
        chatSocket.emit('setRoomPublic', !data.private);
      } else if (data.type === 'owner') {
        let id = data.id;
        if (typeof id === 'string' || id == null) return;
        chatSocket.emit('setUserLeader', id, () => {});
      } else if (data.type === 'set_game') {
        chatSocket.emit('setGame', data.game);
      }
    };
  }

  // Player state
  let playersByPeerId = {};
  let players;
  let milestone = { playerStatesByPeerId: {}, usedWordCount: 0 };
  let playerStatesByPeerId = {};

  // Chat events
  chatSocket.on('chatterAdded', (profile) => {
    console.log(profile);
    if (botWs && botWs.readyState === 1) {
      botWs.send(
        JSON.stringify({
          type: 'user_join',
          name: profile.nickname,
          picture: profile.picture,
          id: profile.peerId,
          auth: profile.auth ? profile.auth.username : false,
        }),
      );
    }
  });

  chatSocket.on('chatterRemoved', (profile) => {
    if (botWs && botWs.readyState === 1) {
      botWs.send(
        JSON.stringify({
          type: 'user_leave',
          name: profile.nickname,
          picture: profile.picture,
        }),
      );
    }
  });

  chatSocket.on('chat', (authorProfile, text, customProperties = {}) => {
    if (botWs && botWs.readyState === 1) {
      botWs.send(
        JSON.stringify({
          type: 'message',
          message: text,
          username: authorProfile.nickname,
          roles: authorProfile.roles,
          id: authorProfile.peerId,
          auth: authorProfile.auth ? authorProfile.auth.username : false,
          picture: authorProfile.picture,
        }),
      );
    }
  });

  chatSocket.on('changeRoom', (newRoomCode) => {
    if (botWs && botWs.readyState === 1) {
      botWs.send(
        JSON.stringify({
          type: 'new_code',
          code: newRoomCode,
        }),
      );
    }
  });

  chatSocket.on('setSelfRoles', (roles) => {
    if (botWs && botWs.readyState === 1) {
      botWs.send(
        JSON.stringify({
          type: 'new_roles',
          roles: roles,
        }),
      );
    }
  });

  chatSocket.on('setPlayerCount', (count) => {
    if (botWs && botWs.readyState === 1) {
      botWs.send(
        JSON.stringify({
          type: 'player_count',
          count: count,
        }),
      );
    }
  });

  // Game events
  gameSocket.on('setup', (data) => {
    constants = data.constants;
    rules = data.rules;
    milestone = data.milestone;
    players = data.players;
    selfPeerId = data.selfPeerId;
    selfRoles = data.selfRoles;
    leaderPeerId = data.leaderPeerId;
    serverToLocalNow = Date.now() - data.serverNow;

    // Players
    for (const player of players) {
      playersByPeerId[player.profile.peerId] = player;
      player.image = false;
      if (
        player.profile.picture != null &&
        !player.profile.roles.includes('banned')
      )
        player.image.src = `data:image/jpeg;base64,${player.profile.picture}`;
    }
  });

  gameSocket.on('setMilestone', (newMilestone, serverNow) => {
    if (milestone.name !== newMilestone.name) {
      switch (milestone.name) {
        case 'round':
          break;
        case 'seating':
          break;
      }

      milestone = newMilestone;

      switch (milestone.name) {
        case 'round':
          break;
        case 'seating':
          break;
      }
    } else {
      milestone = newMilestone;
    }

    if (botWs && botWs.readyState === 1) {
      botWs.send(
        JSON.stringify({
          type: 'round_over',
          data: milestone,
        }),
      );
    }
  });

  gameSocket.on('addPlayer', (player) => {
    players.push(player);
    playersByPeerId[player.profile.peerId] = player;
    player.image = {};
    if (
      player.profile.picture != null &&
      !player.profile.roles.includes('banned')
    )
      player.image.src = `data:image/jpeg;base64,${player.profile.picture}`;
    player.animation = { type: 'join', startTime: Date.now(), duration: 300 };

    if (botWs && botWs.readyState === 1) {
      botWs.send(
        JSON.stringify({
          type: 'player_joined_game',
          user: player.profile.nickname,
        }),
      );
    }
  });

  gameSocket.on('updatePlayer', (playerPeerId, profile, isOnline) => {
    const player = playersByPeerId[playerPeerId];
    player.profile = profile;
    player.isOnline = isOnline;
  });

  gameSocket.on('removePlayer', (playerPeerId) => {
    const player = playersByPeerId[playerPeerId];
    players.splice(players.indexOf(player), 1);
    delete playersByPeerId[playerPeerId];

    if (botWs && botWs.readyState === 1) {
      botWs.send(
        JSON.stringify({
          type: 'player_left_game',
          user: player.profile.nickname,
        }),
      );
    }
  });

  gameSocket.on('nextTurn', (playerPeerId, syllable, promptAge) => {
    milestone.currentPlayerPeerId = playerPeerId;
    const playerState = milestone.playerStatesByPeerId[playerPeerId];
    playerState.word = '';
    playerState.wasWordValidated = false;
    milestone.syllable = syllable;
    milestone.promptAge = promptAge;

    if (botWs && botWs.readyState === 1) {
      botWs.send(
        JSON.stringify({
          type: 'new_prompt',
          prompt: syllable,
          id: playerPeerId,
        }),
      );
    }
  });

  gameSocket.on('livesLost', (playerPeerId, lives) => {
    milestone.playerStatesByPeerId[playerPeerId].lives = lives;

    if (lives <= 0 && botWs && botWs.readyState === 1) {
      botWs.send(
        JSON.stringify({
          type: 'player_eliminated',
          user: playersByPeerId[playerPeerId].profile.nickname,
        }),
      );
    }
  });

  gameSocket.on('bonusAlphabetCompleted', (playerPeerId, lives) => {
    milestone.playerStatesByPeerId[playerPeerId].lives = lives;
  });

  gameSocket.on('setPlayerWord', (playerPeerId, word) => {
    milestone.playerStatesByPeerId[playerPeerId].word = word;
  });

  gameSocket.on('failWord', (playerPeerId, reason) => {
    if (botWs && botWs.readyState === 1) {
      if (milestone.playerStatesByPeerId[playerPeerId].word.startsWith('/')) {
        botWs.send(
          JSON.stringify({
            type: 'ingame_command',
            command: milestone.playerStatesByPeerId[playerPeerId].word,
            user: playersByPeerId[playerPeerId].profile.nickname,
          }),
        );
      } else {
        botWs.send(
          JSON.stringify({
            type: 'bad_word',
            word: milestone.playerStatesByPeerId[playerPeerId].word,
            id: playersByPeerId[playerPeerId].profile.peerId,
            user: playersByPeerId[playerPeerId].profile.nickname,
            used: reason === 'alreadyUsed' ? true : false,
          }),
        );
      }
    }
  });

  gameSocket.on('correctWord', ({ playerPeerId, bonusLetters }) => {
    milestone.usedWordCount++;
    const playerState = milestone.playerStatesByPeerId[playerPeerId];
    playerState.wasWordValidated = true;
    playerState.bonusLetters = bonusLetters;

    if (botWs && botWs.readyState === 1) {
      botWs.send(
        JSON.stringify({
          type: 'good_word',
          word: milestone.playerStatesByPeerId[playerPeerId].word,
          id: playersByPeerId[playerPeerId].profile.peerId,
          user: playersByPeerId[playerPeerId].profile.nickname,
        }),
      );
    }
  });
  let disconnected = false;

  gameSocket.on('disconnect', (reason) => {
    console.warn('Game socket disconnected:', reason);
    disconnected = true;

    // Fully disconnect all sockets and rejoin
    try {
      if (chatSocket && chatSocket.connected) {
        chatSocket.disconnect();
      }
      if (gameSocket && gameSocket.connected) {
        gameSocket.disconnect();
      }
      if (botWs && botWs.readyState === 1) {
        botWs.close();
      }
      if (botWsGame && botWsGame.readyState === 1) {
        botWsGame.close();
      }
    } catch (e) {
      console.error('Error during full disconnect:', e);
    }

    // Wait a moment, then reconnect everything
    let reconnectDelay = 2e3; // 2 seconds (default)
    if (
      typeof reason === 'string' &&
      reason.toLowerCase().includes('rate limit')
    ) {
      console.warn('Rate limited! Waiting longer before reconnecting...');
      reconnectDelay = 15e3; // 15 seconds
    }

    setTimeout(() => {
      // Recreate all sockets and rejoin
      createCatBotClient({
        roomURL,
        roomCode,
        userToken,
        nickname,
        language,
        picture,
        localBotUrl,
        localGameUrl,
      });
    }, reconnectDelay);
  });

  // Return sockets for further use if needed
  return { chatSocket, gameSocket, botWs, botWsGame };
}

module.exports = { createCatBotClient };
