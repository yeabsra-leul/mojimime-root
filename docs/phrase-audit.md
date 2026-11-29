# English phrase audit

Levels: **1** = almost anyone in the world knows it, **2** = well known, most teenagers know it, **3** = niche,
regional or needs specific knowledge. **Describable** = it can be hinted with emojis.

Level 3 and non-describable phrases were removed. Everything left in `server/src/phrases/en.ts` is describable and
is listed there as level 1 (first list in each category) or level 2 (second list).

These are one reviewer's judgements, not usage data. The server's `pick` log lines show what players actually choose.

**Restoring a phrase:** add it to the level 1 or 2 list in `en.ts` and delete its row here.
`Czech Republic` and `Myanmar` also had banned-emoji overrides (🇨🇿 and 🇲🇲) in `server/src/ban-overrides.ts`; put
those back too.

The tables from **Counts** down to **Added** record the first audit. A later pass removed phrases that a single emoji
spells out, including some added then: see [Single-emoji phrases](#single-emoji-phrases) for that and today's totals.

**Not audited:** Amharic (`am.ts`) and Afaan Oromo (`om.ts`) are disabled drafts awaiting native-speaker review.
Their own entries are marked level 2 and none were removed. Afaan Oromo's movies and songs reuse the English lists,
levels included, so those two categories changed with this audit.

## Counts

| Category | Before | Removed | Added | Now | Level 1 | Level 2 |
|---|---|---|---|---|---|---|
| Movies | 110 | 20 | 16 | 106 | 26 | 80 |
| Songs | 103 | 51 | 55 | 107 | 7 | 100 |
| Countries | 105 | 48 | 0 | 57 | 15 | 42 |
| Food | 105 | 13 | 13 | 105 | 41 | 64 |
| Animals | 102 | 5 | 7 | 104 | 49 | 55 |

**Countries stays under 100 on purpose.** There aren't 100 countries that are both familiar and easy to hint at, so
its minimum is 50 (`server/src/languages.ts`). The other categories keep a minimum of 100.

## Removed

### Movies (20)

| Phrase | Category | Reason |
|---|---|---|
| Brave | movies | not describable: abstract one-word title |
| Gravity | movies | not describable: abstract one-word title |
| It | movies | not describable: abstract one-word title |
| Inception | movies | not describable: abstract one-word title |
| Sing | movies | not describable: abstract one-word title |
| Forrest Gump | movies | level 3: older film most teenagers haven't seen |
| Braveheart | movies | level 3: older film most teenagers haven't seen |
| The Mask | movies | level 3: older film most teenagers haven't seen |
| Grease | movies | level 3: older film most teenagers haven't seen |
| Psycho | movies | level 3: older film most teenagers haven't seen |
| The Exorcist | movies | level 3: older film most teenagers haven't seen |
| Casablanca | movies | level 3: older film most teenagers haven't seen |
| The Godfather | movies | level 3: older film most teenagers haven't seen |
| The Sound of Music | movies | level 3: mainly known to adults or musical fans |
| Mamma Mia | movies | level 3: mainly known to adults or musical fans |
| La La Land | movies | level 3: mainly known to adults or musical fans |
| The Martian | movies | level 3: mainly known to adults or musical fans |
| Bridesmaids | movies | level 3: less widely known |
| Grown Ups | movies | level 3: less widely known |
| Paddington | movies | level 3: less widely known |

### Songs (51)

| Phrase | Category | Reason |
|---|---|---|
| Yesterday | songs | not describable: abstract title |
| Imagine | songs | not describable: abstract title |
| Work | songs | not describable: abstract title |
| Perfect | songs | not describable: abstract title |
| Believer | songs | not describable: abstract title |
| Born This Way | songs | not describable: abstract title |
| Happier Than Ever | songs | not describable: abstract title |
| Someone Like You | songs | not describable: abstract title |
| Everybody | songs | not describable: abstract title |
| Closer | songs | not describable: abstract title |
| Hey Jude | songs | not describable: a name or nonsense words |
| Billie Jean | songs | not describable: a name or nonsense words |
| Stan | songs | not describable: a name or nonsense words |
| Mamma Mia | songs | not describable: a name or nonsense words |
| Waka Waka | songs | not describable: a name or nonsense words |
| Macarena | songs | not describable: a name or nonsense words |
| Wannabe | songs | not describable: a name or nonsense words |
| Bohemian Rhapsody | songs | not describable: title has no visual meaning |
| Despacito | songs | not describable: title has no visual meaning |
| Rolling in the Deep | songs | not describable: title has no visual meaning |
| Uptown Funk | songs | not describable: title has no visual meaning |
| Viva la Vida | songs | not describable: title has no visual meaning |
| Titanium | songs | not describable: title has no visual meaning |
| Lose Yourself | songs | not describable: title has no visual meaning |
| Smells Like Teen Spirit | songs | level 3: older song most teenagers don't know by name |
| Hotel California | songs | level 3: older song most teenagers don't know by name |
| Stairway to Heaven | songs | level 3: older song most teenagers don't know by name |
| Sweet Child O Mine | songs | level 3: older song most teenagers don't know by name |
| Waterloo | songs | level 3: older song most teenagers don't know by name |
| Africa | songs | level 3: older song most teenagers don't know by name |
| Take On Me | songs | level 3: older song most teenagers don't know by name |
| Like a Virgin | songs | level 3: older song most teenagers don't know by name |
| Material Girl | songs | level 3: older song most teenagers don't know by name |
| Vogue | songs | level 3: older song most teenagers don't know by name |
| Another One Bites the Dust | songs | level 3: older song most teenagers don't know by name |
| Under Pressure | songs | level 3: older song most teenagers don't know by name |
| Don't Stop Believin | songs | level 3: older song most teenagers don't know by name |
| Sweet Caroline | songs | level 3: older song most teenagers don't know by name |
| Livin on a Prayer | songs | level 3: older song most teenagers don't know by name |
| Back in Black | songs | level 3: older song most teenagers don't know by name |
| Thunderstruck | songs | level 3: older song most teenagers don't know by name |
| Seven Nation Army | songs | level 3: older song most teenagers don't know by name |
| Halo | songs | level 3: needs knowledge of the artist |
| Rude Boy | songs | level 3: needs knowledge of the artist |
| Yellow | songs | level 3: needs knowledge of the artist |
| Clocks | songs | level 3: needs knowledge of the artist |
| Fix You | songs | level 3: needs knowledge of the artist |
| Creep | songs | level 3: needs knowledge of the artist |
| Wonderwall | songs | level 3: needs knowledge of the artist |
| Champagne Supernova | songs | level 3: needs knowledge of the artist |
| Mr Brightside | songs | level 3: needs knowledge of the artist |

### Countries (48)

| Phrase | Category | Reason |
|---|---|---|
| Iran | countries | not describable: nothing distinctive to hint at |
| Iraq | countries | not describable: nothing distinctive to hint at |
| Afghanistan | countries | not describable: nothing distinctive to hint at |
| Slovakia | countries | not describable: nothing distinctive to hint at |
| Serbia | countries | not describable: nothing distinctive to hint at |
| Bulgaria | countries | not describable: nothing distinctive to hint at |
| Romania | countries | not describable: nothing distinctive to hint at |
| Malaysia | countries | level 3: less widely known |
| Bangladesh | countries | level 3: less widely known |
| Sri Lanka | countries | level 3: less widely known |
| Jordan | countries | level 3: less widely known |
| Lebanon | countries | level 3: less widely known |
| Algeria | countries | level 3: less widely known |
| Tunisia | countries | level 3: less widely known |
| Libya | countries | level 3: less widely known |
| Ghana | countries | level 3: less widely known |
| Tanzania | countries | level 3: less widely known |
| Uganda | countries | level 3: less widely known |
| Rwanda | countries | level 3: less widely known |
| Somalia | countries | level 3: less widely known |
| Sudan | countries | level 3: less widely known |
| Zimbabwe | countries | level 3: less widely known |
| Namibia | countries | level 3: less widely known |
| Botswana | countries | level 3: less widely known |
| Senegal | countries | level 3: less widely known |
| Cameroon | countries | level 3: less widely known |
| Venezuela | countries | level 3: less widely known |
| Bolivia | countries | level 3: less widely known |
| Ecuador | countries | level 3: less widely known |
| Uruguay | countries | level 3: less widely known |
| Paraguay | countries | level 3: less widely known |
| Haiti | countries | level 3: less widely known |
| Dominican Republic | countries | level 3: less widely known |
| Panama | countries | level 3: less widely known |
| Costa Rica | countries | level 3: less widely known |
| Guatemala | countries | level 3: less widely known |
| Honduras | countries | level 3: less widely known |
| Fiji | countries | level 3: less widely known |
| Mongolia | countries | level 3: less widely known |
| Kazakhstan | countries | level 3: less widely known |
| Hungary | countries | level 3: less widely known |
| Croatia | countries | level 3: less widely known |
| Czech Republic | countries | level 3: less widely known |
| Luxembourg | countries | level 3: less widely known |
| Monaco | countries | level 3: less widely known |
| Cambodia | countries | level 3: less widely known |
| Myanmar | countries | level 3: less widely known |
| Bhutan | countries | level 3: less widely known |

### Food (13)

| Phrase | Category | Reason |
|---|---|---|
| Pad Thai | food | level 3: regional dish |
| Falafel | food | level 3: regional dish |
| Hummus | food | level 3: regional dish |
| Shawarma | food | level 3: regional dish |
| Gyro | food | level 3: regional dish |
| Paella | food | level 3: regional dish |
| Injera | food | level 3: regional dish |
| Jollof Rice | food | level 3: regional dish |
| Biryani | food | level 3: regional dish |
| Ravioli | food | level 3: less widely known |
| Pot Pie | food | level 3: less widely known |
| Casserole | food | level 3: less widely known |
| Stew | food | not describable: too vague to tell from soup |

### Animals (5)

| Phrase | Category | Reason |
|---|---|---|
| Bison | animals | level 3: needs specific knowledge |
| Armadillo | animals | level 3: needs specific knowledge |
| Meerkat | animals | level 3: needs specific knowledge |
| Warthog | animals | level 3: needs specific knowledge |
| Toad | animals | not describable: can't be told apart from a frog |

## Added

### Movies (16)

The Princess and the Frog (2), Sleeping Beauty (2), Wreck It Ralph (2), Big Hero 6 (2), Turning Red (2), Hotel Transylvania (2), The Secret Life of Pets (2), Sonic the Hedgehog (2), The Super Mario Bros Movie (2), Angry Birds (2), Happy Feet (2), Night at the Museum (2), Charlie and the Chocolate Factory (2), The Grinch (2), Jurassic World (2), Deadpool (2)

### Songs (55)

Mary Had a Little Lamb (2), Wheels on the Bus (2), Head Shoulders Knees and Toes (2), Itsy Bitsy Spider (2), London Bridge Is Falling Down (2), Rain Rain Go Away (2), Five Little Monkeys (2), Baa Baa Black Sheep (2), Humpty Dumpty (2), Three Blind Mice (2), If You're Happy and You Know It (2), Jack and Jill (2), Five Little Ducks (2), The Alphabet Song (2), Frosty the Snowman (2), Rudolph the Red Nosed Reindeer (2), We Wish You a Merry Christmas (1), Santa Claus Is Coming to Town (2), All I Want for Christmas Is You (2), Last Christmas (2), Jingle Bell Rock (2), Deck the Halls (2), Under the Sea (2), A Whole New World (2), Do You Want to Build a Snowman (2), Somewhere Over the Rainbow (2), Watermelon Sugar (2), Dynamite (2), Butter (2), Starboy (2), Party in the USA (2), Hot N Cold (2), Chandelier (2), Flowers (2), Heat Waves (2), Hall of Fame (2), Hips Don't Lie (2), Cake by the Ocean (2), Love Me Like You Do (2), California Gurls (2), Girl on Fire (2), Grenade (2), Marry You (2), Locked Out of Heaven (2), What Does the Fox Say (2), Rain on Me (2), Ocean Eyes (2), Count on Me (2), Heart Attack (2), Drivers License (2), Sugar (2), Dance the Night (2), Cheerleader (2), Starships (2), Havana (2)

### Food (13)

Apple (1), Orange (1), Cheese (1), Bread (1), Milk (1), Salad (2), Birthday Cake (2), Fried Egg (2), Pumpkin Pie (2), Onion (2), Chocolate (1), Candy (1), Cucumber (2)

### Animals (7)

Fish (1), Chicken (1), Crab (2), Goldfish (2), Squid (2), Guinea Pig (2), Lobster (2)

## Single-emoji phrases

Outside Countries (where the flag is simply banned), every phrase that was exactly an emoji's name was replaced by a
phrase needing at least two ideas, or removed. The match is the banned-emoji rule's own (`npm run report:bans`).

The face and variant overrides (🐱 for Cat, 🐶 for Dog, 🐭 🐯 🐮 🐷 🐰 🐵 🐴 🐳, 🐞, 🐛, 🍩, 🌽) were deleted from
`ban-overrides.ts` because their phrases are gone. If you restore one of those phrases, restore its override too.

### Totals

| Category | Before | Replaced | Removed | Added | Now | Level 1 |
|---|---|---|---|---|---|---|
| Movies | 106 | 2 | 5 | 5 | 106 | 26 |
| Songs | 107 | 0 | 8 | 6 | 105 | 7 |
| Food | 105 | 52 | 9 | 10 | 106 | 19 |
| Animals | 104 | 73 | 6 | 8 | 106 | 19 |

Countries is unchanged at 57.

### Changes

| Category | Old phrase | New phrase (level) | Reason |
|---|---|---|---|
| movies | Up | *removed* | is the name of 🔼; no other title carries it |
| movies | Cars | *removed* | is the name of 🚗; the sequels only add a number |
| movies | Madagascar | Penguins of Madagascar (2) | is the name of 🇲🇬; needs a second idea |
| movies | Joker | *removed* | is the name of 🃏; no well-known longer title |
| movies | Scream | *removed* | is the name of 😱; no well-known longer title |
| movies | Alien | *removed* | is the name of 👽; the longer titles are niche |
| movies | Trolls | Trolls World Tour (2) | is the name of 🧌; needs a second idea |
| songs | Umbrella | *removed* | is the name of ☂️; a song title can't be lengthened into another well-known song |
| songs | Diamonds | *removed* | is the name of ♦️; a song title can't be lengthened into another well-known song |
| songs | Firework | *removed* | is the name of 🎆; a song title can't be lengthened into another well-known song |
| songs | Levitating | *removed* | is the name of 🕴️; a song title can't be lengthened into another well-known song |
| songs | Sunflower | *removed* | is the name of 🌻; a song title can't be lengthened into another well-known song |
| songs | Radioactive | *removed* | is the name of ☢️; a song title can't be lengthened into another well-known song |
| songs | Baby | *removed* | is the name of 👶; a song title can't be lengthened into another well-known song |
| songs | Butter | *removed* | is the name of 🧈; a song title can't be lengthened into another well-known song |
| food | Pizza | Pizza Party (1) | is the name of 🍕; needs a second idea |
| food | Sushi | Sushi Chef (2) | is the name of 🍣; needs a second idea |
| food | Hot Dog | Hot Dog Stand (1) | is the name of 🌭; needs a second idea |
| food | Ice Cream | Ice Cream Truck (1) | is the name of 🍦 🍨; needs a second idea |
| food | Pancakes | Banana Pancakes (2) | is the name of 🥞; needs a second idea |
| food | Spaghetti | Spaghetti and Meatballs (2) | is the name of 🍝; needs a second idea |
| food | Popcorn | Popcorn Machine (2) | is the name of 🍿; needs a second idea |
| food | French Fries | Cheese Fries (2) | is the name of 🍟; needs a second idea |
| food | Watermelon | Watermelon Juice (2) | is the name of 🍉; needs a second idea |
| food | Hamburger | Burger and Fries (1) | is the name of 🍔; needs a second idea |
| food | Sandwich | Peanut Butter Sandwich (2) | is the name of 🥪; needs a second idea |
| food | Donut | Donut Shop (2) | banned by override for 🍩; needs a second idea |
| food | Cupcake | Birthday Cupcake (2) | is the name of 🧁; needs a second idea |
| food | Cookie | Cookie Jar (2) | is the name of 🍪; needs a second idea |
| food | Bacon | Bacon and Eggs (2) | is the name of 🥓; needs a second idea |
| food | Coffee | Coffee Shop (1) | is the name of ☕; needs a second idea |
| food | Banana | Banana Split (2) | is the name of 🍌; needs a second idea |
| food | Strawberry | Strawberry Milkshake (2) | is the name of 🍓; needs a second idea |
| food | Pineapple | Pineapple Pizza (2) | is the name of 🍍; needs a second idea |
| food | Mango | Mango Smoothie (2) | is the name of 🥭; needs a second idea |
| food | Coconut | Coconut Water (2) | is the name of 🥥; needs a second idea |
| food | Cherry | Cherry Pie (2) | is the name of 🍒; needs a second idea |
| food | Grapes | Grape Juice (2) | is the name of 🍇; needs a second idea |
| food | Lemon | Lemon Tea (2) | is the name of 🍋; needs a second idea |
| food | Carrot | Carrot Cake (2) | is the name of 🥕; needs a second idea |
| food | Potato | Mashed Potatoes (2) | is the name of 🥔; needs a second idea |
| food | Tomato | Tomato Soup (1) | is the name of 🍅; needs a second idea |
| food | Mushroom | Mushroom Soup (2) | is the name of 🍄; needs a second idea |
| food | Apple | Caramel Apple (2) | is the name of 🍎; needs a second idea |
| food | Orange | *removed* | is the name of 🍊; Orange Juice is already listed |
| food | Cheese | Swiss Cheese (2) | is the name of 🧀; needs a second idea |
| food | Bread | Banana Bread (2) | is the name of 🍞; needs a second idea |
| food | Milk | Chocolate Milk (1) | is the name of 🥛; needs a second idea |
| food | Candy | *removed* | is the name of 🍬; Candy Cane and Cotton Candy are already listed |
| food | Taco | Fish Taco (2) | is the name of 🌮; needs a second idea |
| food | Burrito | Breakfast Burrito (2) | is the name of 🌯; needs a second idea |
| food | Ramen | Ramen Shop (2) | is the name of 🍜; needs a second idea |
| food | Dumplings | Chicken Dumplings (2) | is the name of 🥟; needs a second idea |
| food | Curry | Chicken Curry (2) | is the name of 🍛; needs a second idea |
| food | Croissant | Chocolate Croissant (2) | is the name of 🥐; needs a second idea |
| food | Pretzel | *removed* | is the name of 🥨; no good compound |
| food | Bagel | Bagel and Cream Cheese (2) | is the name of 🥯; needs a second idea |
| food | Waffles | Chicken and Waffles (2) | is the name of 🧇; needs a second idea |
| food | Lobster | Lobster Dinner (2) | is the name of 🦞; needs a second idea |
| food | Shrimp | Shrimp Cocktail (2) | is the name of 🦐; needs a second idea |
| food | Crab | Crab Cakes (2) | is the name of 🦀; needs a second idea |
| food | Oyster | *removed* | is the name of 🦪; no good compound |
| food | Lollipop | *removed* | is the name of 🍭; no good compound |
| food | Bubble Tea | Bubble Tea Shop (2) | is the name of 🧋; needs a second idea |
| food | Blueberry | Blueberry Muffin (2) | is the name of 🫐; needs a second idea |
| food | Avocado | Avocado Toast (2) | is the name of 🥑; needs a second idea |
| food | Peach | Peach Iced Tea (2) | is the name of 🍑; needs a second idea |
| food | Pear | *removed* | is the name of 🍐; no good compound |
| food | Kiwi | *removed* | is the name of 🥝; no good compound |
| food | Broccoli | *removed* | is the name of 🥦; no good compound |
| food | Corn on the Cob | Corn Dog (2) | banned by override for 🌽; needs a second idea |
| food | Salad | Fruit Salad (1) | is the name of 🥗; needs a second idea |
| food | Birthday Cake | Wedding Cake (1) | is the name of 🎂; needs a second idea |
| food | Fried Egg | Egg Sandwich (2) | is the name of 🍳; needs a second idea |
| food | Onion | Onion Rings (2) | is the name of 🧅; needs a second idea |
| food | Cucumber | *removed* | is the name of 🥒; no good compound |
| animals | Elephant | Elephant Trunk (1) | is the name of 🐘; needs a second idea |
| animals | Penguin | Penguin on Ice (1) | is the name of 🐧; needs a second idea |
| animals | Giraffe | Baby Giraffe (1) | is the name of 🦒; needs a second idea |
| animals | Octopus | Octopus Ink (2) | is the name of 🐙; needs a second idea |
| animals | Kangaroo | Kangaroo Pouch (2) | is the name of 🦘; needs a second idea |
| animals | Dolphin | Dolphin Show (2) | is the name of 🐬; needs a second idea |
| animals | Butterfly | Butterfly Net (2) | is the name of 🦋; needs a second idea |
| animals | Crocodile | Crocodile Tears (2) | is the name of 🐊; needs a second idea |
| animals | Panda | Panda and Bamboo (2) | is the name of 🐼; needs a second idea |
| animals | Lion | Lion Cub (1) | is the name of 🦁; needs a second idea |
| animals | Tiger | Tiger Stripes (1) | is the name of 🐅 🐯; needs a second idea |
| animals | Wolf | Wolf Pack (2) | is the name of 🐺; needs a second idea |
| animals | Fox | Arctic Fox (2) | is the name of 🦊; needs a second idea |
| animals | Bear | Bear Hug (2) | is the name of 🐻; needs a second idea |
| animals | Polar Bear | Polar Bear Cub (2) | is the name of 🐻‍❄️; needs a second idea |
| animals | Koala | Koala in a Tree (2) | is the name of 🐨; needs a second idea |
| animals | Monkey | Monkey and Banana (1) | is the name of 🐒 🐵; needs a second idea |
| animals | Gorilla | Angry Gorilla (2) | is the name of 🦍; needs a second idea |
| animals | Zebra | Zebra Stripes (1) | is the name of 🦓; needs a second idea |
| animals | Horse | Cowboy and Horse (1) | is the name of 🐎 🐴; needs a second idea |
| animals | Donkey | Donkey Ride (2) | is the name of 🫏; needs a second idea |
| animals | Camel | Camel in the Desert (1) | is the name of 🐪 🐫; needs a second idea |
| animals | Rabbit | Rabbit and Carrot (1) | is the name of 🐇 🐰; needs a second idea |
| animals | Mouse | Mouse and Cheese (1) | is the name of 🐁 🐭; needs a second idea |
| animals | Rat | *removed* | is the name of 🐀; no good compound |
| animals | Whale | Whale Watching (2) | is the name of 🐋 🐳; needs a second idea |
| animals | Shark | Shark Attack (1) | is the name of 🦈; needs a second idea |
| animals | Turtle | Sea Turtle (1) | is the name of 🐢; needs a second idea |
| animals | Frog | Frog Prince (2) | is the name of 🐸; needs a second idea |
| animals | Snake | Snake Charmer (2) | is the name of 🐍; needs a second idea |
| animals | Eagle | Bald Eagle (2) | is the name of 🦅; needs a second idea |
| animals | Owl | Night Owl (2) | is the name of 🦉; needs a second idea |
| animals | Parrot | Pirate Parrot (2) | is the name of 🦜; needs a second idea |
| animals | Duck | Rubber Duck (2) | is the name of 🦆; needs a second idea |
| animals | Rooster | Rooster at Sunrise (2) | is the name of 🐓; needs a second idea |
| animals | Bat | Vampire Bat (2) | is the name of 🦇; needs a second idea |
| animals | Bee | Bee Sting (1) | is the name of 🐝; needs a second idea |
| animals | Ant | Ant Hill (2) | is the name of 🐜; needs a second idea |
| animals | Spider | Spider Bite (2) | is the name of 🕷️; needs a second idea |
| animals | Snail | Snail Shell (2) | is the name of 🐌; needs a second idea |
| animals | Cow | Dairy Cow (2) | is the name of 🐄 🐮; needs a second idea |
| animals | Pig | Pig in Mud (2) | is the name of 🐖 🐷; needs a second idea |
| animals | Sheep | Black Sheep (2) | is the name of 🐑; needs a second idea |
| animals | Goat | Mountain Goat (2) | is the name of 🐐; needs a second idea |
| animals | Dog | Dog and Bone (1) | is the name of 🐕 🐶; needs a second idea |
| animals | Cat | Cat Nap (2) | is the name of 🐈 🐱; needs a second idea |
| animals | Fish | Flying Fish (2) | is the name of 🐟; needs a second idea |
| animals | Chicken | Chicken and Egg (1) | is the name of 🐔; needs a second idea |
| animals | Flamingo | Flamingo on One Leg (2) | is the name of 🦩; needs a second idea |
| animals | Hedgehog | Baby Hedgehog (2) | is the name of 🦔; needs a second idea |
| animals | Leopard | Snow Leopard (2) | is the name of 🐆; needs a second idea |
| animals | Sloth | Sleepy Sloth (2) | is the name of 🦥; needs a second idea |
| animals | Orangutan | *removed* | is the name of 🦧; no good compound |
| animals | Llama | *removed* | is the name of 🦙; no good compound |
| animals | Rhinoceros | Rhino Horn (2) | is the name of 🦏; needs a second idea |
| animals | Hippopotamus | Baby Hippo (2) | is the name of 🦛; needs a second idea |
| animals | Moose | Moose Antlers (2) | is the name of 🫎; needs a second idea |
| animals | Deer | Deer in Headlights (2) | is the name of 🦌; needs a second idea |
| animals | Chipmunk | *removed* | is the name of 🐿️; no good compound |
| animals | Hamster | Hamster Wheel (2) | is the name of 🐹; needs a second idea |
| animals | Beaver | Beaver Dam (2) | is the name of 🦫; needs a second idea |
| animals | Otter | Sea Otter (2) | is the name of 🦦; needs a second idea |
| animals | Seal | Circus Seal (2) | is the name of 🦭; needs a second idea |
| animals | Jellyfish | Jellyfish Sting (2) | is the name of 🪼; needs a second idea |
| animals | Lizard | *removed* | is the name of 🦎; no good compound |
| animals | Peacock | Peacock Feathers (2) | is the name of 🦚; needs a second idea |
| animals | Swan | Swan Lake (2) | is the name of 🦢; needs a second idea |
| animals | Goose | Golden Goose (2) | is the name of 🪿; needs a second idea |
| animals | Turkey | Thanksgiving Turkey (2) | is the name of 🦃 🇹🇷; needs a second idea |
| animals | Scorpion | Scorpion Tail (2) | is the name of 🦂; needs a second idea |
| animals | Ladybug | *removed* | banned by override for 🐞; no good compound |
| animals | Caterpillar | Hungry Caterpillar (2) | banned by override for 🐛; needs a second idea |
| animals | Mosquito | Mosquito Bite (1) | is the name of 🦟; needs a second idea |
| animals | Worm | Worm in an Apple (2) | is the name of 🪱; needs a second idea |
| animals | Skunk | Skunk Smell (2) | is the name of 🦨; needs a second idea |
| animals | Raccoon | Raccoon in the Trash (2) | is the name of 🦝; needs a second idea |
| animals | Crab | Hermit Crab (2) | is the name of 🦀; needs a second idea |
| animals | Squid | Giant Squid (2) | is the name of 🦑; needs a second idea |
| animals | Lobster | Lobster Claw (2) | is the name of 🦞; needs a second idea |

### New phrases added to keep the numbers up

**Movies:** The Polar Express (2), The Boss Baby (2), Puss in Boots (2), The Lego Movie (2), Cloudy with a Chance of Meatballs (2)

**Songs:** Circle of Life (2), Colors of the Wind (2), The Lazy Song (2), We Don't Talk About Bruno (2), When You Wish Upon a Star (2), Party Rock Anthem (2)

**Food:** Chicken Soup (1), Chocolate Chip Cookie (2), Strawberry Shortcake (2), Apple Juice (1), Chicken Nuggets (2), Chocolate Ice Cream (1), Fruit Smoothie (2), Chicken Sandwich (2), Cheese and Crackers (2), Breakfast in Bed (2)

**Animals:** Killer Whale (2), Police Dog (1), Flying Squirrel (2), Fire Ant (2), Electric Eel (2), Guard Dog (2), King Cobra (2), Tree Frog (2)
