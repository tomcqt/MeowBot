const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  ActivityType,
  EmbedBuilder,
  AuditLogOptionsType,
} = require('discord.js');
const fs = require('fs');

function getRoomsCount() {
  try {
    const data = fs.readFileSync('currentRooms.json', 'utf8');
    const parsed = JSON.parse(data);
    return parsed.users?.length || 0;
  } catch (err) {
    console.error('Error reading room data:', err);
    return 0;
  }
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
});

const TOKEN = '[[REMOVED]]';
const CLIENT_ID = '1385650491823755435';
const GUILD_ID = '1377737179333136384'; // For testing, use a specific guild
const LEADERBOARD_CHANNEL_ID = '1386331254575726592';
const WELCOME_CHANNEL_ID = '1380865201817125025';

// 1. Register the slash command
const commands = [
  new SlashCommandBuilder()
    .setName('pet')
    .setDescription('Sends a random meow in response.'),
  new SlashCommandBuilder()
    .setName('feed')
    .setDescription('Responds with "*om nom nom*".'),
  new SlashCommandBuilder()
    .setName('prompt')
    .setDescription('Sends a word that satisfies the prompt given.')
    .addStringOption((option) =>
      option
        .setName('prompt')
        .setDescription(
          'The prompt to search. Can be a regex by surrounding in slashes.',
        )
        .setRequired(true),
    )
    .addIntegerOption((option) =>
      option
        .setName('page')
        .setDescription('The page of results')
        .setRequired(false),
    ),
  new SlashCommandBuilder()
    .setName('c')
    .setDescription('Alias of /prompt')
    .addStringOption((option) =>
      option
        .setName('prompt')
        .setDescription(
          'The prompt to search. Can be a regex by surrounding in slashes.',
        )
        .setRequired(true),
    )
    .addIntegerOption((option) =>
      option
        .setName('page')
        .setDescription('The page of results')
        .setRequired(false),
    ),
  new SlashCommandBuilder()
    .setName('word')
    .setDescription('Alias of /prompt')
    .addStringOption((option) =>
      option
        .setName('prompt')
        .setDescription(
          'The prompt to search. Can be a regex by surrounding in slashes.',
        )
        .setRequired(true),
    )
    .addIntegerOption((option) =>
      option
        .setName('page')
        .setDescription('The page of results')
        .setRequired(false),
    ),
  new SlashCommandBuilder()
    .setName('define')
    .setDescription('Gives you the definition of a word.')
    .addStringOption((option) =>
      option
        .setName('word')
        .setDescription("The word you're searching for.")
        .setRequired(true),
    ),
  new SlashCommandBuilder()
    .setName('definition')
    .setDescription('Alias of /define')
    .addStringOption((option) =>
      option
        .setName('word')
        .setDescription("The word you're searching for.")
        .setRequired(true),
    ),
  new SlashCommandBuilder()
    .setName('d')
    .setDescription('Alias of /define')
    .addStringOption((option) =>
      option
        .setName('word')
        .setDescription("The word you're searching for.")
        .setRequired(true),
    ),
  new SlashCommandBuilder()
    .setName('cat')
    .setDescription('Sends a random cat picture. :3'),
  new SlashCommandBuilder()
    .setName('leaderboard')
    .setDescription('Sends the leaderboard split by page.')
    .addIntegerOption((option) =>
      option
        .setName('page')
        .setDescription('Page number (optional)')
        .setRequired(false),
    ),
  new SlashCommandBuilder()
    .setName('lb')
    .setDescription('Alias of /leaderboard')
    .addIntegerOption((option) =>
      option
        .setName('page')
        .setDescription('Page number (optional)')
        .setRequired(false),
    ),
  new SlashCommandBuilder()
    .setName('user')
    .setDescription('Sends the data of that user.')
    .addStringOption((option) =>
      option
        .setName('username')
        .setDescription('The username of the user that you are searching for.')
        .setRequired(true),
    ),
  new SlashCommandBuilder()
    .setName('u')
    .setDescription('Alias of /user')
    .addStringOption((option) =>
      option
        .setName('username')
        .setDescription('The username of the user that you are searching for.')
        .setRequired(true),
    ),
  new SlashCommandBuilder()
    .setName('users')
    .setDescription('Sends the amount of users who have joined.'),
  new SlashCommandBuilder()
    .setName('restart')
    .setDescription('Restarts the Discord bot. For Cat only.'),
  new SlashCommandBuilder()
    .setName('join')
    .setDescription('Join someones custom lobby using their auth username!')
    .addStringOption((option) =>
      option
        .setName('username')
        .setDescription('The auth username of the user you want to join')
        .setRequired(true),
    ),
  new SlashCommandBuilder()
    .setName('rooms')
    .setDescription('Shows the current rooms.'),
  new SlashCommandBuilder()
    .setName('hangman')
    .setDescription('Start a new game of Hangman.'),
  new SlashCommandBuilder()
    .setName('guess')
    .setDescription('Guess a letter or the whole word in Hangman.')
    .addStringOption((option) =>
      option
        .setName('input')
        .setDescription('The letter or word to guess')
        .setRequired(true),
    ),
  new SlashCommandBuilder()
    .setName('hangmanstatus')
    .setDescription('Show the current Hangman game status.'),
].map((cmd) => cmd.toJSON());

