// src/index.ts
import { createServer } from "node:http";
import { Server } from "socket.io";

// ../shared/events.ts
var SESSION_LIMITS = {
  nameMax: 16,
  guessMax: 60,
  clueEmojisMax: 8,
  cluesPerRound: 30
};

// src/room.ts
import { randomBytes, randomUUID } from "node:crypto";

// ../shared/types.ts
var CATEGORIES = [
  { id: "movies", label: "Movies", icon: "\u{1F3AC}" },
  { id: "songs", label: "Songs", icon: "\u{1F3B5}" },
  { id: "countries", label: "Countries", icon: "\u{1F30D}" },
  { id: "food", label: "Food", icon: "\u{1F355}" },
  { id: "animals", label: "Animals", icon: "\u{1F981}" }
];
var AVATAR_EMOJIS = [
  "\u{1F60E}",
  "\u{1F920}",
  "\u{1F973}",
  "\u{1F913}",
  "\u{1F608}",
  "\u{1F47B}",
  "\u{1F916}",
  "\u{1F47D}",
  "\u{1F431}",
  "\u{1F436}",
  "\u{1F98A}",
  "\u{1F438}",
  "\u{1F43C}",
  "\u{1F984}",
  "\u{1F419}",
  "\u{1F42F}"
];
var AVATAR_COLORS = [
  "#FFD23F",
  "#5BE37D",
  "#FF5C5C",
  "#FF8FD8",
  "#7AD7FF",
  "#B58CFF",
  "#FF9F43",
  "#9BE564",
  "#FFB3B3",
  "#6EE7D8"
];
var MAX_PLAYERS = 10;
var DEFAULT_SETTINGS = {
  cycles: 1,
  roundSeconds: 60,
  categories: ["movies", "songs", "countries", "food", "animals"]
};
function maskPhrase(phrase, revealed) {
  const rev = revealed instanceof Set ? revealed : new Set(revealed);
  const words = [];
  let cur = [];
  [...phrase].forEach((c, i) => {
    if (c === " ") {
      if (cur.length) words.push(cur);
      cur = [];
    } else if (/[\p{L}\p{N}]/u.test(c) && !rev.has(i)) {
      cur.push({ ch: "_", hidden: true });
    } else {
      cur.push({ ch: c, hidden: false });
    }
  });
  if (cur.length) words.push(cur);
  return words;
}
function isEmojiOnly(s) {
  const t = s.replace(/[\s‍️⃣]/g, "");
  return t.length > 0 && new RegExp("\\p{Extended_Pictographic}", "u").test(t) && !/[\p{L}\p{N}]/u.test(t.replace(new RegExp("\\p{Extended_Pictographic}", "gu"), ""));
}

