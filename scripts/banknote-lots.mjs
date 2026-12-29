import { readFile } from "node:fs/promises";
import { stdin } from "node:process";
import { text } from "node:stream/consumers";
import { pathToFileURL } from "node:url";
import { rankLots } from "../ledger/lot-comparison.mjs";
export { rankLots };

const publicURL = "https://rune-markar.github.io/folio-7c4e19a2/data/collection.json";

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const response = await fetch(publicURL, { signal: AbortSignal.timeout(20000), cache: "no-store" });
  if (!response.ok) throw new Error("公開台帳の取得失敗 " + response.status);
  const collection = await response.json();
  const input = process.argv[2] ? await readFile(process.argv[2], "utf8") : await text(stdin);
  console.log(JSON.stringify(rankLots(collection, JSON.parse(input)), null, 2));
}
