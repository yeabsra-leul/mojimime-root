# English phrase audit

Levels: **1** = almost anyone in the world knows it, **2** = well known, most teenagers know it, **3** = niche,
regional or needs specific knowledge. **Describable** = it can be hinted with emojis.

Level 3 and non-describable phrases were removed. Everything left in `server/src/phrases/en.ts` is describable and
is listed there as level 1 (first list in each category) or level 2 (second list).

These are one reviewer's judgements, not usage data. The server's `pick` log lines show what players actually choose.

**Restoring a phrase:** add it to the level 1 or 2 list in `en.ts` and delete its row here.
`Czech Republic` and `Myanmar` also had banned-emoji overrides (🇨🇿 and 🇲🇲) in `server/src/ban-overrides.ts`; put
those back too.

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