// src/phrases.ts
var list = (s) => s.split("|").map((x) => x.trim()).filter(Boolean);
var PHRASES = {
  movies: list(`The Lion King|Titanic|Frozen|Jurassic Park|Finding Nemo|Spider-Man|Toy Story|Harry Potter|The Matrix|Shrek|Jaws|Star Wars|Avatar|The Avengers|Batman|Superman|Black Panther|Wonder Woman|Iron Man|Captain America|Thor|Aladdin|Beauty and the Beast|Cinderella|Snow White|The Little Mermaid|Moana|Encanto|Coco|Up|Cars|Ratatouille|WALL-E|Monsters Inc|Inside Out|The Incredibles|Kung Fu Panda|Madagascar|Ice Age|Despicable Me|Minions|How to Train Your Dragon|Mulan|Pocahontas|Tangled|Brave|Zootopia|Bambi|Dumbo|Pinocchio|Peter Pan|Alice in Wonderland|The Jungle Book|101 Dalmatians|Home Alone|Back to the Future|E.T.|Ghostbusters|Indiana Jones|Rocky|Top Gun|Forrest Gump|Gladiator|Braveheart|Jumanji|The Mask|Men in Black|Mission Impossible|James Bond|Pirates of the Caribbean|The Lord of the Rings|The Hobbit|The Hunger Games|Twilight|Maleficent|The Wizard of Oz|Mary Poppins|The Sound of Music|Grease|Mamma Mia|La La Land|Barbie|Oppenheimer|Inception|Interstellar|Gravity|The Martian|Joker|Psycho|The Exorcist|Scream|It|Alien|Terminator|Godzilla|King Kong|Transformers|Fast and Furious|Karate Kid|Mean Girls|Bridesmaids|The Godfather|Casablanca|Grown Ups|Sing|Trolls|Paddington|Lilo and Stitch|Hercules|Tarzan`),
  songs: list(`Happy Birthday|Let It Go|Thriller|Yesterday|Single Ladies|Bohemian Rhapsody|Shake It Off|Despacito|Baby Shark|Hey Jude|Rolling in the Deep|Imagine|Billie Jean|Smells Like Teen Spirit|Hotel California|Stairway to Heaven|Sweet Child O Mine|Dancing Queen|Waterloo|Mamma Mia|Africa|Take On Me|Girls Just Want to Have Fun|Like a Virgin|Material Girl|Vogue|Halo|Crazy in Love|Umbrella|Diamonds|Work|Rude Boy|Poker Face|Bad Romance|Born This Way|Just Dance|Firework|Roar|Dark Horse|Teenage Dream|Blank Space|Love Story|Anti-Hero|Cruel Summer|Bad Guy|Happier Than Ever|Shape of You|Perfect|Thinking Out Loud|Someone Like You|Hello|Skyfall|Uptown Funk|Happy|Get Lucky|Blinding Lights|Levitating|Dance Monkey|Old Town Road|Sunflower|Believer|Radioactive|Counting Stars|Viva la Vida|Yellow|Clocks|Fix You|Creep|Wonderwall|Champagne Supernova|Livin on a Prayer|Eye of the Tiger|We Will Rock You|We Are the Champions|Another One Bites the Dust|Under Pressure|Don't Stop Believin|Sweet Caroline|Lose Yourself|Stan|Gangnam Style|Macarena|Waka Waka|Sorry|Baby|Love Yourself|Closer|Titanium|Wrecking Ball|Toxic|Oops I Did It Again|Everybody|Bye Bye Bye|Wannabe|Mr Brightside|Seven Nation Army|Back in Black|Thunderstruck|Jingle Bells|Silent Night|Twinkle Twinkle Little Star|Old MacDonald|Row Row Row Your Boat`),
  countries: list(`Japan|Brazil|Egypt|Australia|Italy|Mexico|Canada|Ethiopia|Switzerland|India|Greece|Norway|France|Germany|Spain|Portugal|United Kingdom|Ireland|Netherlands|Belgium|Sweden|Denmark|Finland|Iceland|Poland|Russia|Ukraine|Turkey|China|South Korea|North Korea|Thailand|Vietnam|Indonesia|Philippines|Malaysia|Singapore|Pakistan|Bangladesh|Nepal|Sri Lanka|Iran|Iraq|Israel|Saudi Arabia|United Arab Emirates|Qatar|Jordan|Lebanon|Morocco|Algeria|Tunisia|Libya|Nigeria|Ghana|Kenya|Tanzania|Uganda|Rwanda|Somalia|Sudan|South Africa|Zimbabwe|Madagascar|Namibia|Botswana|Senegal|Cameroon|Argentina|Chile|Peru|Colombia|Venezuela|Bolivia|Ecuador|Uruguay|Paraguay|Cuba|Jamaica|Haiti|Dominican Republic|Panama|Costa Rica|Guatemala|Honduras|New Zealand|Fiji|Mongolia|Kazakhstan|Afghanistan|Austria|Hungary|Romania|Bulgaria|Croatia|Serbia|Czech Republic|Slovakia|Scotland|Luxembourg|Monaco|Cambodia|Myanmar|Bhutan|United States`),
  food: list(`Pizza|Sushi|Hot Dog|Ice Cream|Pancakes|Spaghetti|Popcorn|French Fries|Taco|Chocolate Cake|Fried Chicken|Watermelon|Hamburger|Cheeseburger|Sandwich|Burrito|Nachos|Quesadilla|Lasagna|Ravioli|Macaroni and Cheese|Meatballs|Pad Thai|Fried Rice|Ramen|Dumplings|Spring Rolls|Curry|Falafel|Hummus|Kebab|Shawarma|Gyro|Paella|Croissant|Baguette|Pretzel|Bagel|Donut|Cupcake|Brownie|Cookie|Apple Pie|Cheesecake|Waffles|Cereal|Oatmeal|Omelette|Scrambled Eggs|Bacon|Sausage|Steak|Roast Chicken|Fish and Chips|Lobster|Shrimp|Crab|Oyster|Salmon|Tuna|Caesar Salad|Soup|Chili|Pot Pie|Casserole|Stew|Grilled Cheese|Peanut Butter|Jelly|Honey|Maple Syrup|Cotton Candy|Candy Cane|Lollipop|Gummy Bears|Marshmallow|Milkshake|Lemonade|Orange Juice|Coffee|Hot Chocolate|Bubble Tea|Banana|Strawberry|Blueberry|Pineapple|Mango|Avocado|Coconut|Cherry|Grapes|Peach|Pear|Lemon|Kiwi|Broccoli|Carrot|Potato|Tomato|Corn on the Cob|Mushroom|Garlic Bread|Injera|Jollof Rice|Biryani`),
  animals: list(`Elephant|Penguin|Giraffe|Octopus|Kangaroo|Flamingo|Dolphin|Chameleon|Butterfly|Crocodile|Panda|Hedgehog|Lion|Tiger|Leopard|Cheetah|Jaguar|Panther|Wolf|Fox|Bear|Polar Bear|Koala|Sloth|Monkey|Gorilla|Chimpanzee|Orangutan|Zebra|Horse|Donkey|Camel|Llama|Rhinoceros|Hippopotamus|Buffalo|Bison|Moose|Deer|Reindeer|Squirrel|Chipmunk|Rabbit|Hamster|Mouse|Rat|Beaver|Otter|Seal|Walrus|Whale|Shark|Stingray|Jellyfish|Seahorse|Starfish|Turtle|Frog|Toad|Snake|Lizard|Iguana|Dinosaur|Eagle|Owl|Parrot|Peacock|Swan|Duck|Goose|Rooster|Turkey|Ostrich|Pelican|Toucan|Hummingbird|Woodpecker|Bat|Bee|Ant|Spider|Scorpion|Ladybug|Caterpillar|Grasshopper|Dragonfly|Mosquito|Snail|Worm|Cow|Pig|Sheep|Goat|Dog|Cat|Platypus|Armadillo|Meerkat|Warthog|Skunk|Raccoon|Porcupine`)
};