const rest = new REST({ version: '10' }).setToken(TOKEN);

(async () => {
  try {
    console.log('Registering slash commands...');
    await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), {
      body: commands,
    });
    await rest.put(Routes.applicationCommands(CLIENT_ID), {
      body: commands,
    });
    console.log('Slash commands registered!');
  } catch (error) {
    console.error(error);
  }
})();

// 2. Handle the slash command interaction
client.on('ready', async () => {
  console.log(`Logged in as ${client.user.tag}!`);
  const roomsOriginal = getRoomsCount();
  if (roomsOriginal == 0) {
    client.user.setStatus('idle');
  } else {
    client.user.setStatus('online');
  }
  client.user.setActivity(
    `over ${roomsOriginal} room${roomsOriginal != 1 ? 's' : ''}${
      roomsOriginal == 0 ? '. :(' : '!'
    }`,
    {
      type: ActivityType.Watching,
    },
  );

  const general = await client.channels.fetch('1377737180742549647');
  await general.send(
    "# i'm alive!!\n[join here](https://jklm.fun/" +
      JSON.parse(fs.readFileSync('settings.json')).roomCode +
      ')',
  );

  setInterval(() => {
    const rooms = getRoomsCount();
    if (rooms == 0) {
      client.user.setStatus('idle');
    } else {
      client.user.setStatus('online');
    }
    client.user.setActivity(
      `over ${rooms} room${rooms != 1 ? 's' : ''}${rooms == 0 ? '. :(' : '!'}`,
      {
        type: ActivityType.Watching,
      },
    );
  }, 10_000); // every 10 seconds

  setInterval(async () => {
    try {
      const fs = require('fs');
      const filePath = 'userdata.json';
      const fileData = fs.readFileSync(filePath, 'utf8');
      const users = JSON.parse(fileData);

      // Sort users by roundWins descending, then by name
      const sorted = users
        .filter((u) => u.name)
        .map((u) => ({ name: u.name, wins: u.roundWins || 0 }))
        .sort((a, b) => b.wins - a.wins || a.name.localeCompare(b.name));

      // Pagination: 10 users per page (show page 1)
      const usersPerPage = 10;
      const page = 1;
      const start = (page - 1) * usersPerPage;
      const end = start + usersPerPage;
      const pageUsers = sorted.slice(start, end);

      // Format leaderboard string
      let leaderboard = '# MeowBot Leaderboard\n';
      pageUsers.forEach((u, i) => {
        leaderboard += `> ${start + i + 1}: **${u.name}** - **${
          u.wins
        } Wins**\n`;
      });
      const now = Math.floor(Date.now() / 1000); // current UNIX timestamp in seconds
      leaderboard += `-# Last updated <t:${now}:R>`;

      const channel = await client.channels.fetch(LEADERBOARD_CHANNEL_ID);
      if (!channel) return;

      // Fetch last 10 messages and find the last leaderboard message sent by the bot
      const messages = await channel.messages.fetch({ limit: 10 });
      const botMessage = messages.find(
        (msg) =>
          msg.author.id === client.user.id &&
          msg.content.startsWith('# MeowBot Leaderboard'),
      );

      if (botMessage) {
        await botMessage.edit(leaderboard.trim());
      } else {
        await channel.send(leaderboard.trim());
      }
    } catch (err) {
      console.error('Failed to update leaderboard channel:', err);
    }
  }, 60 * 1000); // every 1 minute
});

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

        return cleaned;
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
    return cleaned;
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
  if (fromCustom)
    return (
      '**' + word + '**: ' + fromCustom + '\n-# source: custom definitions'
    );

  const fromWiktionary = await fetchWiktionaryDefinition(word);
  if (fromWiktionary)
    return '**' + word + '**: ' + fromWiktionary + '\n-# source: wiktionary';

  const fromDictAPI = await fetchDictionaryApiDefinition(word);
  if (fromDictAPI)
    return '**' + word + '**: ' + fromDictAPI + '\n-# source: dictionaryapi';

  return null;
}

