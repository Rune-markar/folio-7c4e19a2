// Rebuild public-only catalogue changes from committed snapshots, in publication order.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../",import.meta.url));
const git = (...args) => execFileSync("git",args,{cwd:root,encoding:"utf8",maxBuffer:16*1024*1024});
const releases = git("log","--first-parent","--reverse","--format=%H %as","--","data/collection.json","media").trim().split("\n");
const revisions = {};
let previous = new Map();
for (const [index, release] of releases.entries()) {
  const [sha,date] = release.split(" ");
  const data = JSON.parse(git("show",sha+":data/collection.json"));
  const changed = new Set(git("diff-tree","--root","--first-parent","-m","--no-commit-id","--name-only","-r",sha,"--","media").trim().split("\n"));
  for (const item of data.items) {
    const old = previous.get(item.id);
    const details = [];
    if (!old) details.push(index ? "公開台帳に登録" : "最初の公開台帳に掲載");
    else {
      for (const [key,label] of [["title","資料名"],["year","年銘・年代"],["country","発行国・体制"],["denomination","額面"],["currency","通貨"]]) {
        if ((old[key] || "") !== (item[key] || "")) details.push(`${label}を「${old[key] || "未記録"}」から「${item[key] || "未記録"}」へ訂正`);
      }
      for (const [side,label] of [["front","表面"],["back","裏面"]]) {
        const before = old.images?.[side], after = item.images?.[side];
        if (before !== after || (after && changed.has(after))) details.push(label + (after ? (before ? "画像を差し替え" : "画像を追加") : "画像を取り下げ"));
      }
      if (old.story !== item.story || old.motifs !== item.motifs) details.push("券面の解説を更新");
    }
    if (details.length) (revisions[item.id] ||= []).unshift({date, text:details.join("。"),commit:sha});
  }
  previous = new Map(data.items.map(item=>[item.id,item]));
}
writeFileSync(new URL("../data/revisions.json",import.meta.url),JSON.stringify(revisions,null,2)+"\n");