// src/config.ts
var n = (k, d) => process.env[k] ? Number(process.env[k]) : d;
var CFG = {
  choosingMs: n("CHOOSING_MS", 15e3),
  // describer has this long to pick before auto-pick
  roundEndMs: n("ROUND_END_MS", 8e3),
  graceMs: n("GRACE_MS", 1e4),
  // in a game: how long a dropped player may reconnect before consequences
  lobbyGraceMs: n("LOBBY_GRACE_MS", 3 * 6e4),
  // in the lobby (host may background the tab to share the link)
  emptyRoomMs: n("EMPTY_ROOM_MS", 10 * 6e4),
  // no connected players
  idleRoomMs: n("IDLE_ROOM_MS", 30 * 6e4)
  // no player actions
};
var LIMITS = {
  createsPerMin: n("CREATES_PER_MIN", 5),
  joinsPerMin: n("JOINS_PER_MIN", 20),
  failedJoinsMax: n("FAILED_JOINS_MAX", 10),
  // wrong code / room full / in progress ...
  failedJoinsWindowMs: n("FAILED_JOINS_WINDOW_MS", 10 * 6e4),
  trustProxyHops: n("TRUST_PROXY_HOPS", 0)
  // 0 = use socket address; 1 = behind one reverse proxy (reads X-Forwarded-For)
};
var isProd = process.env.NODE_ENV === "production";
var origins = (process.env.CLIENT_ORIGIN ?? (isProd ? "" : "http://localhost:3000")).split(",").map((o) => o.trim().replace(/\/+$/, "")).filter(Boolean);
var DEPLOY = {
  port: Number(process.env.PORT ?? 4e3),
  isProd,
  /** Exact browser origins allowed to talk to us, e.g. https://mojimime.example.com */
  clientOrigins: origins,
  logLevel: (process.env.LOG_LEVEL ?? "info").toLowerCase()
};

// src/limit.ts
var TokenBucket = class {
  constructor(burst, perSec) {
    this.burst = burst;
    this.perSec = perSec;
    this.tokens = burst;
  }
  burst;
  perSec;
  tokens;
  last = Date.now();
  take(now = Date.now()) {
    this.tokens = Math.min(this.burst, this.tokens + (now - this.last) / 1e3 * this.perSec);
    this.last = now;
    if (this.tokens < 1) return false;
    this.tokens -= 1;
    return true;
  }
};