// /prompt things

// Helper for reading words file
function getWords(rare = false) {
  const file = rare ? 'words_rare.txt' : 'words.txt';
  return fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean);
}

const rareWords = fs
  .readFileSync('words_rare.txt', 'utf-8')
  .split('\n')
  .map((w) => w.trim().toLowerCase())
  .filter(Boolean);

// Helper for formatting the message
function formatPromptMessage({
  words,
  matchingWords,
  prompt,
  page,
  maxPages,
  isLongest,
  hasHyphen,
  hasApostrophe,
  isRare,
}) {
  const wordCount = matchingWords.length;
  // Add a star to each word if isRare is true
  const shownWords = words.map((w) =>
    rareWords.includes(w.trim().toLowerCase()) ? `${w} ⭐` : w,
  );
  const amountMore = wordCount - page * 10;
  let header = `**[${wordCount}]** ${isLongest ? 'Longest' : 'Shortest'}${
    isRare ? ' (rare)' : ''
  } word(s) matching "${prompt}"`;
  if (hasHyphen) header += ' (& a hyphen)';
  if (hasApostrophe) header += ' (& an apostrophe)';
  let msg =
    header +
    `\n\`\`\`\n${shownWords.join('\n')}${
      amountMore > 0
        ? `\n...and ${amountMore} more words`
        : '\n[end of results]'
    }\n\`\`\`\n-# Page ${page}/${maxPages}`;
  return msg;
}

// Helper for filtering and sorting words
function filterWords({
  allWords,
  prompt,
  isRegex,
  regex,
  promptParts,
  hasHyphen,
  hasApostrophe,
  isLongest,
}) {
  let matchingWords = allWords.filter((word) => {
    if (isRegex) {
      return regex.test(word.toLowerCase());
    } else {
      return promptParts.every((part) => word.toLowerCase().includes(part));
    }
  });
  if (hasHyphen) matchingWords = matchingWords.filter((w) => w.includes('-'));
  if (hasApostrophe)
    matchingWords = matchingWords.filter((w) => w.includes("'"));
  let sortedWords = [...matchingWords].sort((a, b) => a.length - b.length);
  if (isLongest)
    sortedWords = [...matchingWords].sort((a, b) => b.length - a.length);
  return sortedWords;
}

