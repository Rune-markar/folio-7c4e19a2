import { japanBanknotes } from "./japan-banknotes.mjs";
import { japanCollectionThemes } from "./japan-collection-themes.mjs";
import { featuredJapanThemes, overseasThemes, recommendTheme, summarizeCatalogue, themeCategories } from "./collection-achievements.mjs";

const source = "https://www.imes.boj.or.jp/cm/history/haifu/mod/meijiiko_shihei.pdf";
const japanIssueIds = new Set(japanBanknotes.map(({ id }) => id));
// Exact identifying titles used by the existing archive and the reference catalogue.
const titleAliases = {
  "i-5-sen": ["5銭券（楠木正成像）"],
  "i-10-sen": ["10銭券（八紘一宇塔）"],
  "f-10000": ["F一万円券", "F一万円券（渋沢栄一）", "F号一万円券"],
  "f-5000": ["F五千円券", "F五千円券（津田梅子）", "F号五千円券"],
  "f-1000": ["F千円券", "F千円券（北里柴三郎）", "F号千円券"]
};

const titleKey = (title) => String(title || "").normalize("NFKC").replace(/\s+/gu, "").toUpperCase();
const issuesByTitle = new Map(japanBanknotes.flatMap((issue) => [issue.title, ...(titleAliases[issue.id] || [])]
  .map((title) => [titleKey(title), issue])));

function isJapaneseBanknote(item) {
  return item.type === "banknote" && ["日本", "大日本帝国"].includes(String(item.country || "").trim());
}

function matchIssue(item) {
  if (!isJapaneseBanknote(item)) return "";
  if (japanIssueIds.has(item.japanIssueId)) return item.japanIssueId;
  if (item.japanIssueId) return "";
  const title = titleKey(item.title);
  const issue = issuesByTitle.get(title) || issuesByTitle.get(title.replace(/\([^()]+\)$/, ""));
  const issueYear = String(item.year || "").normalize("NFKC").trim().match(/^(\d{4})(?:$|[-/.年])/);
  return issue && Number(issueYear?.[1]) === issue.year ? issue.id : "";
}

function representatives(theme, saved) {
  const preferred = new Map((saved?.noteIds || []).map((id, index) => [id, index]));
  const priority = ({ id }) => preferred.get(id) ?? preferred.size;
  return theme.issues
    .map(({ ownedItems }) => ownedItems.find(item => preferred.has(item.id)) ?? ownedItems[0])
    .filter(Boolean)
    .sort((left, right) => priority(left) - priority(right))
    .slice(0, theme.total)
    .map(({ id }) => id);
}

export function summarizeThemes(database) {
  const holdings = new Map();
  const unlinked = [];
  // Use a consistent order when choosing representatives from the same holdings.
  const owned = database.items.filter(item => item.type === "banknote" &&
    Number(item.collectionQty || 0) + Number(item.duplicateQty || 0) > 0)
    .sort((left, right) => left.id.localeCompare(right.id, "en"));
  for (const item of owned) {
    const issueId = matchIssue(item);
    if (issueId) {
      const items = holdings.get(issueId) || [];
      items.push({ id: item.id, title: item.title });
      holdings.set(issueId, items);
    } else if (isJapaneseBanknote(item) && item.japanIssueId !== "out-of-catalog") {
      unlinked.push({ id: item.id, title: item.title });
    }
  }

  const themes = [...featuredJapanThemes.map(theme => summarizeCatalogue(theme, holdings)), ...overseasThemes(owned)];
  const recommendedThemeId = recommendTheme(themes);
  const saved = new Map((database.achievementExhibits || []).map(exhibit => [exhibit.id, exhibit]));
  const activeIds = new Set(themes.map(theme => theme.id));
  const legacy = japanCollectionThemes.filter(({ id }) => saved.has(id) && !activeIds.has(id))
    .map(theme => summarizeCatalogue(theme, holdings));
  if (saved.has("de-euro-example")) {
    const euroItems = owned.filter(item => item.referenceId === "euro-first-five");
    legacy.push(summarizeCatalogue({
      id: "de-euro-example", title: "ユーロ現金導入の代表資料",
      scope: "2002年の第1シリーズ5ユーロ券。", issues: [{ id: "euro-first-five" }]
    }, new Map([["euro-first-five", euroItems]])));
  }
  const exhibits = [...themes, ...legacy].filter(theme => theme.status === "complete").map(theme => ({
    id: theme.id, title: theme.title, description: theme.scope, noteIds: representatives(theme, saved.get(theme.id))
  }));
  return { themes, exhibits, themeCategories, recommendedThemeId, unlinked, source };
}