// src/room.ts
var REVEAL_AT = [30, 15];
var DESCRIBER_POINTS_PER_GUESSER = 75;
var norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, "");
var stripArticle = (s) => s.toLowerCase().replace(/^(the|a|an)\s+/, "");
var sameAnswer = (guess, phrase) => norm(guess) === norm(phrase) || norm(stripArticle(guess)) === norm(stripArticle(phrase));
var CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function makeCode(taken) {
  for (; ; ) {
    const c = Array.from({ length: 4 }, () => CODE_CHARS[randomBytes(1)[0] % CODE_CHARS.length]).join("");
    if (!taken(c)) return c;
  }
}
var Room = class {
  constructor(code, onChange) {
    this.code = code;
    this.onChange = onChange;
  }
  code;
  onChange;
  players = /* @__PURE__ */ new Map();
  // insertion order = join order
  settings = { ...DEFAULT_SETTINGS };
  phase = "lobby";
  hostId = "";
  // game state
  order = [];
  roundIdx = -1;
  totalRounds = 0;
  describerId = null;
  usedPhrases = /* @__PURE__ */ new Set();
  choices = null;
  secret = null;
  revealed = /* @__PURE__ */ new Set();
  revealsDone = 0;
  clues = [];
  chat = [];
  deltas = /* @__PURE__ */ new Map();
  deadline = null;
  roundStartedAt = 0;
  result = null;
  /** last *player* action (timers don't count), for idle cleanup */
  lastActive = Date.now();
  noConnectedSince = null;
  lowSince = null;
  /* ---------- membership ---------- */
  addPlayer(name, avatar, socketId) {
    if (this.phase !== "lobby") return "Game already in progress";
    if (this.players.size >= MAX_PLAYERS) return "Room is full";
    const used = new Set([...this.players.values()].map((p2) => p2.color));
    const color = AVATAR_COLORS.find((c) => !used.has(c)) ?? AVATAR_COLORS[this.players.size % AVATAR_COLORS.length];
    const p = {
      id: randomUUID().slice(0, 8),
      token: randomBytes(16).toString("hex"),
      socketId,
      disconnectedAt: null,
      guessLimit: new TokenBucket(3, 3),
      clueLimit: new TokenBucket(1, 1),
      name: name.trim().slice(0, SESSION_LIMITS.nameMax) || "Player",
      avatar: AVATAR_EMOJIS.includes(avatar) ? avatar : AVATAR_EMOJIS[0],
      color,
      score: 0,
      connected: true,
      isHost: this.players.size === 0,
      hasGuessed: false
    };
    if (p.isHost) this.hostId = p.id;
    this.players.set(p.id, p);
    this.touch();
    return p;
  }
  byToken(token) {
    if (!token) return void 0;
    return [...this.players.values()].find((p) => p.token === token);
  }
  bySocket(socketId) {
    return [...this.players.values()].find((p) => p.socketId === socketId);
  }
  touch() {
    this.onChange(this);
  }
  activity() {
    this.lastActive = Date.now();
  }
  markDisconnected(id) {
    const p = this.players.get(id);
    if (!p) return;
    p.connected = false;
    p.socketId = null;
    p.disconnectedAt = Date.now();
    if (this.phase === "round") this.pushChat({ kind: "system", text: `${p.name} disconnected \u{1F4A4}` });
    this.touch();
  }
  markReconnected(p, socketId) {
    const wasAway = !p.connected;
    p.connected = true;
    p.socketId = socketId;
    p.disconnectedAt = null;
    if (wasAway && this.phase === "round") this.pushChat({ kind: "system", text: `${p.name} is back! \u{1F44B}` });
    this.touch();
  }
  passHost() {
    const next = [...this.players.values()].find((p) => p.connected) ?? [...this.players.values()][0];
    this.hostId = next?.id ?? "";
  }
  /** Explicit leave, or removal after the grace period in the lobby. */
  removePlayer(id) {
    const p = this.players.get(id);
    if (!p) return;
    this.players.delete(id);
    if (this.hostId === id) this.passHost();
    if (this.phase === "round") this.pushChat({ kind: "system", text: `${p.name} left` });
    if (this.phase === "choosing" || this.phase === "round") {
      if (id === this.describerId) this.skipRound();
      else if (this.phase === "round" && this.allGuessed()) this.endRound();
    }
    this.touch();
  }
  /** Describer is gone: abandon this round (points already earned stay). */
  skipRound() {
    if (this.phase === "choosing") return this.nextRound();
    if (this.phase === "round") this.endRound(true);
  }
  goFinal() {
    this.phase = "final";
    this.resetRoundState();
    this.touch();
  }
  /* ---------- settings ---------- */
  updateSettings(by, s) {
    if (by !== this.hostId || this.phase !== "lobby") return;
    const cats = [...new Set(s.categories)].filter((c) => CATEGORIES.some((x) => x.id === c));
    if (![1, 2, 3].includes(s.cycles) || ![45, 60, 90].includes(s.roundSeconds) || cats.length === 0) return;
    this.settings = { cycles: s.cycles, roundSeconds: s.roundSeconds, categories: cats };
    this.touch();
  }
  /* ---------- game flow ---------- */
  start(by) {
    if (by !== this.hostId || this.phase !== "lobby") return;
    const ready = [...this.players.values()].filter((p) => p.connected);
    if (ready.length < 2) return;
    this.order = ready.map((p) => p.id);
    this.totalRounds = this.order.length * this.settings.cycles;
    this.roundIdx = -1;
    this.usedPhrases.clear();
    this.players.forEach((p) => {
      p.score = 0;
      p.hasGuessed = false;
    });
    this.nextRound();
  }
  playAgain(by) {
    if (by !== this.hostId || this.phase !== "final") return;
    this.phase = "lobby";
    this.resetRoundState();
    this.players.forEach((p) => {
      p.score = 0;
      p.hasGuessed = false;
    });
    this.roundIdx = -1;
    this.touch();
  }
  resetRoundState() {
    this.describerId = null;
    this.choices = null;
    this.secret = null;
    this.revealed.clear();
    this.revealsDone = 0;
    this.clues = [];
    this.chat = [];
    this.deltas.clear();
    this.deadline = null;
    this.result = null;
  }
  pickChoices() {
    const out = [];
    const cats = this.settings.categories;
    let guard = 0;
    while (out.length < 3 && guard++ < 200) {
      const category = cats[Math.floor(Math.random() * cats.length)];
      const pool = PHRASES[category];
      const phrase = pool[Math.floor(Math.random() * pool.length)];
      if (this.usedPhrases.has(phrase) || out.some((o) => o.phrase === phrase)) continue;
      out.push({ phrase, category });
    }
    while (out.length < 3) {
      const category = cats[Math.floor(Math.random() * cats.length)];
      const pool = PHRASES[category];
      const phrase = pool[Math.floor(Math.random() * pool.length)];
      if (!out.some((o) => o.phrase === phrase)) out.push({ phrase, category });
    }
    return out;
  }
  nextRound() {
    this.roundIdx++;
    if (this.roundIdx >= this.totalRounds) {
      this.phase = "final";
      this.resetRoundState();
      this.touch();
      return;
    }
    this.resetRoundState();
    this.players.forEach((p) => {
      p.hasGuessed = false;
    });
    for (let i = 0; i < this.order.length; i++) {
      const cand = this.players.get(this.order[this.roundIdx % this.order.length]);
      if (cand?.connected) break;
      this.roundIdx++;
      if (this.roundIdx >= this.totalRounds) {
        this.phase = "final";
        this.resetRoundState();
        return this.touch();
      }
    }
    this.describerId = this.order[this.roundIdx % this.order.length];
    this.choices = this.pickChoices();
    this.phase = "choosing";
    this.deadline = Date.now() + CFG.choosingMs;
    this.touch();
  }
  choose(by, index) {
    if (this.phase !== "choosing" || by !== this.describerId || !this.choices) return;
    const c = this.choices[index];
    if (c) this.beginRound(c);
  }
  beginRound(c) {
    this.secret = c;
    this.usedPhrases.add(c.phrase);
    this.choices = null;
    this.phase = "round";
    this.roundStartedAt = Date.now();
    this.deadline = this.roundStartedAt + this.settings.roundSeconds * 1e3;
    this.revealed.clear();
    this.revealsDone = 0;
    this.touch();
  }
  sendClue(by, emojis) {
    if (this.phase !== "round" || by !== this.describerId) return "Not your turn";
    if (!this.players.get(by)?.clueLimit.take()) return "Slow down!";
    const s = emojis.trim();
    if (!isEmojiOnly(s)) return "Emojis only!";
    const count = [...new Intl.Segmenter(void 0, { granularity: "grapheme" }).segment(s)].length;
    if (count > SESSION_LIMITS.clueEmojisMax) return `Max ${SESSION_LIMITS.clueEmojisMax} emojis per clue`;
    if (this.clues.length >= SESSION_LIMITS.cluesPerRound) return "Too many clues";
    this.clues.push({ id: randomUUID().slice(0, 8), emojis: s });
    this.touch();
    return null;
  }
  guess(by, raw) {
    const p = this.players.get(by);
    if (!p || this.phase !== "round" || !this.secret || by === this.describerId || p.hasGuessed) return;
    if (!p.guessLimit.take()) return;
    const text = raw.trim().slice(0, SESSION_LIMITS.guessMax);
    if (!text) return;
    if (sameAnswer(text, this.secret.phrase)) {
      const total = this.settings.roundSeconds * 1e3;
      const left = Math.max(0, (this.deadline ?? 0) - Date.now());
      const pts = 100 + Math.round(400 * left / total);
      p.hasGuessed = true;
      p.score += pts;
      this.deltas.set(p.id, { playerId: p.id, points: pts, role: "guesser", guessed: true });
      const d = this.players.get(this.describerId);
      if (d) {
        d.score += DESCRIBER_POINTS_PER_GUESSER;
        const prev = this.deltas.get(d.id);
        this.deltas.set(d.id, { playerId: d.id, role: "describer", guessed: false, points: (prev?.points ?? 0) + DESCRIBER_POINTS_PER_GUESSER });
      }
      this.pushChat({ kind: "system", text: `${p.name} guessed the phrase! \u{1F389}` });
      if (this.allGuessed()) return this.endRound();
    } else {
      this.pushChat({ kind: "guess", playerId: p.id, text });
    }
    this.touch();
  }
  allGuessed() {
    const eligible = [...this.players.values()].filter((p) => p.connected && p.id !== this.describerId);
    return eligible.length > 0 && eligible.every((p) => p.hasGuessed);
  }
  pushChat(m) {
    this.chat.push({ id: randomUUID().slice(0, 8), ...m });
    if (this.chat.length > 100) this.chat.shift();
  }
  endRound(skipped = false) {
    if (this.phase !== "round" || !this.secret) return;
    const deltas = [...this.players.values()].map((p) => this.deltas.get(p.id) ?? { playerId: p.id, points: 0, role: p.id === this.describerId ? "describer" : "guesser", guessed: false });
    this.result = { phrase: this.secret.phrase, category: this.secret.category, clues: this.clues, deltas, skipped };
    this.phase = "roundEnd";
    this.deadline = Date.now() + CFG.roundEndMs;
    this.touch();
  }
  skipWait(by) {
    if (by === this.hostId && this.phase === "roundEnd") this.nextRound();
  }
  /** Called ~3x/second by the server loop. */
  tick(now) {
    this.housekeeping(now);
    if (this.phase === "choosing" && this.deadline && now >= this.deadline && this.choices) {
      this.beginRound(this.choices[0]);
    } else if (this.phase === "round" && this.secret && this.deadline) {
      const left = Math.ceil((this.deadline - now) / 1e3);
      while (this.revealsDone < REVEAL_AT.length && left <= REVEAL_AT[this.revealsDone] && left > 0) {
        this.revealOne();
        this.revealsDone++;
        this.touch();
      }
      if (now >= this.deadline) this.endRound();
    } else if (this.phase === "roundEnd" && this.deadline && now >= this.deadline) {
      this.nextRound();
    }
  }
  /** Disconnect consequences, once a player has been gone longer than the grace period. */
  housekeeping(now) {
    const grace = CFG.graceMs;
    const gone = (p, g = grace) => !p.connected && p.disconnectedAt !== null && now - p.disconnectedAt > g;
    const anyConnected = [...this.players.values()].some((p) => p.connected);
    if (this.phase === "lobby") {
      if (anyConnected) {
        for (const p of [...this.players.values()]) if (gone(p, CFG.lobbyGraceMs)) this.removePlayer(p.id);
      }
    } else {
      const host = this.players.get(this.hostId);
      if (host && gone(host) && anyConnected) {
        this.passHost();
        this.touch();
      }
    }
    const d = this.describerId ? this.players.get(this.describerId) : void 0;
    if (d && gone(d) && (this.phase === "choosing" || this.phase === "round")) {
      this.skipRound();
    }
    if (this.phase === "choosing" || this.phase === "round" || this.phase === "roundEnd") {
      const connected = [...this.players.values()].filter((p) => p.connected).length;
      if (connected < 2) {
        this.lowSince ??= now;
        if (now - this.lowSince > grace) {
          this.lowSince = null;
          this.goFinal();
        }
      } else this.lowSince = null;
    } else this.lowSince = null;
    this.noConnectedSince = anyConnected ? null : this.noConnectedSince ?? now;
  }
  revealOne() {
    const phrase = this.secret.phrase;
    const hidden = [...phrase].map((c, i) => ({ c, i })).filter(({ c, i }) => /[\p{L}\p{N}]/u.test(c) && !this.revealed.has(i));
    if (hidden.length <= Math.ceil(phrase.replace(/[^\p{L}\p{N}]/gu, "").length / 2)) return;
    this.revealed.add(hidden[Math.floor(Math.random() * hidden.length)].i);
  }
  /* ---------- per-recipient view (the ONLY place secrets can leak) ---------- */
  viewFor(playerId) {
    const isDescriber = playerId === this.describerId;
    const live = this.phase === "round" && this.secret;
    const showPhrase = !!live && isDescriber;
    return {
      code: this.code,
      phase: this.phase,
      meId: playerId,
      players: [...this.players.values()].map(({ token: _t, socketId: _s, ...pub }) => ({ ...pub, isHost: pub.id === this.hostId })),
      settings: this.settings,
      roundNo: Math.min(this.roundIdx + 1, this.totalRounds),
      totalRounds: this.totalRounds,
      describerId: this.describerId,
      category: live ? this.secret.category : null,
      masked: live ? maskPhrase(this.secret.phrase, showPhrase ? [...this.secret.phrase].map((_, i) => i) : this.revealed) : null,
      phrase: showPhrase ? this.secret.phrase : null,
      choices: this.phase === "choosing" && isDescriber ? this.choices : null,
      clues: this.clues,
      chat: this.chat,
      totalSeconds: this.settings.roundSeconds,
      deadline: this.deadline,
      serverNow: Date.now(),
      result: this.phase === "roundEnd" ? this.result : null
    };
  }
};