// Button customId builder
function buildCustomId({
  prompt,
  page,
  hasHyphen,
  hasApostrophe,
  isLongest,
  isRare,
}) {
  return [
    'prompt',
    encodeURIComponent(prompt),
    page,
    hasHyphen ? '1' : '0',
    hasApostrophe ? '1' : '0',
    isLongest ? '1' : '0',
    isRare ? '1' : '0',
  ].join(':');
}

// Navigation row: Prev / Next
function buildButtonRow({
  page,
  maxPages,
  hasHyphen,
  hasApostrophe,
  isLongest,
  isRare,
  prompt,
}) {
  const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
  } = require('discord.js');
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(
        buildCustomId({
          prompt,
          page: page - 1,
          hasHyphen,
          hasApostrophe,
          isLongest,
          isRare,
        }),
      )
      .setLabel('⬅ Prev')
      .setStyle(ButtonStyle.Primary)
      .setDisabled(page <= 1),
    new ButtonBuilder()
      .setCustomId(
        buildCustomId({
          prompt,
          page: page + 1,
          hasHyphen,
          hasApostrophe,
          isLongest,
          isRare,
        }),
      )
      .setLabel('Next ➡')
      .setStyle(ButtonStyle.Primary)
      .setDisabled(page >= maxPages),
  );
}

// Toggle row: Hyphen, Apostrophe, Longest, Rare
function buildToggleButtonRow({
  page,
  hasHyphen,
  hasApostrophe,
  isLongest,
  isRare,
  prompt,
}) {
  const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
  } = require('discord.js');
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(
        buildCustomId({
          prompt,
          page,
          hasHyphen: !hasHyphen,
          hasApostrophe,
          isLongest,
          isRare,
        }),
      )
      .setLabel(`Hyphen`)
      .setStyle(hasHyphen ? ButtonStyle.Success : ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId(
        buildCustomId({
          prompt,
          page,
          hasHyphen,
          hasApostrophe: !hasApostrophe,
          isLongest,
          isRare,
        }),
      )
      .setLabel(`Apostrophe`)
      .setStyle(hasApostrophe ? ButtonStyle.Success : ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId(
        buildCustomId({
          prompt,
          page,
          hasHyphen,
          hasApostrophe,
          isLongest: !isLongest,
          isRare,
        }),
      )
      .setLabel(`Longest`)
      .setStyle(isLongest ? ButtonStyle.Success : ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId(
        buildCustomId({
          prompt,
          page,
          hasHyphen,
          hasApostrophe,
          isLongest,
          isRare: !isRare,
        }),
      )
      .setLabel(`Rare`)
      .setStyle(isRare ? ButtonStyle.Success : ButtonStyle.Danger),
  );
}

function buildActionButtonRow({ prompt }) {
  const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
  } = require('discord.js');
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`prompt:delete`)
      .setLabel('Delete Message')
      .setStyle(ButtonStyle.Secondary),
  );
}

// Hangman class for Discord bot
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
    if (this.status !== 'ongoing') return;
    if (this.isAnswerCorrect(word)) {
      this.status = 'won';
    } else {
      this.attemptsLeft--;
      if (this.attemptsLeft <= 0) {
        this.status = 'lost';
      }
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
      .map((l) => l.toUpperCase())
      .join(', ');
  }
  getStatusMessage(username = '') {
    let msg = `**Hangman**\n\`\`\`\n${this.renderWord()}\nAttempts left: ${
      this.attemptsLeft
    }\nInvalid letters: ${this.invalidLetters() || '(none)'}\n\`\`\``;
    if (this.status === 'won') {
      msg += `\n🎉 **${username} has won!** The word was: \`${this.word.toUpperCase()}\``;
    } else if (this.status === 'lost') {
      msg += `\n❌ **You lost!** The word was: \`${this.word.toUpperCase()}\``;
    }
    return msg;
  }
  isGameOver() {
    return this.status === 'won' || this.status === 'lost';
  }
}

