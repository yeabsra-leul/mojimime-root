// Compact searchable emoji set for the describer's picker. "emoji keyword keyword ..."
const RAW: Record<string, string> = {
  Faces:
    "😀 grin happy|😂 laugh joy lol|🥹 touched tear|😍 love heart eyes|🤩 star struck wow|😎 cool sunglasses|🤓 nerd|🥳 party celebrate|😭 cry sob sad|😡 angry mad|😱 scream scared fear|🤔 think|🤫 shh quiet secret|😴 sleep tired|🤢 sick nauseated|🤮 vomit|🥵 hot sweat|🥶 cold freezing|😈 devil evil|👻 ghost|💀 skull dead|🤡 clown|👽 alien|🤖 robot|😇 angel|🥺 pleading|😏 smirk|🙄 eyeroll|😬 grimace|🤯 mind blown",
  People:
    "👶 baby|🧒 child kid|👦 boy|👧 girl|🧑 person|👨 man|👩 woman|🧓 old elder|👸 princess|🤴 prince|🦸 superhero|🦹 villain|🧙 wizard mage|🧛 vampire|🧟 zombie|🧞 genie|🧜 mermaid|🧚 fairy|👮 police cop|👷 builder worker|🕵️ detective spy|👨‍🚀 astronaut|👨‍🍳 chef cook|🥷 ninja|🤺 fencing|💃 dance|🕺 dancer|🏃 run|🚶 walk|🙏 pray please|👏 clap|💪 strong muscle|👍 thumbs up good|👎 thumbs down bad|✌️ peace victory|🤞 luck fingers crossed|👀 eyes look|👂 ear listen|👃 nose smell|👄 mouth lips|🧠 brain|🫀 heart organ|🦷 tooth|🦴 bone",
  Animals:
    "🐶 dog|🐱 cat|🐭 mouse|🐹 hamster|🐰 rabbit bunny|🦊 fox|🐻 bear|🐼 panda|🐨 koala|🐯 tiger|🦁 lion king|🐮 cow|🐷 pig|🐸 frog|🐵 monkey|🐒 monkey|🦍 gorilla|🐔 chicken|🐧 penguin|🐦 bird|🦆 duck|🦅 eagle|🦉 owl|🦇 bat|🐺 wolf|🐗 boar warthog|🐴 horse|🦄 unicorn|🐝 bee|🐛 bug caterpillar|🦋 butterfly|🐌 snail|🐞 ladybug|🐜 ant|🕷️ spider|🦂 scorpion|🐢 turtle|🐍 snake|🦎 lizard|🦖 t-rex dinosaur|🦕 dinosaur|🐙 octopus|🦑 squid|🦀 crab|🦞 lobster|🐠 fish|🐟 fish|🐬 dolphin|🐳 whale|🦈 shark|🐊 crocodile|🐅 tiger|🐆 leopard|🦓 zebra|🦒 giraffe|🐘 elephant|🦏 rhino|🐪 camel|🦘 kangaroo|🦥 sloth|🦦 otter|🐿️ squirrel chipmunk|🦔 hedgehog|🦩 flamingo|🦜 parrot|🦢 swan|🐕 dog|🐈 cat",
  Nature:
    "🌳 tree|🌴 palm tree tropical|🌵 cactus desert|🌲 pine|🌸 blossom flower|🌹 rose|🌻 sunflower|🍀 clover luck|🍁 maple leaf canada autumn|🍄 mushroom|🌍 earth globe world|🌎 earth americas|🌏 earth asia|🌙 moon night|🌞 sun face|☀️ sun|⭐ star|🌟 glowing star|✨ sparkles magic|⚡ lightning bolt|🔥 fire hot|💧 water drop|🌊 wave ocean sea|❄️ snow snowflake|☃️ snowman|🌈 rainbow|☁️ cloud|🌧️ rain|⛈️ storm|🌪️ tornado|🌋 volcano|🏔️ mountain|🏝️ island|🏜️ desert|🌅 sunrise sunset|🌌 galaxy night sky|☄️ comet",
  Food:
    "🍎 apple|🍌 banana|🍇 grapes|🍓 strawberry|🍉 watermelon|🍊 orange|🍋 lemon|🍍 pineapple|🥭 mango|🍑 peach|🍒 cherries|🥝 kiwi|🍅 tomato|🥑 avocado|🥕 carrot|🌽 corn|🥔 potato|🌶️ chili pepper spicy|🧄 garlic|🧅 onion|🥦 broccoli|🍞 bread|🥐 croissant france|🥖 baguette france|🧀 cheese|🥚 egg|🍳 fried egg|🥞 pancakes|🥓 bacon|🥩 steak meat|🍗 chicken leg|🌭 hot dog|🍔 burger hamburger|🍟 fries|🍕 pizza|🥪 sandwich|🌮 taco mexico|🌯 burrito|🥗 salad|🍝 spaghetti pasta italy|🍜 ramen noodles|🍣 sushi japan|🍤 shrimp tempura|🍚 rice|🍛 curry|🥟 dumpling|🍦 ice cream|🍩 donut|🍪 cookie|🎂 cake birthday|🍰 cake|🍫 chocolate|🍬 candy|🍿 popcorn movie|☕ coffee|🍵 tea|🥛 milk|🍺 beer|🍷 wine|🥤 soda|🧋 bubble tea|🥜 peanut|🍯 honey",
  Activities:
    "⚽ soccer football|🏀 basketball|🏈 american football|⚾ baseball|🎾 tennis|🏐 volleyball|🏓 ping pong|🥊 boxing|🥋 karate martial arts|⛳ golf|🏹 archery|🎣 fishing|🏊 swim|🚴 bike cycling|🏄 surf|⛷️ ski|🏂 snowboard|🎮 video game controller|🕹️ joystick arcade|🎲 dice|♟️ chess|🎯 dart target|🎳 bowling|🎨 art paint|🎭 theater drama masks|🎬 movie clapper film|🎤 microphone sing|🎧 headphones music|🎹 piano keyboard|🥁 drum|🎸 guitar|🎷 saxophone|🎺 trumpet|🎻 violin|🎵 music note song|🎶 music notes|🏆 trophy win|🥇 gold medal first|🎪 circus|🎢 roller coaster",
  Travel:
    "🚗 car|🚕 taxi|🚌 bus|🚑 ambulance|🚒 fire truck|🚓 police car|🏎️ race car|🚜 tractor|🚲 bicycle|🏍️ motorcycle|🚂 train|🚄 bullet train|✈️ airplane plane|🚀 rocket space|🛸 ufo|🚁 helicopter|⛵ sailboat|🚢 ship|⚓ anchor|🗽 statue of liberty usa|🗼 tokyo tower japan|🗿 moai easter island|🏰 castle|🏯 japanese castle|🕌 mosque|⛪ church|🛕 temple|🏠 house home|🏢 office building|🏥 hospital|🏫 school|🏖️ beach|🎡 ferris wheel|🌉 bridge|⛺ tent camping|🗺️ map|🧭 compass|🛣️ road|🚦 traffic light",
  Objects:
    "⌚ watch|📱 phone|💻 laptop computer|⌨️ keyboard|📷 camera|📺 tv|📻 radio|⏰ alarm clock|⏳ hourglass time|🔦 flashlight|💡 light bulb idea|🔋 battery|💰 money bag|💵 dollar cash|💎 diamond gem|⚖️ scales justice|🔧 wrench tool|🔨 hammer|⚒️ tools|🧰 toolbox|🔑 key|🗝️ old key|🚪 door|🛏️ bed|🛁 bath|🚽 toilet|🧸 teddy bear|🎁 gift present|🎈 balloon|🎉 party popper|🎀 ribbon|📦 package box|✉️ mail letter|📚 books|📖 book open|📝 memo write|✏️ pencil|📌 pin|✂️ scissors|🔒 lock|🔓 unlock|🔔 bell|💣 bomb|🔪 knife|🛡️ shield|⚔️ swords fight|🔮 crystal ball magic|🧪 test tube science|🔬 microscope|🔭 telescope|💊 pill medicine|🩹 bandage|🧲 magnet|🪄 magic wand|👑 crown king queen|💍 ring|👓 glasses|🕶️ sunglasses|🎩 top hat|🧢 cap|👒 hat|🥾 boot|👟 sneaker|👠 high heel|👗 dress|👕 tshirt|🧥 coat|🧣 scarf|🎒 backpack|☂️ umbrella",
  Symbols:
    "❤️ heart love|🧡 orange heart|💛 yellow heart|💚 green heart|💙 blue heart|💜 purple heart|🖤 black heart|💔 broken heart|💕 hearts love|💯 hundred|❗ exclamation|❓ question|➕ plus|➖ minus|✅ check yes|❌ cross no|⛔ no entry stop|🚫 prohibited|⬆️ up arrow|⬇️ down arrow|⬅️ left arrow|➡️ right arrow|🔄 repeat cycle|🔁 loop|♾️ infinity|☮️ peace|☯️ yin yang|⚠️ warning|☢️ radioactive|☠️ skull crossbones pirate|🏳️ white flag|🏴‍☠️ pirate flag|🚩 flag|🏁 finish flag race|🔴 red circle|🟠 orange circle|🟡 yellow circle|🟢 green circle|🔵 blue circle|🟣 purple circle|⚫ black circle|⚪ white circle|🔺 triangle|🔷 diamond|💤 sleep zzz|💬 speech|💭 thought|🎵 music|💥 boom explosion|💫 dizzy|💦 splash sweat|💨 dash wind|🕳️ hole",
  Flags:
    "🇺🇸 usa america|🇬🇧 uk britain england|🇫🇷 france|🇩🇪 germany|🇮🇹 italy|🇪🇸 spain|🇯🇵 japan|🇨🇳 china|🇰🇷 korea|🇮🇳 india|🇧🇷 brazil|🇲🇽 mexico|🇨🇦 canada|🇦🇺 australia|🇷🇺 russia|🇪🇬 egypt|🇿🇦 south africa|🇳🇬 nigeria|🇪🇹 ethiopia|🇰🇪 kenya|🇦🇷 argentina|🇹🇷 turkey|🇬🇷 greece|🇳🇱 netherlands|🇸🇪 sweden|🇳🇴 norway|🇨🇭 switzerland|🇹🇭 thailand|🇻🇳 vietnam|🇮🇩 indonesia|🇸🇦 saudi arabia|🇮🇱 israel|🇮🇷 iran|🇵🇪 peru|🇨🇺 cuba|🇯🇲 jamaica|🇳🇿 new zealand|🇮🇪 ireland|🇵🇹 portugal|🇵🇱 poland|🇺🇦 ukraine",
};

export interface EmojiItem { e: string; k: string }
export const EMOJI_GROUPS: { name: string; items: EmojiItem[] }[] = Object.entries(RAW).map(([name, s]) => ({
  name,
  items: s.split("|").map((x) => {
    const i = x.indexOf(" ");
    return { e: x.slice(0, i), k: x.slice(i + 1) };
  }),
}));
