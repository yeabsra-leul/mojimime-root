import { sameAnswer } from "./match";
const cases: [string, string, boolean][] = [
  ["the lion king", "The Lion King", true], ["lion king", "The Lion King", true], ["The Lion King", "Lion King", true],
  ["  LION   KING  ", "The Lion King", true], ["lion-king!", "The Lion King", true], ["a lion king", "The Lion King", true],
  ["spiderman", "Spider-Man", true], ["spider man", "Spider-Man", true], ["wall e", "WALL-E", true], ["et", "E.T.", true],
  ["Cafe", "Café", true], ["CAFÉ", "Cafe", true], ["mac and cheese", "Macaroni and Cheese", false],
  ["tom & jerry", "Tom and Jerry", true], ["Beauty & the Beast", "Beauty and the Beast", true],
  ["king", "The Lion King", false], ["lion", "The Lion King", false], ["the", "The Lion King", false],
  ["lionking2", "The Lion King", false], ["Anti Hero", "Anti-Hero", true], ["it", "It", true], ["the it", "It", true],
  ["Japan", "Japan", true], ["japon", "Japan", false], ["united states", "United States", true],
  ["an elephant", "Elephant", true], ["elephants", "Elephant", false],
  ["Ｐｉｚｚａ", "Pizza", true], ["tiger \u2764\uFE0F", "Tiger", true], ["PÉRU", "Peru", true],
];
let bad = 0;
for (const [g, p, want] of cases) { const got = sameAnswer(g, p); if (got !== want) { bad++; console.log("FAIL", JSON.stringify(g), "vs", p, "->", got, "want", want); } }
console.log(bad ? `${bad} failed` : `all ${cases.length} match cases pass`);
process.exit(bad ? 1 : 0);