const hangmanGames = new Map(); // key: channelId, value: Hangman instance

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === 'pet') {
    const fs = require('fs');
    const path = require('path');

    let randomSelect = (arr) => arr.at(Math.floor(Math.random() * arr.length));
    let randomInt = (min, max) => Math.floor(Math.random() * (max - min) + min);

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

    await interaction.reply(message);
  } else if (interaction.commandName === 'feed') {
    await interaction.reply('\\*om nom nom\\*');
  } else if (
    interaction.commandName === 'prompt' ||
    interaction.commandName === 'c' ||
    interaction.commandName === 'word'
  ) {
    let prompt = interaction.options.getString('prompt');
    let pageNum = interaction.options.getInteger('page') || 1;
    let args = [];
    let promptSplit = prompt.split(' ');
    promptSplit.forEach((part) => {
      if (part.startsWith('--') || part.startsWith('-')) args.push(part);
    });
    args.forEach((arg) => {
      promptSplit.splice(promptSplit.indexOf(arg), 1);
    });
    prompt = promptSplit.join(' ').trim();

    // Argument toggles
    let hasHyphen = args.includes('--hyphen') || args.includes('-h');
    let hasApostrophe = args.includes('--apostrophe') || args.includes('-a');
    let isLongest = args.includes('--long') || args.includes('-l');
    let isRare = args.includes('--rare') || args.includes('-r');

    // Regex detection
    let isRegex = /^\/(.+)\/([gimsuy]*)$/.test(prompt);
    let regex = null;
    let promptParts = [];
    if (isRegex) {
      const match = prompt.match(/^\/(.+)\/([gimsuy]*)$/);
      try {
        regex = new RegExp(match[1], match[2]);
      } catch (err) {
        await interaction.reply(
          `*Invalid regular expression:* **${err.message}**`,
        );
        return;
      }
    } else {
      promptParts = prompt.toLowerCase().split(/\s+/).filter(Boolean);
    }

    // Get words
    let allWords = getWords(isRare);

    // Filter and sort
    let sortedWords = filterWords({
      allWords,
      prompt,
      isRegex,
      regex,
      promptParts,
      hasHyphen,
      hasApostrophe,
      isLongest,
    });

    const maxPages = Math.ceil(sortedWords.length / 10) || 1;
    if (pageNum < 1) pageNum = 1;
    if (pageNum > maxPages) pageNum = maxPages;
    const shownWords = sortedWords.slice((pageNum - 1) * 10, pageNum * 10);

    if (sortedWords.length === 0) {
      await interaction.reply({
        content: `No words found matching "${prompt}".`,
        components: [
          buildButtonRow({
            page: pageNum,
            maxPages,
            hasHyphen,
            hasApostrophe,
            isLongest,
            isRare,
            prompt,
          }),
          buildToggleButtonRow({
            page: pageNum,
            hasHyphen,
            hasApostrophe,
            isLongest,
            isRare,
            prompt,
          }),
          buildActionButtonRow({
            prompt,
          }),
        ],
      });
      return;
    }

    // Format message
    const msg = formatPromptMessage({
      words: shownWords,
      matchingWords: sortedWords,
      prompt,
      page: pageNum,
      maxPages,
      isLongest,
      hasHyphen,
      hasApostrophe,
      isRare,
    });

    // Send with buttons
    await interaction.reply({
      content: msg,
      components: [
        buildButtonRow({
          page: pageNum,
          maxPages,
          hasHyphen,
          hasApostrophe,
          isLongest,
          isRare,
          prompt,
        }),
        buildToggleButtonRow({
          page: pageNum,
          hasHyphen,
          hasApostrophe,
          isLongest,
          isRare,
          prompt,
        }),
        buildActionButtonRow({
          prompt,
        }),
      ],
      ephemeral: false,
    });
    return;
  } else if (
    interaction.commandName === 'define' ||
    interaction.commandName === 'definition' ||
    interaction.commandName === 'd'
  ) {
    const word = interaction.options.getString('word');
    let definition = await fetchDefinition(word);
    if (definition === null) {
      await interaction.reply('No definition found.');
      return;
    }
    await interaction.reply(definition || 'No definition found.');
    return;
  } else if (interaction.commandName === 'cat') {
    const path = require('path');
    const { AttachmentBuilder } = require('discord.js');
    const https = require('https');

    let randomSelect = (arr) => arr.at(Math.floor(Math.random() * arr.length));
    let randomInt = (min, max) => Math.floor(Math.random() * (max - min) + min);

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

    // Fetch cat image URL
    const response = await fetch('https://api.thecatapi.com/v1/images/search');
    const data = await response.json();
    const link = data[0].url;

    // Download the image as a buffer
    function getImageBuffer(url) {
      return new Promise((resolve, reject) => {
        https.get(url, (res) => {
          const data = [];
          res.on('data', (chunk) => data.push(chunk));
          res.on('end', () => resolve(Buffer.concat(data)));
          res.on('error', reject);
        });
      });
    }

    const imageBuffer = await getImageBuffer(link);
    const fileName = 'cat' + path.extname(link);

    const attachment = new AttachmentBuilder(imageBuffer, { name: fileName });

    await interaction.reply({
      content: meow,
      files: [attachment],
    });
  } else if (
    interaction.commandName === 'leaderboard' ||
    interaction.commandName === 'lb'
  ) {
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
    const usersPerPage = 10;
    const maxPages = Math.max(1, Math.ceil(sorted.length / usersPerPage));

    // Parse page argument (e.g. "/leaderboard 2")
    let page = interaction.options.getInteger('page');
    if (isNaN(page) || page < 1) page = 1;
    if (page > maxPages) page = maxPages;

    const start = (page - 1) * usersPerPage;
    const end = start + usersPerPage;
    const pageUsers = sorted.slice(start, end);

    // Format leaderboard string
    let leaderboard = '# MeowBot Leaderboard\n';
    pageUsers.forEach((u, i) => {
      leaderboard += `> ${start + i + 1}: **${u.name}** - **${u.wins} Wins**\n`;
    });
    leaderboard += `## Page ${page} / ${maxPages}`;

    await interaction.reply(leaderboard.trim());
  } else if (
    interaction.commandName === 'user' ||
    interaction.commandName === 'u'
  ) {
    const fs = require('fs');
    const filePath = 'userdata.json';
    const fileData = fs.readFileSync(filePath, 'utf8');
    const users = JSON.parse(fileData);

    // Get username argument or use sender's username (support spaces)
    let username = interaction.options.getString('username');

    // Try exact match first
    let user = users.find((u) => u.name === username);

    // If not found, do fuzzy (case-insensitive, substring) search
    if (!user) {
      const lower = username.toLowerCase();
      user = users.find((u) => u.name && u.name.toLowerCase().includes(lower));
    }

    if (!user) {
      await interaction.reply(`User "${username}" not found.`);
      return;
    }

    // Sort users by wins descending, then by name
    const sorted = users
      .filter((u) => u.name)
      .map((u) => ({ name: u.name, wins: u.roundWins || 0 }))
      .sort((a, b) => b.wins - a.wins || a.name.localeCompare(b.name));

    // Find user's place (1-based)
    const place = sorted.findIndex((u) => u.name === user.name) + 1;

    user = resolveAlias(users, user.name);

    // Format user info
    let info =
      `# ${user.name}\n` +
      `> **Wins:** ${user.roundWins || 0}\n` +
      `> **Rank:** ${user.rank || 'Unranked'}\n` +
      `> **Place:** ${place}`;

    await interaction.reply(info);
  } else if (interaction.commandName === 'users') {
    // read users from userdata.json
    const fs = require('fs');
    const filePath = 'userdata.json';
    const fileData = fs.readFileSync(filePath, 'utf8');
    const users = JSON.parse(fileData);
    // get what the number of users is closest to (without going over) compared to the populations in populations.json
    const populations = JSON.parse(fs.readFileSync('populations.json', 'utf8'));
    // Find the closest population without going over users.length
    const popEntries = Object.entries(populations);
    let filtered = popEntries.filter(([name, pop]) => pop <= users.length);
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

    await interaction.reply(
      `There have been **${users.length} total people** in the MeowBot empire!\nThis is closest to the population of *${populationName}* with **${closestPopulation} people**.\nOur next goal is *${nextPopulationGoalName}* with **${nextPopulationGoalValue} people**!`,
    );
  } else if (interaction.commandName === 'restart') {
    if (interaction.user.username === 'tomcat.sh') {
      await interaction.reply('okey-dokey! brb');
      client.user.setStatus('dnd');
      process.exit();
    } else {
      await interaction.reply('nuh uh.');
    }
  } else if (interaction.commandName === 'join') {
    const rooms = JSON.parse(fs.readFileSync('currentRooms.json'));
    if (rooms.users.indexOf(interaction.options.getString('username')) > -1) {
      const roomCode =
        rooms.codes[
          rooms.users.indexOf(interaction.options.getString('username'))
        ];
      await interaction.reply({
        content:
          `# Here is ${interaction.options.getString('username')}'s room!\n` +
          `https://jklm.fun/${roomCode}`,
        ephemeral: true,
      });
    } else {
      await interaction.reply({
        content:
          'That user does not exist or does not currently have a room open.',
        ephemeral: true,
      });
    }
  } else if (interaction.commandName === 'rooms') {
    const rooms = JSON.parse(fs.readFileSync('currentRooms.json'));
    let output = `# There are ${rooms.users.length} rooms open!`;
    rooms.users.forEach((i) => {
      output += `\n- \`${i}\``;
    });
    await interaction.reply({
      content: output,
      ephemeral: true,
    });
  } else if (interaction.commandName === 'hangman') {
    const userId = interaction.user.id;
    const hangman = new Hangman();
    hangman.startNewGame(hangman.getRandomWord());
    // Send the initial message and store its ID
    const sent = await interaction.reply({
      content: hangman.getStatusMessage(interaction.user.username),
      fetchReply: true,
    });
    hangmanGames.set(userId, { game: hangman, messageId: sent.id });
  } else if (interaction.commandName === 'guess') {
    const userId = interaction.user.id;
    const input = interaction.options.getString('input');
    const entry = hangmanGames.get(userId);
    if (!entry || typeof entry.game.isGameOver !== 'function') {
      await interaction.reply({
        content: 'No Hangman game in progress. Use `/hangman` to start one!',
        ephemeral: true,
      });
      return;
    }
    const hangman = entry.game;
    if (input.length === 1) {
      const valid = hangman.makeGuess(input);
      if (!valid) {
        await interaction.reply({
          content: 'Invalid guess or game is over.',
          ephemeral: true,
        });
        return;
      }
    } else {
      hangman.setAnswer(input);
    }
    // Edit the original message
    try {
      const channel = interaction.channel;
      const msg = await channel.messages.fetch(entry.messageId);
      await msg.edit(hangman.getStatusMessage(interaction.user.username));
      await interaction.reply({ content: 'Guess submitted!', ephemeral: true });
    } catch (e) {
      // If the message was deleted, send a new one and update the entry
      const sent = await interaction.reply({
        content: hangman.getStatusMessage(interaction.user.username),
        fetchReply: true,
      });
      entry.messageId = sent.id;
    }
    if (hangman.isGameOver()) {
      hangmanGames.delete(userId);
    }
  } else if (interaction.commandName === 'hangmanstatus') {
    const userId = interaction.user.id;
    const entry = hangmanGames.get(userId);
    if (!entry || typeof entry.game.isGameOver !== 'function') {
      await interaction.reply({
        content: 'No Hangman game in progress. Use `/hangman` to start one!',
        ephemeral: true,
      });
      return;
    }
    // Edit the original message (or reply if missing)
    try {
      const channel = interaction.channel;
      const msg = await channel.messages.fetch(entry.messageId);
      await msg.edit(entry.game.getStatusMessage(interaction.user.username));
      await interaction.reply({ content: 'Status updated!', ephemeral: true });
    } catch (e) {
      const sent = await interaction.reply({
        content: entry.game.getStatusMessage(interaction.user.username),
        fetchReply: true,
      });
      entry.messageId = sent.id;
    }
  }
});