// src/log.ts
var ts = () => (/* @__PURE__ */ new Date()).toISOString();
var log = {
  info: (...a) => console.log(ts(), "INFO ", ...a),
  warn: (...a) => console.warn(ts(), "WARN ", ...a),
  debug: (...a) => {
    if (DEPLOY.logLevel === "debug") console.log(ts(), "DEBUG", ...a);
  }
};

// src/ipLimit.ts
var byIp = /* @__PURE__ */ new Map();
function clientIp(socket) {
  if (LIMITS.trustProxyHops > 0) {
    const xff = String(socket.handshake.headers["x-forwarded-for"] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    const ip = xff[xff.length - LIMITS.trustProxyHops];
    if (ip) return ip;
  }
  return socket.handshake.address;
}
function state(ip) {
  let s = byIp.get(ip);
  if (!s) {
    s = {
      creates: new TokenBucket(LIMITS.createsPerMin, LIMITS.createsPerMin / 60),
      joins: new TokenBucket(LIMITS.joinsPerMin, LIMITS.joinsPerMin / 60),
      fails: 0,
      failsResetAt: Date.now() + LIMITS.failedJoinsWindowMs,
      seen: Date.now()
    };
    byIp.set(ip, s);
  }
  s.seen = Date.now();
  if (Date.now() > s.failsResetAt) {
    s.fails = 0;
    s.failsResetAt = Date.now() + LIMITS.failedJoinsWindowMs;
  }
  return s;
}
var TOO_MANY = "Too many attempts. Please wait a bit and try again.";
var allowCreate = (ip) => state(ip).creates.take();
function allowJoin(ip) {
  const s = state(ip);
  if (s.fails >= LIMITS.failedJoinsMax) return false;
  return s.joins.take();
}
var recordFailedJoin = (ip) => {
  state(ip).fails++;
};
setInterval(() => {
  const cutoff = Date.now() - Math.max(LIMITS.failedJoinsWindowMs, 6e4) * 2;
  for (const [ip, s] of byIp) if (s.seen < cutoff) byIp.delete(ip);
}, 6e4).unref();

// src/index.ts
if (DEPLOY.isProd && DEPLOY.clientOrigins.length === 0) {
  console.error("CLIENT_ORIGIN is required in production (e.g. https://your-app.vercel.app). Refusing to start with open CORS.");
  process.exit(1);
}
var shuttingDown = false;
var rooms = /* @__PURE__ */ new Map();
var http = createServer((req, res) => {
  const path = (req.url ?? "").split("?")[0];
  if (req.method === "GET" && path === "/health") {
    let players = 0, connected = 0;
    for (const r of rooms.values()) for (const p of r.players.values()) {
      players++;
      if (p.connected) connected++;
    }
    const body = {
      ok: !shuttingDown,
      rooms: rooms.size,
      connections: io.engine.clientsCount,
      players,
      connectedPlayers: connected,
      uptimeSeconds: Math.round(process.uptime())
    };
    res.writeHead(shuttingDown ? 503 : 200, { "content-type": "application/json", "cache-control": "no-store" });
    res.end(JSON.stringify(body));
  } else {
    res.writeHead(404);
    res.end();
  }
});
var io = new Server(http, {
  // Browsers must come from CLIENT_ORIGIN. (CORS covers the polling transport; allowRequest also
  // covers the websocket upgrade, which CORS doesn't.) Requests with no Origin header are non-browser clients.
  cors: { origin: DEPLOY.clientOrigins.length ? DEPLOY.clientOrigins : false },
  allowRequest: (req, cb) => {
    const origin = req.headers.origin;
    if (!origin || DEPLOY.clientOrigins.length === 0 || DEPLOY.clientOrigins.includes(origin)) return cb(null, true);
    log.warn(`rejected connection from origin ${origin}`);
    cb("origin not allowed", false);
  }
});
function broadcast(room) {
  for (const p of room.players.values()) {
    if (p.socketId) io.to(p.socketId).emit("room:state", room.viewFor(p.id));
  }
}
var newRoom = () => {
  const code = makeCode((c) => rooms.has(c));
  const room = new Room(code, broadcast);
  rooms.set(code, room);
  return room;
};
function closeRoom(code, reason) {
  const room = rooms.get(code);
  if (!room) return;
  for (const p of room.players.values()) if (p.socketId) io.to(p.socketId).emit("room:closed", reason);
  rooms.delete(code);
}
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of [...rooms]) {
    room.tick(now);
    if (room.players.size === 0) rooms.delete(code);
    else if (room.noConnectedSince && now - room.noConnectedSince > CFG.emptyRoomMs) rooms.delete(code);
    else if (now - room.lastActive > CFG.idleRoomMs) closeRoom(code, "Room closed due to inactivity");
  }
}, 250);
io.on("connection", (socket) => {
  let current = null;
  const ip = clientIp(socket);
  log.debug(`connect id=${socket.id} ip=${ip} socketAddress=${socket.handshake.address} x-forwarded-for=${JSON.stringify(socket.handshake.headers["x-forwarded-for"] ?? null)} trustProxyHops=${LIMITS.trustProxyHops}`);
  const bind = (room, playerId) => {
    current = { room, playerId };
    room.activity();
    socket.join(room.code);
  };
  const ctx = () => current;
  const clean = (s, max) => typeof s === "string" ? s.trim().slice(0, max) : "";
  socket.on("room:create", (p, cb) => {
    const name = clean(p?.name, SESSION_LIMITS.nameMax);
    if (!name) return cb?.({ ok: false, error: "Enter a name" });
    if (shuttingDown) return cb({ ok: false, error: "Server is restarting. Try again in a moment." });
    if (!allowCreate(ip)) return cb({ ok: false, error: TOO_MANY });
    const room = newRoom();
    room.activity();
    const player = room.addPlayer(name, clean(p.avatar, 8), socket.id);
    if (typeof player === "string") return cb({ ok: false, error: player });
    bind(room, player.id);
    cb({ ok: true, token: player.token, code: room.code });
    room.touch();
  });
  socket.on("room:join", (p, cb) => {
    if (shuttingDown) return cb?.({ ok: false, error: "Server is restarting. Try again in a moment." });
    if (!allowJoin(ip)) return cb?.({ ok: false, error: TOO_MANY });
    const fail = (error) => {
      recordFailedJoin(ip);
      cb?.({ ok: false, error });
    };
    const room = rooms.get(clean(p?.code, 4).toUpperCase());
    if (!room) return fail("Room not found");
    const returning = room.byToken(typeof p.token === "string" ? p.token : void 0);
    if (returning) {
      bind(room, returning.id);
      cb({ ok: true, token: returning.token, code: room.code });
      return room.markReconnected(returning, socket.id);
    }
    const name = clean(p?.name, SESSION_LIMITS.nameMax);
    if (!name) return cb?.({ ok: false, error: "Enter a name" });
    const player = room.addPlayer(name, clean(p.avatar, 8), socket.id);
    if (typeof player === "string") return fail(player);
    bind(room, player.id);
    cb({ ok: true, token: player.token, code: room.code });
    room.touch();
  });
  socket.on("room:leave", () => {
    const c = ctx();
    if (!c) return;
    const { room, playerId } = c;
    socket.leave(room.code);
    current = null;
    room.removePlayer(playerId);
    if (room.players.size === 0) rooms.delete(room.code);
  });
  socket.on("room:settings", (s) => {
    const c = ctx();
    if (c && s) {
      c.room.activity();
      c.room.updateSettings(c.playerId, s);
    }
  });
  socket.on("game:start", () => {
    const c = ctx();
    if (c) {
      c.room.activity();
      c.room.start(c.playerId);
    }
  });
  socket.on("game:again", () => {
    const c = ctx();
    if (c) {
      c.room.activity();
      c.room.playAgain(c.playerId);
    }
  });
  socket.on("phrase:choose", (i) => {
    const c = ctx();
    if (c && Number.isInteger(i)) {
      c.room.activity();
      c.room.choose(c.playerId, i);
    }
  });
  socket.on("round:next", () => {
    const c = ctx();
    if (c) {
      c.room.activity();
      c.room.skipWait(c.playerId);
    }
  });
  socket.on("guess:send", (t) => {
    const c = ctx();
    if (c && typeof t === "string") {
      c.room.activity();
      c.room.guess(c.playerId, t);
    }
  });
  socket.on("clue:send", (e, cb) => {
    const c = ctx();
    if (!c || typeof e !== "string") return cb?.({ ok: false, error: "Bad request" });
    c.room.activity();
    const err = c.room.sendClue(c.playerId, e);
    cb?.(err ? { ok: false, error: err } : { ok: true });
  });
  socket.on("disconnect", () => {
    const c = ctx();
    if (!c) return;
    const p = c.room.players.get(c.playerId);
    if (p && p.socketId === socket.id) c.room.markDisconnected(p.id);
  });
});
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  log.info(`${signal} received: notifying ${io.engine.clientsCount} connection(s), ${rooms.size} room(s) will be lost`);
  io.emit("server:restarting", "The server is restarting. Your game will be interrupted; please rejoin in a moment.");
  setTimeout(() => {
    io.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 1e3).unref();
  }, 1500);
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
http.listen(DEPLOY.port, () => {
  log.info(`Mojimime server on :${DEPLOY.port} (${DEPLOY.isProd ? "production" : "development"}), CORS origins: ${DEPLOY.clientOrigins.join(", ") || "(none)"}, trustProxyHops=${LIMITS.trustProxyHops}, logLevel=${DEPLOY.logLevel}`);
});
//# sourceMappingURL=index.js.map
