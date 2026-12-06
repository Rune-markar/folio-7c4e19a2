// Rebuild public-only catalogue changes from committed snapshots, in publication order.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../",import.meta.url));
const git = (...args) => execFileSync("git",args,{cwd:root,encoding:"utf8",maxBuffer:16*1024*1024});
const releases = git("log","--first-parent","--reverse","--format=%H %as","--","data/collection.json","data/museum.json","media").trim().split("\n");
const revisions = {};
let previous = new Map();
let previousFacts = new Map();
function museumFactsAt(sha) {
  if (!git("ls-tree","--name-only",sha,"data/museum.json").trim()) return new Map();
  const museum = JSON.parse(git("show",sha+":data/museum.json"));
  const result = new Map();
  function field(id, label, value) {
    if (!value) return;
    if (!result.has(id)) result.set(id,new Map());
    result.get(id).set(label,value);
  }
  for (const note of museum.datedNotes || []) field(note.noteId,"典拠付き発行開始",note.issueDate || note.issueYear);
  for (const [id,tech] of Object.entries(museum.techniques || {})) {
    if (tech.widthMm && tech.heightMm) field(id,"券面寸法",tech.widthMm + " × " + tech.heightMm + " mm");
    field(id,"印刷方式",tech.printing);
  }
  for (const entry of [...Object.values(museum.people || {}), ...Object.values(museum.places || {})]) {
    for (const id of entry.noteIds) field(id,"事典「" + entry.name + "」","関連記事");
  }
  return result;
}
for (const [index, release] of releases.entries()) {
  const [sha,date] = release.split(" ");
  const data = JSON.parse(git("show",sha+":data/collection.json"));
  const changed = new Set(git("diff-tree","--root","--first-parent","-m","--no-commit-id","--name-only","-r",sha,"--","media").trim().split("\n"));
  const facts = museumFactsAt(sha);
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
    const oldFacts = previousFacts.get(item.id) || new Map();
    const newFacts = facts.get(item.id) || new Map();
    for (const label of new Set([...oldFacts.keys(), ...newFacts.keys()])) {
      const before = oldFacts.get(label), after = newFacts.get(label);
      if (before === after) continue;
      if (!after) details.push(label + "の掲載を終了");
      else if (!before) details.push(label + "を掲載（" + after + "）");
      else details.push(label + "を「" + before + "」から「" + after + "」へ訂正");
    }
    if (details.length) (revisions[item.id] ||= []).unshift({date, text:details.join("。"),commit:sha});
  }
  previousFacts = facts;
  previous = new Map(data.items.map(item=>[item.id,item]));
}
writeFileSync(new URL("../data/revisions.json",import.meta.url),JSON.stringify(revisions,null,2)+"\n");