// buttons :3
client.on('interactionCreate', async (interaction) => {
  if (interaction.isButton() && interaction.customId === 'prompt:delete') {
    try {
      await interaction.message.delete();
      await interaction.reply({
        content: 'Successfully deleted prompt response!',
        ephemeral: true,
      });
    } catch (err) {
      await interaction.reply({
        content: 'Failed to delete message.',
        ephemeral: true,
      });
    }
    return;
  }

  if (interaction.isButton() && interaction.customId.startsWith('prompt:')) {
    console.log('caught interaction!');
    try {
      const parts = interaction.customId.split(':');
      // customId: prompt:prompt:page:hyphen:apostrophe:longest:rare
      let prompt = decodeURIComponent(parts[1]);
      let pageNum = parseInt(parts[2]);
      let hasHyphen = parts[3] === '1';
      let hasApostrophe = parts[4] === '1';
      let isLongest = parts[5] === '1';
      let isRare = parts[6] === '1';

      // Regex detection
      let isRegex = /^\/(.+)\/([gimsuy]*)$/.test(prompt);
      let regex = null;
      let promptParts = [];
      if (isRegex) {
        const match = prompt.match(/^\/(.+)\/([gimsuy]*)$/);
        try {
          regex = new RegExp(match[1], match[2]);
        } catch (err) {
          await interaction.reply({
            content: `*Invalid regular expression:* **${err.message}**`,
            ephemeral: true,
          });
          return;
        }
      } else {
        promptParts = prompt.toLowerCase().split(/\s+/).filter(Boolean);
      }

      // Get words
      let allWords = getWords(isRare);

      // Filter and sort
      let sortedWords = filterWords({
        allWords,
        prompt,
        isRegex,
        regex,
        promptParts,
        hasHyphen,
        hasApostrophe,
        isLongest,
      });

      const maxPages = Math.ceil(sortedWords.length / 10) || 1;
      if (pageNum < 1) pageNum = 1;
      if (pageNum > maxPages) pageNum = maxPages;
      const shownWords = sortedWords.slice((pageNum - 1) * 10, pageNum * 10);

      if (sortedWords.length === 0) {
        await interaction.update({
          content: `*No words found matching "${prompt}".`,
          components: [
            buildButtonRow({
              page: pageNum,
              maxPages,
              hasHyphen,
              hasApostrophe,
              isLongest,
              isRare,
              prompt,
            }),
            buildToggleButtonRow({
              page: pageNum,
              hasHyphen,
              hasApostrophe,
              isLongest,
              isRare,
              prompt,
            }),
            buildActionButtonRow({
              prompt,
            }),
          ],
        });
        return;
      }

      // Format message
      const msg = formatPromptMessage({
        words: shownWords,
        matchingWords: sortedWords,
        prompt,
        page: pageNum,
        maxPages,
        isLongest,
        hasHyphen,
        hasApostrophe,
        isRare,
      });

      await interaction.update({
        content: msg,
        components: [
          buildButtonRow({
            page: pageNum,
            maxPages,
            hasHyphen,
            hasApostrophe,
            isLongest,
            isRare,
            prompt,
          }),
          buildToggleButtonRow({
            page: pageNum,
            hasHyphen,
            hasApostrophe,
            isLongest,
            isRare,
            prompt,
          }),
          buildActionButtonRow({
            prompt,
          }),
        ],
      });
      return;
    } catch (err) {
      console.error('Button handler error:', err);
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({
          content: 'An error occurred while processing your request.',
          ephemeral: true,
        });
      }
    }
  }
});

client.login(TOKEN);
