const emptyCollectionFilters = () => ({ macroRegion: "", region: "", country: "", currency: "", period: "", stateStatus: "", type: "" });

const appState = {
  database: null,
  achievementExhibits: null,
  view: "dashboard",
  layout: "cards",
  search: "",
  limit: pageSize,
  sort: "",
  atlasEra: "2018",
  atlasRegion: "",
  atlasCountry: "",
  atlasCurrency: "",
  collectionAtlasEntry: null,
  lineageOrigin: null,
  filters: emptyCollectionFilters()
};

const mobileAtlasLayout = window.matchMedia("(max-width: 680px), (pointer: coarse) and (max-width: 1000px) and (max-height: 500px)");
const atlasParamKeys = ["era", "region", "country", "currency"];
const atlasStateStorageKey = "world-banknote-atlas-selection-v1";
let atlasResizeTimer = 0;
const macroRegionOrder = ["アジア", "ヨーロッパ", "北アメリカ", "南アメリカ", "ロシア", "アフリカ", "オセアニア", "その他"];
const macroRegionByRegion = new Map([
  ["東アジア", "アジア"], ["東南アジア", "アジア"], ["中央アジア", "アジア"], ["中東アジア", "アジア"],
  ["北ヨーロッパ", "ヨーロッパ"], ["西ヨーロッパ", "ヨーロッパ"], ["中央ヨーロッパ", "ヨーロッパ"], ["東ヨーロッパ", "ヨーロッパ"], ["イベリア半島", "ヨーロッパ"], ["バルカン半島", "ヨーロッパ"],
  ["北アメリカ", "北アメリカ"], ["中央アメリカ", "北アメリカ"], ["南アメリカ", "南アメリカ"],
  ["ロシア構成国", "ロシア"], ["アフリカ", "アフリカ"], ["オセアニア", "オセアニア"]
]);

function macroRegionForItem(item) {
  return macroRegionByRegion.get(item?.region) || "その他";
}


const viewMeta = {
  dashboard: ["HISTORICAL ATLAS", "紙幣の歴史地図"],
  history: ["STATE & CURRENCY HISTORY", "国家史と通貨史"],
  collection: ["CATALOGUE", "収蔵資料"],
  exhibits: ["EXHIBITIONS", "展示室"],
  directory: ["ENCYCLOPEDIA", "紙幣事典"],
  compare: ["COMPARE", "紙幣の比較鑑賞"],
  catalogue: ["CATALOGUE", "収蔵品図録"],
};

const palette = ["#d9c798", "#b9c7b1", "#d6aaa2", "#bfc4cf", "#ccb88f", "#a9c3bd", "#d3bdca"];
const imageRightsReviewIds = new Set([
  "ar-10-1992", "cl-1000-1994",
  "de-1-1940", "at-50-1986",
  "hu-10000b-1946", "sheet-dk-10-1936",
  "hk-5-1975", "kp-50-2018-commemorative",
  "kp-5000-2017-kim-jong-suk", "kp-5000-2019-china-relations"
]);
const historicalAtlas = [
  { era: "2018", label: "2018–2021", period: "ボリバル・ソベラノ", mapYear: 2018, featureNames: ["Venezuela"], country: "ベネズエラ", officialName: "ベネズエラ・ボリバル共和国", currency: "ボリバル・ソベラノ（2018年8月導入）", currencyFamily: "venezuela", currencyKey: "venezuela-sovereign-bolivar", currencyOrder: 2, flag: "/flags/venezuela-2006.svg", flagAlt: "2006年以降のベネズエラ国旗", flagPeriod: "2006–現在", short: "ベネズエラ", detail: "通貨改革が行われ、ボリバル・ソベラノが登場した時代。" },
  { era: "2014", label: "2008–2018", period: "ボリバル・フエルテ", mapYear: 2018, mapLegend: "2018年境界資料（収蔵紙幣は2014–2018年）", featureNames: ["Venezuela"], country: "ベネズエラ", officialName: "ベネズエラ・ボリバル共和国", currency: "ボリバル・フエルテ（旧ボリバル）", currencyFamily: "venezuela", currencyKey: "venezuela-strong-bolivar", currencyOrder: 1, flag: "/flags/venezuela-2006.svg", flagAlt: "2006年以降のベネズエラ国旗", flagPeriod: "2006–現在", short: "ベネズエラ", detail: "2008年のデノミネーションで導入され、2018年のボリバル・ソベラノへの切替えまで使われた通貨期。" },
  { era: "1994", label: "1994", period: "南米の安定化", mapYear: 1994, featureNames: ["Chile"], country: "チリ", officialName: "チリ共和国", currency: "チリ・ペソ", flag: "/flags/chile.svg", flagAlt: "1994年当時のチリ国旗", flagPeriod: "1817–現在", short: "チリ", detail: "民主化後のチリで、ペソが日常の取引を支えていた時代。" },
  { era: "1993", label: "1992–2003", period: "連邦共和国ディナール", mapYear: 1993, featureNames: ["Yugoslavia"], country: "ユーゴスラビア連邦共和国", currency: "ユーゴスラビア・ディナール", currencyFamily: "yugoslavia", currencyKey: "yugoslavia-federal-dinar", currencyOrder: 2, regimeLabel: "ユーゴスラビア連邦共和国", flag: "/flags/yugoslavia-1992.svg", flagAlt: "1992年から2003年のユーゴスラビア連邦共和国旗", flagPeriod: "1992–2003", short: "ユーゴスラビア", detail: "社会主義連邦の解体後、セルビアとモンテネグロで構成された連邦共和国のディナール。国家再編と急激なインフレーションが紙幣に刻まれた時代。" },
  { era: "1987", label: "1987", period: "インティ時代", mapYear: 1987, featureNames: ["Peru"], country: "ペルー", officialName: "ペルー共和国", currency: "ペルー・インティ", flag: "/flags/peru.svg", flagAlt: "1987年当時のペルー国旗", flagPeriod: "1950–現在", short: "ペルー", detail: "インフレーションが進行するなか、インティ紙幣が流通していた時代。" },
  { era: "1989", label: "1989–1990", period: "クルザード・ノヴォ", mapYear: 1993, mapLegend: "1993年境界資料（収蔵紙幣は1989年）", featureNames: ["Brazil"], country: "ブラジル", officialName: "ブラジル連邦共和国", currency: "クルザード・ノヴォ", currencyFamily: "brazil", currencyKey: "brazil-new-cruzado", currencyOrder: 4, flag: "/flags/brazil-1968.svg", flagAlt: "1968年から1992年の23星ブラジル国旗", flagPeriod: "1968–1992", short: "ブラジル", detail: "高インフレーション下の1989年に導入され、1990年のクルゼイロ復活まで使われた短命な通貨期。" },
  { era: "1986", label: "1925–1938・1945–1998", period: "オーストリア・シリング", mapYear: 1986, featureNames: ["Austria"], country: "オーストリア共和国", currency: "オーストリア・シリング", currencyFamily: "austria", currencyKey: "austria-schilling", currencyOrder: 3, flag: "/flags/austria.svg", flagAlt: "オーストリア共和国国旗", flagPeriod: "1945–現在", short: "オーストリア", detail: "シリングが流通していた、欧州統合前のオーストリア。" },
  { era: "1986", label: "1986", period: "冷戦後期", mapYear: 1986, featureNames: ["Finland"], country: "フィンランド共和国", currency: "フィンランド・マルッカ", flag: "/flags/finland.svg", flagAlt: "フィンランド国旗", flagPeriod: "1918–現在", short: "フィンランド", detail: "マルッカ紙幣が北欧の日常を支えていた時代。" },
  { era: "1974", label: "1970–1986", period: "第2クルゼイロ", mapYear: 1985, mapLegend: "1985年境界資料（収蔵紙幣は1974年）", featureNames: ["Brazil"], country: "ブラジル", officialName: "ブラジル連邦共和国", currency: "クルゼイロ（1970–1986）", currencyFamily: "brazil", currencyKey: "brazil-cruzeiro-1970", currencyOrder: 3, flag: "/flags/brazil-1968.svg", flagAlt: "1968年から1992年の23星ブラジル国旗", flagPeriod: "1968–1992", short: "ブラジル", detail: "クルゼイロ・ノヴォから名称を戻したクルゼイロが、1986年のクルザード導入まで流通した時代。" },
  { era: "1970", label: "1970–1983", period: "ペソ・レイ", mapYear: 1985, mapLegend: "1985年境界資料（収蔵紙幣は1970年代）", featureNames: ["Argentina"], country: "アルゼンチン", officialName: "アルゼンチン共和国", currency: "ペソ・レイ18.188（Peso ley 18.188）", currencyFamily: "argentina", currencyKey: "argentina-peso-ley", currencyOrder: 1, regimeLabel: "アルゼンチン共和国", flag: "/flags/argentina.svg", flagAlt: "1970年代当時のアルゼンチン国旗", flagPeriod: "1944–現在", short: "アルゼンチン", detail: "1970年に旧ペソから切り替えられ、1983年まで流通したペソ・レイ18.188の時代。" },
  { era: "1983", label: "1983–1985", period: "ペソ・アルヘンティーノ", mapYear: 1983, featureNames: ["Argentina"], country: "アルゼンチン", officialName: "アルゼンチン共和国", currency: "ペソ・アルヘンティーノ（Peso argentino）", currencyFamily: "argentina", currencyKey: "argentina-peso-argentino", currencyOrder: 2, regimeLabel: "アルゼンチン共和国", flag: "/flags/argentina.svg", flagAlt: "1983年当時のアルゼンチン国旗", flagPeriod: "1944–現在", short: "アルゼンチン", detail: "1983年にペソ・レイから切り替えられ、1985年のアウストラル導入まで使われた通貨期。" },
  { era: "1985", label: "1985–1991", period: "アウストラル", eraPeriod: "通貨改革", mapYear: 1985, featureNames: ["Argentina"], country: "アルゼンチン", officialName: "アルゼンチン共和国", currency: "アウストラル（Austral）", currencyFamily: "argentina", currencyKey: "argentina-austral", currencyOrder: 3, regimeLabel: "アルゼンチン共和国", flag: "/flags/argentina.svg", flagAlt: "1985年当時のアルゼンチン国旗", flagPeriod: "1944–現在", short: "アルゼンチン", detail: "慢性的なインフレーションへの対策として、1985年にアウストラルが導入された時代。" },
  { era: "1992", label: "1992–2001", period: "兌換ペソ", mapYear: 1993, mapLegend: "1993年境界資料（1992年発行紙幣）", featureNames: ["Argentina"], country: "アルゼンチン", officialName: "アルゼンチン共和国", currency: "兌換ペソ（Peso convertible）", currencyFamily: "argentina", currencyKey: "argentina-convertible-peso", currencyOrder: 4, regimeLabel: "アルゼンチン共和国", flag: "/flags/argentina.svg", flagAlt: "1992年当時のアルゼンチン国旗", flagPeriod: "1944–現在", short: "アルゼンチン", detail: "1992年に導入され、米ドルとの固定相場を制度の柱とした兌換ペソの時代。" },
  { era: "1964", label: "1942–1967", period: "第1クルゼイロ", mapYear: 1965, mapLegend: "1965年境界資料（収蔵紙幣は1964年）", featureNames: ["Brazil"], country: "ブラジル", officialName: "ブラジル合衆国", currency: "クルゼイロ（1942–1967）", currencyFamily: "brazil", currencyKey: "brazil-cruzeiro-1942", currencyOrder: 2, flag: "/flags/brazil-1960.svg", flagAlt: "1960年から1968年の22星ブラジル国旗", flagPeriod: "1960–1968", short: "ブラジル", detail: "ミルレイスに代わって導入された最初のクルゼイロが流通した時代。" },
  { era: "1983", label: "1983–1989", period: "第7次発行グループ", mapYear: 1983, featureNames: ["Turkey (Ottoman Empire)"], country: "トルコ共和国", currency: "トルコ・リラ（E7）", currencyFamily: "turkey", currencyKey: "turkey-e7-lira", currencyOrder: 2, flag: "/flags/turkey.svg", flagAlt: "1983年当時のトルコ国旗", flagPeriod: "1936–現在", short: "トルコ", detail: "高インフレへ向かう時期に第7次発行グループのリラ紙幣が流通した時代。" },
  { era: "1974", label: "1971–1984", period: "第6次発行グループ500リラ", mapYear: 1966, mapLegend: "1966年境界資料（収蔵紙幣は1971–1974年発行）", featureNames: ["Turkey (Ottoman Empire)"], country: "トルコ共和国", currency: "トルコ・リラ（E6）", currencyFamily: "turkey", currencyKey: "turkey-e6-lira", currencyOrder: 1, flag: "/flags/turkey.svg", flagAlt: "1971–1974年当時のトルコ国旗", flagPeriod: "1936–現在", short: "トルコ", detail: "アタテュルクとイスタンブール大学正門を描く第6次発行グループ500リラ券の時代。" },
  { era: "1966", label: "1966", period: "フラン／新フラン", mapYear: 1966, featureNames: ["France"], country: "フランス共和国", officialName: "フランス共和国（第五共和政）", nativeName: "République française", currency: "フランス・フラン（収蔵資料に新フラン表記を含む）", pickerCurrency: "フラン／新フラン", currencyFamily: "france", currencyKey: "france-franc-1966", currencyOrder: 4, regimeLabel: "第五共和政", flag: "/flags/france-1946.svg", flagAlt: "1966年当時のフランス国旗", flagPeriod: "1794–現在", short: "フランス", detail: "1958年憲法による第五共和政下で通貨制度の安定が進み、旧額面との区別から「新フラン」の呼称もなお見られた時代。" },
  { era: "1965", label: "1965", period: "新フラン", mapYear: 1965, featureNames: ["France"], country: "フランス共和国", officialName: "フランス共和国（第五共和政）", nativeName: "République française", currency: "新フラン", currencyFamily: "france", currencyKey: "france-new-franc-1965", currencyOrder: 3, regimeLabel: "第五共和政", flag: "/flags/france-1946.svg", flagAlt: "1965年当時のフランス国旗", flagPeriod: "1794–現在", short: "フランス", detail: "1958年憲法による第五共和政下、1960年の通貨改革で100旧フランを1新フランとした後の通貨。" },
  { era: "1947", label: "1947", period: "戦後のザール", mapYear: 1947, mapLegend: "1947年境界資料・ザール位置資料", featureNames: ["Saar Protectorate"], country: "ザール保護領", currency: "ザールマルク", flag: "/flags/saar-1947.svg", flagAlt: "1947年から1956年のザール保護領旗", flagPeriod: "1947–1956", short: "ザール", detail: "フランス管理下でドイツ通貨圏から切り離され、1947年6月に短命なザールマルクが導入された過渡期。位置表示には現在のザールラント境界を参照しています。" },
  { era: "1946", label: "1946", period: "戦後復興", mapYear: 1946, featureNames: ["Hungary"], country: "ハンガリー", currencyKey: "hungary-1946", officialName: "ハンガリー共和国", currency: "ペンゲー → フォリント（1946年8月1日）", flag: "/flags/hungary-1946.svg", flagAlt: "1946年から1949年のハンガリー共和国旗", flagPeriod: "1946–1949", short: "ハンガリー", detail: "史上屈指のハイパーインフレーションを経て、フォリントへ転換した年。" },
  { era: "1946", label: "1946", period: "戦後フラン", mapYear: 1946, featureNames: ["France"], country: "フランス共和国", officialName: "フランス共和国（臨時政府 → 第四共和政）", nativeName: "République française", currency: "フランス・フラン", currencyFamily: "france", currencyKey: "france-franc-1946", currencyOrder: 2, regimeLabel: "臨時政府 → 第四共和政", flag: "/flags/france-1946.svg", flagAlt: "1946年当時のフランス国旗", flagPeriod: "1946年仕様", short: "フランス", detail: "1946年はフランス共和国臨時政府から、10月27日の憲法施行による第四共和政へ移行した年。復興期の社会をフラン紙幣が支えました。" },
  { era: "1943", label: "1943", period: "占領期フラン", mapYear: 1943, mapOverline: "1943 · OCCUPIED FRANCE", mapLegend: "1943年7月1日・フランス外郭（支配域ではありません）", mapBoundaryLabel: "フランス本土の外郭", mapControl: "全土占領下：大部分はドイツ軍、南東部・コルシカはイタリア軍", mapLabel: "ヴィシー政府所在地", markerCoordinates: [3.4242, 46.126], territoryMode: "outline-only", featureNames: ["France"], country: "フランス共和国", officialName: "フランス国（ヴィシー政権）", nativeName: "État français", currency: "フランス・フラン", currencyFamily: "france", currencyKey: "france-franc-1943", currencyOrder: 1, regimeLabel: "ヴィシー政権", flag: "/flags/france-1946.svg", flagAlt: "1943年当時に用いられたフランス三色旗", flagPeriod: "1794–現在", short: "フランス", detail: "1943年7月1日にはフランス本土全域が枢軸軍の占領下にあり、ヴィシー政府に独立した実効支配域はありませんでした。地図の金色線はフランスの外郭であり、ヴィシー政権の領土を示すものではありません。" },
  { era: "1940", label: "1924–1948", period: "ライヒスマルク", eraPeriod: "戦時ドイツ", mapYear: 1940, mapLegend: "1940年境界資料（通貨期 1924–1948）", featureNames: ["Germany (Prussia)"], country: "ナチス・ドイツ", officialName: "ドイツ国（ナチス政権）", nativeName: "Deutsches Reich", currency: "ライヒスマルク（Reichsmark）", currencyFamily: "germany", currencyKey: "germany-reichsmark", currencyOrder: 4, regimeLabel: "ヴァイマル共和国 → ナチス・ドイツ", flag: "/flags/germany-1935.svg", flagAlt: "1935年から1945年のドイツ国旗", flagPeriod: "1935–1945", short: "ナチス・ドイツ", detail: "1924年に導入されたライヒスマルクは、ヴァイマル共和国からナチス・ドイツを経て1948年まで使われました。政治体制では分割せず、ひとつの通貨期として表示しています。" },
  { era: "1940", label: "1939–1944", period: "Reichskreditkassenschein", eraPeriod: "占領地決済", mapYear: 1940, featureNames: ["Germany (Prussia)"], country: "ナチス・ドイツ", officialName: "ドイツ国（Reichskreditkassen発行）", nativeName: "Deutsches Reich", currency: "ライヒスクレジットカッセン券", currencyFamily: "germany", currencyKey: "germany-reichskreditkassenschein", currencyOrder: 5, regimeLabel: "ナチス・ドイツ／占領地用発行", flag: "/flags/germany-1935.svg", flagAlt: "1935年から1945年のドイツ国旗", flagPeriod: "1935–1945", short: "ナチス・ドイツ", detail: "Reichskreditkassenが占領地で現地通貨と併用するため発行した紙幣。ドイツ国内の一般銀行券とは分けて表示します。" },
  { era: "1923", label: "1923–1924", period: "レンテンマルク", mapYear: 1923, featureNames: ["Germany (Prussia)"], country: "ヴァイマル共和国", officialName: "ドイツ国（ヴァイマル共和国）", nativeName: "Weimarer Republik", currency: "レンテンマルク（Rentenmark）", currencyFamily: "germany", currencyKey: "germany-rentenmark", currencyOrder: 3, regimeLabel: "ヴァイマル共和国", flag: "/flags/weimar-1919.svg", flagAlt: "1919年から1933年のヴァイマル共和国旗", flagPeriod: "1919–1933", short: "ヴァイマル共和国", detail: "1923年11月、通貨安定のためレンテンマルクが導入されました。ライヒスマルク導入後も補助的に長く残りますが、ここでは新しい通貨単位が始まった転換点としてまとめています。" },
  { era: "1923", label: "1914–1923", period: "パピエルマルク", mapYear: 1923, featureNames: ["Germany (Prussia)"], country: "ヴァイマル共和国", officialName: "ドイツ国（ヴァイマル共和国）", nativeName: "Weimarer Republik", currency: "パピエルマルク（Papiermark）", pickerCurrency: "パピエルマルク／レンテンマルク", currencyFamily: "germany", currencyKey: "germany-papiermark", currencyOrder: 2, regimeLabel: "ドイツ帝国 → ヴァイマル共和国", flag: "/flags/weimar-1919.svg", flagAlt: "1919年から1933年のヴァイマル共和国旗", flagPeriod: "1919–1933", short: "ヴァイマル共和国", detail: "金兌換停止後のマルクは、後にパピエルマルクと呼ばれました。帝政末期からヴァイマル共和国のハイパーインフレーションまでを、同じ通貨単位の時期としてまとめています。" },
  { era: "1923", label: "1918–1924", period: "帝国クローネの後継国流通", mapYear: 1914, mapLegend: "1914年境界資料（帝国存続時）", featureNames: ["Austria-Hungary"], country: "オーストリア＝ハンガリー帝国", currency: "旧オーストリア＝ハンガリー・クローネ（後継国で移行中）", currencyFamily: "austria", currencyKey: "austria-hungary-krone", currencyOrder: 1, flag: "/flags/austria-hungary-1869.svg", flagAlt: "1869年から1918年のオーストリア＝ハンガリー民船旗", flagPeriod: "1869–1918 民船旗", short: "オーストリア＝ハンガリー帝国", detail: "帝国崩壊後も旧クローネ紙幣が後継国で流通した時代。地図は比較のため、帝国存続時の1914年版図を表示しています。" },
  { era: "1920", label: "1889–1942", period: "ミルレイス", mapYear: 1920, featureNames: ["Brazil"], country: "ブラジル", officialName: "ブラジル合衆国", currency: "ミルレイス", currencyFamily: "brazil", currencyKey: "brazil-milreis", currencyOrder: 1, flag: "/flags/brazil-1889.svg", flagAlt: "1889年から1960年の21星ブラジル国旗", flagPeriod: "1889–1960", short: "ブラジル", detail: "ブラジル第一共和政期を含め、クルゼイロ導入までミルレイス紙幣が流通した時代。" },
  { era: "1919", label: "1919–1925", period: "オーストリア・クローネ", mapYear: 1920, mapLegend: "1920年境界資料（収蔵紙幣は1919年再検印）", featureNames: ["Austria"], country: "オーストリア共和国", officialName: "ドイツ＝オーストリア共和国 → オーストリア共和国", currency: "オーストリア・クローネ", currencyFamily: "austria", currencyKey: "austria-republic-krone", currencyOrder: 2, flag: "/flags/austria.svg", flagAlt: "1918年以降のオーストリア国旗", flagPeriod: "1918–現在", short: "オーストリア", detail: "帝国紙幣へ『DEUTSCHÖSTERREICH』を再検印し、共和国のクローネとして流通させた移行期。" },
  { era: "1914", label: "1871–1914", period: "金マルク", mapYear: 1914, featureNames: ["Germany (Prussia)"], country: "ドイツ帝国", nativeName: "Deutsches Reich", currency: "金マルク（Goldmark）", currencyFamily: "germany", currencyKey: "germany-goldmark", currencyOrder: 1, regimeLabel: "ドイツ帝国", flag: "/flags/german-empire-1867.svg", flagAlt: "1867年から1918年のドイツ帝国旗", flagPeriod: "1867–1918", short: "ドイツ帝国", detail: "1871年の統一後に整えられた金本位制のマルク。第一次世界大戦で金兌換が停止されるまでを、ひとつの通貨期として表示しています。" },
  { era: "1948", label: "1948–2001", period: "ドイツ・マルク", eraPeriod: "戦後の通貨改革", mapYear: 1946, mapLegend: "1946年境界資料（1948年通貨改革）", featureNames: ["German Federal Republic"], country: "ドイツ連邦共和国", nativeName: "Bundesrepublik Deutschland", currency: "ドイツ・マルク（Deutsche Mark）", currencyFamily: "germany", currencyKey: "germany-deutsche-mark", currencyOrder: 6, regimeLabel: "西ドイツ → 統一ドイツ", flag: "/flags/weimar-1919.svg", flagAlt: "ドイツ連邦共和国旗", flagPeriod: "1949–現在", short: "西ドイツ", detail: "1948年の西側占領地域の通貨改革で導入され、1949年以後は西ドイツ、1990年以後は統一ドイツの通貨となりました。" },
  { era: "1948", label: "1948–1990", period: "東ドイツ・マルク", eraPeriod: "戦後の通貨改革", mapYear: 1946, mapLegend: "1946年境界資料（東側占領地域）", featureNames: ["German Democratic Republic"], country: "ドイツ民主共和国", nativeName: "Deutsche Demokratische Republik", currency: "東ドイツ・マルク（Mark der DDR）", currencyFamily: "germany", currencyKey: "germany-ddr-mark", currencyOrder: 7, regimeLabel: "東ドイツ", flag: "/flags/east-germany.svg", flagAlt: "ドイツ民主共和国旗", flagPeriod: "1959–1990", short: "東ドイツ", detail: "東側占領地域の通貨改革に始まり、ドイツ民主共和国で1990年の通貨統合まで使われたマルクです。" },
  { era: "2002", label: "2002–", period: "ユーロ", mapYear: 2018, mapLegend: "2018年境界資料（2002年現金流通開始）", featureNames: ["German Federal Republic"], country: "ドイツ連邦共和国（ユーロ）", nativeName: "Bundesrepublik Deutschland", currency: "ユーロ（Euro）", currencyFamily: "germany", currencyKey: "germany-euro", currencyOrder: 8, regimeLabel: "統一ドイツ", flag: "/flags/weimar-1919.svg", flagAlt: "ドイツ連邦共和国旗", flagPeriod: "1949–現在", short: "ドイツ", detail: "1999年に会計通貨として導入され、2002年からユーロ紙幣・硬貨の流通が始まりました。" },
  { era: "1914", label: "1914", period: "大戦の始まり", mapYear: 1914, featureNames: ["Denmark"], country: "デンマーク", officialName: "デンマーク王国", currency: "デンマーク・クローネ（1914年比較期）", currencyFamily: "denmark", currencyKey: "denmark-krone-1914", currencyOrder: 1, flag: "/flags/denmark.svg", flagAlt: "1914年当時のデンマーク国旗", flagPeriod: "1914年仕様", short: "デンマーク", detail: "北欧の王国でクローネ紙幣が使われていた比較用の時代。" },
  { era: "1936", label: "1936", period: "1936年法10クローネ", mapYear: 1940, mapLegend: "1940年境界資料（収蔵紙幣は1936年）", featureNames: ["Denmark"], country: "デンマーク", officialName: "デンマーク王国", currency: "デンマーク・クローネ（1936年券）", currencyFamily: "denmark", currencyKey: "denmark-krone-1936", currencyOrder: 2, flag: "/flags/denmark.svg", flagAlt: "1936年当時のデンマーク国旗", flagPeriod: "19世紀–現在", short: "デンマーク", detail: "金兌換文言を残した1936年法の10クローネ券が発行された時代。" },
  { era: "1972", label: "1972系列（1980年流通開始）", period: "20クローネ肖像・動物系列", mapYear: 1966, mapLegend: "1966年境界資料（1972年系列・1980年流通開始）", featureNames: ["Denmark"], country: "デンマーク", officialName: "デンマーク王国", currency: "デンマーク・クローネ（1972年系列）", currencyFamily: "denmark", currencyKey: "denmark-krone-1972", currencyOrder: 4, flag: "/flags/denmark.svg", flagAlt: "1972年当時のデンマーク国旗", flagPeriod: "19世紀–現在", short: "デンマーク", detail: "歴史的肖像と身近な動物を組み合わせた1972年系列の20クローネ券。収蔵券は1980年から流通した。" },
  { era: "1943", label: "1942–1945", period: "日本軍占領地ペソ", eraPeriod: "アジア太平洋戦争", mapYear: 1943, mapLegend: "1943年境界資料（占領・実効支配域ではありません）", mapBoundaryLabel: "フィリピンの外郭", mapControl: "日本軍占領下。1943年10月に第二共和国が成立", territoryMode: "outline-only", featureNames: ["Philippines"], country: "フィリピン", officialName: "日本軍占領下フィリピン", currency: "日本軍占領地ペソ", currencyFamily: "philippines", currencyKey: "philippines-japanese-occupation-peso", currencyOrder: 1, regimeLabel: "日本軍政 → 第二共和国", flagPeriod: "1942–1945", short: "フィリピン", detail: "日本軍が発行した軍票の時期。フィリピンの地理的・紙幣史的な系統として戦後の共和国へ接続しますが、金色線は占領軍の実効支配域ではなくフィリピンの外郭です。" },
  { era: "2018", label: "1946–現在", period: "共和国のフィリピン・ペソ", mapYear: 2018, mapLegend: "2018年境界資料（1946年独立後の系統）", featureNames: ["Philippines"], country: "フィリピン", officialName: "フィリピン共和国", currency: "フィリピン・ペソ", currencyFamily: "philippines", currencyKey: "philippines-republic-peso", currencyOrder: 2, regimeLabel: "フィリピン共和国", flagPeriod: "1946–現在", short: "フィリピン", detail: "日本占領期の軍票とは発行主体も通貨制度も異なりますが、同じ地域の紙幣史を比較する後続期として表示します。" },
  { era: "1885", label: "1885", period: "明治初期の日本銀行兌換銀券", mapYear: 1914, mapLegend: "1914年境界資料（収蔵紙幣は1885年）", featureNames: ["Japan"], country: "大日本帝国", currency: "円", currencyFamily: "japan", currencyKey: "japan-meiji-yen", currencyOrder: 1, regimeLabel: "大日本帝国・明治期", flag: "/flags/japan-1870.svg", flagAlt: "1870年布告仕様の日章旗", flagPeriod: "1870–1999", short: "明治日本", detail: "日本銀行が開業後初めて発行した兌換銀券の時期。利用できる最古の境界資料との差を注記して表示します。" },
  { era: "1943", label: "1938–1945", period: "戦時期の円", eraPeriod: "アジア太平洋戦争", mapYear: 1943, featureNames: ["Japan"], country: "大日本帝国", currency: "円", currencyFamily: "japan", currencyKey: "japan-wartime-yen", currencyOrder: 2, regimeLabel: "大日本帝国・戦時期", flag: "/flags/japan-1870.svg", flagAlt: "1870年布告仕様の日章旗", flagPeriod: "1870–1999", short: "戦時日本", detail: "日中戦争から敗戦前後に発行・流通した日本銀行券と政府紙幣の時期。占領地軍票はこの国内通貨系譜へ混ぜず、使用地域側の系譜で扱います。" },
  { era: "2018", label: "1946–2024年改刷前", period: "戦後・現代の円", mapYear: 2018, featureNames: ["Japan"], country: "日本", officialName: "日本国", currency: "円", currencyFamily: "japan", currencyKey: "japan-modern-yen", currencyOrder: 3, regimeLabel: "戦後日本", flag: "/flags/japan.svg", flagAlt: "日本国旗", flagPeriod: "1999–現在", short: "日本", detail: "戦後の日本で継続する円の通貨期。2024年7月3日のF号券発行を次の改刷期として分け、帝国期との制度的連続と国家体制の断絶も比較します。" },
  { era: "2024", label: "2024–現在", period: "F号券（新日本銀行券）", mapYear: 2018, mapLegend: "2018年境界資料（2024年改刷）", featureNames: ["Japan"], country: "日本", officialName: "日本国", currency: "円（F号券）", currencyFamily: "japan", currencyKey: "japan-f-series", currencyOrder: 4, regimeLabel: "現代日本・2024年改刷", flag: "/flags/japan.svg", flagAlt: "日本国旗", flagPeriod: "1999–現在", short: "日本", detail: "2024年7月3日に一万円・五千円・千円のF号券が発行された改刷期。渋沢栄一、津田梅子、北里柴三郎の肖像と3Dホログラムなど新しい偽造防止技術を採用しています。" },
  { era: "1936", label: "1935–1948", period: "南京国民政府の法幣", mapYear: 1940, mapLegend: "1940年境界資料（収蔵紙幣は1936年）", mapBoundaryLabel: "中華民国の外郭（実効支配域ではありません）", territoryMode: "outline-only", featureNames: ["China"], country: "中華民国", officialName: "中華民国（南京国民政府）", currency: "法幣（中華民国元）", currencyFamily: "republic-of-china", currencyKey: "roc-fabi", currencyOrder: 1, regimeLabel: "南京国民政府", flagPeriod: "1928–現在", short: "中華民国", detail: "1935年の幣制改革で主要銀行券を法定通貨へ統合した後の通貨期。収蔵品は中央銀行が1936年に発行した10元法幣です。" },
  { era: "1938", label: "1938–1940", period: "中国聯合準備銀行券", eraPeriod: "日中戦争下の中国", mapYear: 1940, mapLegend: "1940年境界資料（収蔵紙幣は1938年）", mapBoundaryLabel: "中華民国の外郭（支配域ではありません）", mapDescription: "1940年の世界境界。中華民国の外郭を表示し、維新政府の実効支配域としては塗っていません。", mapControl: "日本の影響下にあった中華民国維新政府の発券。中国全域を同政権の支配域としては表示しない", territoryMode: "outline-only", featureNames: ["China"], country: "中華民国", officialName: "中華民国維新政府", currency: "元（中国聯合準備銀行券）", currencyFamily: "republic-of-china", currencyKey: "roc-federal-reserve-bank-yuan", currencyOrder: 2, regimeLabel: "中華民国維新政府", short: "維新政府", detail: "日本の影響下で南京に置かれた維新政府の中国聯合準備銀行券。南京国民政府の法幣とは発行主体が異なり、地図の金色線は同政権の実効支配域ではなく中華民国の外郭です。" },
  { era: "1938", label: "1937–1944", period: "日本軍用円", eraPeriod: "日中戦争下の中国", mapYear: 1940, mapLegend: "1940年境界資料（収蔵紙幣は1937～1944年）", mapBoundaryLabel: "中華民国の外郭（占領域ではありません）", mapControl: "日本軍占領地域向け軍票。中国全域を日本の支配域としては表示しない", territoryMode: "outline-only", featureNames: ["China"], country: "中華民国", currency: "日本軍用円", currencyFamily: "republic-of-china", currencyKey: "roc-japanese-military-yen", currencyOrder: 3, regimeLabel: "日中戦争期の中華民国", flagPeriod: "1928–現在", short: "中華民国", detail: "日本軍占領地域向けの軍票。地図は当時の中華民国外郭であり、日本軍の占領・実効支配域を示すものではありません。" },
  { era: "1941", label: "1932–1945", period: "満洲国圓", mapYear: 1940, mapLegend: "1940年境界資料・満洲国概略境界（収蔵紙幣は1941年）", mapBoundaryLabel: "満洲国の概略境界", mapDescription: "1940年の世界境界に、満洲国の概略境界を独立した領域として重ねています。境界線は歴史地図の代替ではなく概略表示です。", mapControl: "日本の強い支配下に置かれた満洲国。概略境界を中華民国とは別の選択領域として表示", mapLabel: "満洲国（概略）", markerCoordinates: [125.3235, 43.8171], boundaryKey: "manchukuo", featureNames: [], country: "満洲国", officialName: "満洲国", currency: "満洲国圓", currencyFamily: "manchukuo", currencyKey: "manchukuo-yuan", currencyOrder: 1, regimeLabel: "満洲国", flag: "/flags/manchukuo-1932.svg", flagAlt: "1932年から1945年の満洲国旗", flagPeriod: "1932–1945", short: "満洲国", detail: "満洲中央銀行が発行した満洲国圓。日本円圏に組み込まれた戦時・植民地的通貨制度です。地図では満洲国の概略境界を中華民国の外郭から独立して選択できます。" },
  { era: "2018", label: "1949–現在", period: "台湾の新台湾ドル", mapYear: 2018, featureNames: ["Taiwan"], country: "中華民国", officialName: "中華民国（台湾）", currency: "新台湾ドル", currencyFamily: "republic-of-china", currencyKey: "roc-new-taiwan-dollar", currencyOrder: 4, regimeLabel: "台湾の中華民国政府", flagPeriod: "1928–現在", short: "台湾", detail: "日中戦争期の大陸で使われた軍票とは別制度です。中華民国をめぐる紙幣史の後続期として表示するもので、主権・法的地位への見解を示す分類ではありません。" },
  { era: "1943", label: "1942–1945", period: "日本軍占領地ルピー", eraPeriod: "アジア太平洋戦争", mapYear: 1943, mapLegend: "1943年境界資料（占領・実効支配域ではありません）", mapBoundaryLabel: "ビルマの外郭", territoryMode: "outline-only", featureNames: ["Myanmar (Burma)"], country: "ミャンマー", officialName: "日本軍占領下ビルマ", currency: "日本軍占領地ルピー", currencyFamily: "myanmar", currencyKey: "myanmar-japanese-occupation-rupee", currencyOrder: 1, regimeLabel: "日本軍政 → ビルマ国", flagPeriod: "1942–1945", short: "ミャンマー", detail: "日本軍占領地ルピーが流通したビルマの戦時期。現在のミャンマーへ続く地域の紙幣史として扱い、外郭を占領軍の実効支配域とはみなしません。" },
  { era: "2018", label: "1948–現在", period: "独立後のチャット", mapYear: 2018, featureNames: ["Myanmar (Burma)"], country: "ミャンマー", officialName: "ミャンマー連邦共和国", currency: "チャット", currencyFamily: "myanmar", currencyKey: "myanmar-kyat", currencyOrder: 2, regimeLabel: "独立後のビルマ／ミャンマー", flagPeriod: "1948–現在", short: "ミャンマー", detail: "占領地軍票とは別制度の独立後通貨。地域の紙幣史を比較する後続期として系譜に含めます。" },
  { era: "1943", label: "1942–1945", period: "日本軍占領地ドル", eraPeriod: "アジア太平洋戦争", mapYear: 1943, mapLegend: "1943年境界資料（マラヤ諸地域の外郭）", mapBoundaryLabel: "マラヤ諸地域の外郭", territoryMode: "outline-only", featureNames: ["Federated Malay States", "Unfederated Malay States"], country: "マレーシア", officialName: "日本軍占領下マラヤ", currency: "日本軍占領地ドル", currencyFamily: "malaysia", currencyKey: "malaya-japanese-occupation-dollar", currencyOrder: 1, regimeLabel: "日本軍政下マラヤ", flagPeriod: "1942–1945", short: "マラヤ", detail: "軍票の通用圏は現在のマレーシアだけでなくシンガポールや北ボルネオ等を含みました。地図は資料にあるマラヤ諸地域の外郭であり、通用圏全体や実効支配域の厳密な復元ではありません。" },
  { era: "2018", label: "1967–現在", period: "マレーシア・リンギット", mapYear: 2018, featureNames: ["Malaysia"], country: "マレーシア", officialName: "マレーシア", currency: "リンギット", currencyFamily: "malaysia", currencyKey: "malaysia-ringgit", currencyOrder: 2, regimeLabel: "マレーシア", flagPeriod: "1963–現在", short: "マレーシア", detail: "占領地ドルの通用圏と現在の国境は一致しません。重なる地域の紙幣史をたどる後続期として表示します。" },
  { era: "1951", label: "1951", period: "人民共和国初期の第2レフ", mapYear: 1947, mapLegend: "1947年境界資料（収蔵紙幣は1951年）", featureNames: ["Bulgaria"], country: "ブルガリア", officialName: "ブルガリア人民共和国", currency: "第2レフ", flagPeriod: "1946–1967", short: "ブルガリア", detail: "社会主義体制初期の通貨改革後に発行された第2レフ紙幣の時期。" },
  { era: "1981", label: "1981", period: "社会主義ユーゴスラビア・ディナール", mapYear: 1983, mapLegend: "1983年境界資料（収蔵紙幣は1981年）", featureNames: ["Yugoslavia"], country: "ユーゴスラビア社会主義連邦共和国", currency: "ユーゴスラビア・ディナール", currencyFamily: "yugoslavia", currencyKey: "yugoslavia-sfr-dinar", currencyOrder: 1, regimeLabel: "社会主義連邦共和国", flag: "/flags/yugoslavia-1946.svg", flagAlt: "1946年から1992年のユーゴスラビア社会主義連邦共和国旗", flagPeriod: "1946–1992", short: "ユーゴスラビア", detail: "六共和国からなる社会主義連邦のディナール。1990年代の国家再編と通貨混乱へ続く前段として表示します。" },
  { era: "1988", label: "1988", period: "人民共和国末期の第3ズウォティ", mapYear: 1987, mapLegend: "1987年境界資料（収蔵紙幣は1988年）", featureNames: ["Poland"], country: "ポーランド", officialName: "ポーランド人民共和国", currency: "第3ズウォティ", flagPeriod: "1980–1990", short: "ポーランド", detail: "社会主義体制末期に流通した旧ズウォティ紙幣の時期。" },
  { era: "1991", label: "1991", period: "旧レウ末期", mapYear: 1993, mapLegend: "1993年境界資料（収蔵紙幣は1991年）", featureNames: ["Rumania"], country: "ルーマニア", officialName: "ルーマニア", currency: "旧レウ", currencyFamily: "romania", currencyKey: "romania-old-leu", currencyOrder: 1, regimeLabel: "体制転換後のルーマニア", flagPeriod: "1989–現在", short: "ルーマニア", detail: "社会主義政権崩壊後、デノミネーション前の旧レウが流通した時期。" },
  { era: "2005", label: "2005–現在", period: "新レウ", mapYear: 2018, mapLegend: "2018年境界資料（2005年デノミネーション）", featureNames: ["Rumania"], country: "ルーマニア", officialName: "ルーマニア", currency: "新レウ", currencyFamily: "romania", currencyKey: "romania-new-leu", currencyOrder: 2, regimeLabel: "現代ルーマニア", flagPeriod: "1989–現在", short: "ルーマニア", detail: "2005年に1万旧レウを1新レウとしたデノミネーション後の通貨期。" },
  { era: "1992", label: "1992", period: "独立後のクーポン／フリヴニャ", mapYear: 1993, mapLegend: "1993年境界資料（収蔵紙幣は1992年）", featureNames: ["Ukraine"], country: "ウクライナ", currencyKey: "ukraine-hryvnia", officialName: "ウクライナ", currency: "フリヴニャ（1992年銘）", flagPeriod: "1992–現在", short: "ウクライナ", detail: "独立前のウクライナ・ソビエト社会主義共和国はソ連の構成共和国でした。収蔵券は1992年銘で、フリヴニャの流通開始は1996年です。" },
  { era: "1992", label: "1992–1999", period: "旧ベラルーシ・ルーブル", mapYear: 1993, mapLegend: "1993年境界資料（1992年発行）", featureNames: ["Belarus (Byelorussia)"], country: "ベラルーシ", officialName: "ベラルーシ共和国", currency: "旧ベラルーシ・ルーブル", currencyFamily: "belarus", currencyKey: "belarus-first-ruble", currencyOrder: 1, regimeLabel: "独立初期のベラルーシ", flagPeriod: "1991–1995", short: "ベラルーシ", detail: "ソ連解体後に導入された最初のベラルーシ・ルーブル紙幣の時期。" },
  { era: "2000", label: "2000–2016", period: "第2ベラルーシ・ルーブル", mapYear: 2018, mapLegend: "2018年境界資料（2000年デノミネーション）", featureNames: ["Belarus (Byelorussia)"], country: "ベラルーシ", officialName: "ベラルーシ共和国", currency: "第2ベラルーシ・ルーブル", currencyFamily: "belarus", currencyKey: "belarus-second-ruble", currencyOrder: 2, regimeLabel: "ベラルーシ共和国", flagPeriod: "1995–2012", short: "ベラルーシ", detail: "2000年のデノミネーションで導入され、2016年の再デノミネーションまで使われた通貨期。" },
  { era: "1981", label: "1981–1992", period: "社会主義期トゥグルグ", mapYear: 1983, mapLegend: "1983年境界資料（収蔵紙幣は1981年）", featureNames: ["Mongolia"], country: "モンゴル", officialName: "モンゴル人民共和国", currency: "トゥグルグ", currencyFamily: "mongolia", currencyKey: "mongolia-socialist-tugrik", currencyOrder: 1, regimeLabel: "モンゴル人民共和国", flagPeriod: "1945–1992", short: "モンゴル", detail: "社会主義体制下でスフバートルと国家図像を用いたトゥグルグ紙幣の時期。" },
  { era: "1993", label: "1993–現在", period: "民主化後トゥグルグ", mapYear: 1993, featureNames: ["Mongolia"], country: "モンゴル", officialName: "モンゴル国", currency: "トゥグルグ", currencyFamily: "mongolia", currencyKey: "mongolia-democratic-tugrik", currencyOrder: 2, regimeLabel: "モンゴル国", flagPeriod: "1992–現在", short: "モンゴル", detail: "1992年憲法後、新国章と伝統文化を反映した紙幣系列。通貨名は継続しつつ国家体制の転換を示します。" },
  { era: "1975", label: "1975–1992", period: "英領香港ドル", mapYear: 1983, mapLegend: "1983年境界資料・香港位置表示", mapBoundaryLabel: "香港の位置（境界未収録）", featureNames: [], focusCoordinates: [114.17, 22.32], country: "香港", officialName: "英領香港", currency: "香港ドル", currencyFamily: "hong-kong", currencyKey: "hong-kong-colonial-dollar", currencyOrder: 1, regimeLabel: "イギリス統治下香港", flagPeriod: "1959–1997", short: "香港", detail: "複数の発券銀行が香港ドルを発行したイギリス統治期。基礎地図に香港の個別境界がないため位置のみを示します。" },
  { era: "2018", label: "1997–現在", period: "香港特別行政区の香港ドル", mapYear: 2018, mapLegend: "2018年境界資料・香港位置表示", mapBoundaryLabel: "香港の位置（境界未収録）", featureNames: [], focusCoordinates: [114.17, 22.32], country: "香港", officialName: "香港特別行政区", currency: "香港ドル", currencyFamily: "hong-kong", currencyKey: "hong-kong-sar-dollar", currencyOrder: 2, regimeLabel: "香港特別行政区", flagPeriod: "1997–現在", short: "香港", detail: "主権移管後も香港ドルと複数発券銀行の制度が続く時期。英領期との制度的連続を紙幣史の系譜として表示します。" },
  { era: "2018", label: "2009–現在", period: "第3ウォン", mapYear: 2018, featureNames: ["Korea, People's Republic of"], country: "朝鮮民主主義人民共和国", currency: "第3ウォン", flagPeriod: "1948–現在", short: "北朝鮮", detail: "2009年のデノミネーション後の通貨期。収蔵品には2017～2019年の記念加刷券を含みます。" },
  { era: "2010", label: "1993–現在", period: "モルドバ・レウ", mapYear: 2018, mapLegend: "2018年境界資料（収蔵紙幣は2010年）", featureNames: ["Moldova"], country: "モルドバ", officialName: "モルドバ共和国", currency: "モルドバ・レウ", flagPeriod: "1990–現在", short: "モルドバ", detail: "独立後に導入されたモルドバ・レウの通貨期。" },
  { era: "2010", label: "1966–現在", period: "ケニア・シリング", mapYear: 2018, mapLegend: "2018年境界資料（収蔵紙幣は2010年）", featureNames: ["Kenya"], country: "ケニア", officialName: "ケニア共和国", currency: "ケニア・シリング", flag: "/flags/kenya.svg", flagAlt: "ケニア共和国国旗", flagPeriod: "1963–現在", short: "ケニア", detail: "独立後のケニアで、1966年に導入されたケニア・シリングが流通する通貨期。収蔵品は2010年銘です。" },
  { era: "2010", label: "1931–現在", period: "ホンジュラス・レンピラ", mapYear: 2018, mapLegend: "2018年境界資料（収蔵紙幣は2010年）", featureNames: ["Honduras"], country: "ホンジュラス", officialName: "ホンジュラス共和国", currency: "レンピラ", flagPeriod: "1949–現在", short: "ホンジュラス", detail: "1931年に導入されたレンピラの通貨期。収蔵品は2010年5月6日付の1レンピラ券です。" },
  { era: "1961", label: "1961–1991", period: "ソビエト・ルーブル", mapYear: 1965, mapLegend: "1965年境界資料（収蔵紙幣は1961年）", featureNames: ["Russia (Soviet Union)"], country: "ソビエト連邦", officialName: "ソビエト社会主義共和国連邦", currency: "ソビエト・ルーブル", currencyFamily: "russia", currencyKey: "russia-soviet-ruble", currencyOrder: 1, regimeLabel: "ソビエト連邦", flag: "/flags/soviet-union.svg", flagAlt: "ソビエト連邦国旗", flagPeriod: "1955–1991", short: "ソビエト連邦", detail: "1961年通貨改革後のルーブル券。1・3・5ルーブルを同じ通貨期にまとめています。" },
  {
    era: "1961", label: "1961–1991", period: "ソ連構成共和国時代", mapYear: 1965,
    country: "ウクライナSSR", officialName: "ウクライナ・ソビエト社会主義共和国",
    currencyKey: "ukraine-ssr", memberOf: "russia-soviet-ruble", currency: "ソビエト・ルーブル（連邦共通）",
    flag: "/flags/ukrainian-ssr.svg", flagAlt: "ウクライナ・ソビエト社会主義共和国旗", flagPeriod: "1949–1991",
    featureNames: ["Russia (Soviet Union)"], territoryMode: "outline-only", markerCoordinates: [30.52, 50.45],
    mapLabel: "キーウ", mapBoundaryLabel: "ソ連の外郭・キーウの位置",
    mapLegend: "1965年境界資料（共和国境界なし）",
    mapDescription: "1965年のソ連の外郭とキーウの位置。ウクライナSSRの境界は表示していません。",
    detail: "ウクライナ・ソビエト社会主義共和国はソ連の構成共和国でした。1961年の通貨改革後の時期を示しています。共通のルーブル券はソビエト連邦の収蔵資料で見られます。"
  },
  { era: "1994", label: "1994", period: "沿ドニエストル・ルーブル", mapYear: 1993, mapLegend: "1993年境界資料・ティラスポリ位置表示（収蔵紙幣は1994年）", mapBoundaryLabel: "モルドバ外郭・沿ドニエストル位置", territoryMode: "outline-only", featureNames: ["Moldova"], markerCoordinates: [29.638, 46.84], country: "沿ドニエストル", officialName: "沿ドニエストル・モルドバ共和国（未承認）", currency: "沿ドニエストル・ルーブル", currencyFamily: "transnistria", currencyKey: "transnistria-ruble-1994", currencyOrder: 1, regimeLabel: "未承認地域の初期通貨", flag: "/flags/transnistria.svg", flagAlt: "沿ドニエストルの旗", flagPeriod: "2000–現在", short: "沿ドニエストル", detail: "国際的承認を受けない沿ドニエストル当局が発行する地域通貨。地図はモルドバ外郭とティラスポリの位置を示します。" },
  { era: "1991", label: "1991", period: "ソマリア・シリング", mapYear: 1993, mapLegend: "1993年境界資料（収蔵紙幣は1991年）", featureNames: ["Somalia"], country: "ソマリア", officialName: "ソマリア民主共和国末期", currency: "ソマリア・シリング", flagPeriod: "1954–現在", short: "ソマリア", detail: "中央政府崩壊と内戦開始の転換期にあたる1991年銘の50シリング券。" },
  { era: "2011", label: "2011", period: "ブルンジ・フラン", mapYear: 2018, mapLegend: "2018年境界資料（収蔵紙幣は2011年）", featureNames: ["Burundi"], country: "ブルンジ", officialName: "ブルンジ共和国", currency: "ブルンジ・フラン", flagPeriod: "1982–現在", short: "ブルンジ", detail: "ブルンジ共和国銀行が発行した2011年11月1日付の100フラン券。" },
  { era: "2012", label: "2012", period: "アンゴラ・クワンザ", mapYear: 2018, mapLegend: "2018年境界資料（収蔵紙幣は2012年）", featureNames: ["Angola"], country: "アンゴラ", officialName: "アンゴラ共和国", currency: "クワンザ", flagPeriod: "1975–現在", short: "アンゴラ", detail: "アンゴラ国立銀行の2012年シリーズ。5・10クワンザを収蔵しています。" },
  { era: "1990", label: "1990–1997", period: "ギニアビサウ・ペソ", mapYear: 1993, mapLegend: "1993年境界資料（収蔵紙幣は1990年）", featureNames: ["Guinea-Bissau"], country: "ギニアビサウ", officialName: "ギニアビサウ共和国", currency: "ペソ", flagPeriod: "1973–現在", short: "ギニアビサウ", detail: "西アフリカCFAフラン採用前の旧通貨ペソ。50・100ペソを収蔵しています。" },
  { era: "1997", label: "1997–現在", period: "エリトリア・ナクファ", mapYear: 1993, mapLegend: "1993年境界資料（収蔵紙幣は1997年）", featureNames: ["Eritrea"], country: "エリトリア", officialName: "エリトリア国", currency: "ナクファ", flagPeriod: "1995–現在", short: "エリトリア", detail: "独立後の1997年に導入されたナクファ。収蔵品は導入時の10ナクファ券です。" },
  { era: "1994", label: "1994–1999", period: "ルーブル／ディラム移行期", mapYear: 1993, mapLegend: "1993年境界資料（収蔵紙幣は1994・1999年）", featureNames: ["Tajikistan"], country: "タジキスタン", officialName: "タジキスタン共和国", currency: "タジク・ルーブル／ディラム", flagPeriod: "1992–現在", short: "タジキスタン", detail: "独立後のタジク・ルーブルと、ソモニ制度へ移る1999年銘ディラムをまとめた通貨移行期。" },
  { era: "2017", label: "2017", period: "記念1マナト", mapYear: 2018, mapLegend: "2018年境界資料（収蔵紙幣は2017年）", featureNames: ["Turkmenistan"], country: "トルクメニスタン", officialName: "トルクメニスタン", currency: "マナト", flagPeriod: "2001–現在", short: "トルクメニスタン", detail: "2017年アジア室内・武道競技大会を記念した1マナト券。" },
  { era: "1986", label: "1986", period: "Birds of Canada", mapYear: 1986, featureNames: ["Canada"], country: "カナダ", officialName: "カナダ", currency: "カナダ・ドル", flagPeriod: "1965–現在", short: "カナダ", detail: "Birds of Canadaシリーズの1986年銘5ドル券。" },
  { era: "1970", label: "1970", period: "旧ペソ券", mapYear: 1965, mapLegend: "1965年境界資料（収蔵紙幣は1970年）", featureNames: ["Mexico"], country: "メキシコ", currency: "ペソ", flagPeriod: "1968–現在", short: "メキシコ", detail: "1970年日付の1ペソ券。" },
  { era: "1997", label: "1997", period: "デノミネーション後ルーブル", mapYear: 1993, mapLegend: "1993年境界資料（収蔵紙幣は1997年）", featureNames: ["Russia (Soviet Union)"], country: "ロシア連邦", currency: "ロシア・ルーブル", currencyFamily: "russia", currencyKey: "russia-federation-ruble-1997", currencyOrder: 2, regimeLabel: "ロシア連邦", flagPeriod: "1993–現在", short: "ロシア地域", detail: "1997年シリーズの10ルーブル券。ソ連期とは発行主体・通貨制度の断絶があり、同じ地域の紙幣史として比較する。" },
  { era: "2007", label: "2007", period: "沿ドニエストル・ルーブル", mapYear: 2018, mapLegend: "2018年境界資料・ティラスポリ位置表示（収蔵紙幣は2007年）", mapBoundaryLabel: "モルドバ外郭・沿ドニエストル位置", featureNames: ["Moldova"], markerCoordinates: [29.638, 46.84], territoryMode: "outline-only", country: "沿ドニエストル", officialName: "沿ドニエストル・モルドバ共和国（未承認）", currency: "沿ドニエストル・ルーブル（2007年券）", currencyFamily: "transnistria", currencyKey: "transnistria-ruble-2007", currencyOrder: 2, regimeLabel: "未承認地域の2007年券", flag: "/flags/transnistria.svg", flagAlt: "沿ドニエストルの旗", flagPeriod: "2000–現在", short: "沿ドニエストル", detail: "国際的承認を受けない沿ドニエストル当局が発行した2007年シリーズの1ルーブル券。地図はモルドバ外郭とティラスポリの位置を示す。" },
  { era: "2009", label: "2009", period: "シリア・ポンド", mapYear: 2018, mapLegend: "2018年境界資料（収蔵紙幣は2009年）", featureNames: ["Syria"], country: "シリア", currency: "シリア・ポンド", flagPeriod: "1980–2024", short: "シリア", detail: "2009年銘の50ポンド券。" },
  { era: "1983", label: "1983", period: "レバノン・ポンド", mapYear: 1983, featureNames: ["Lebanon"], country: "レバノン", currency: "レバノン・ポンド", flagPeriod: "1967–現在", short: "レバノン", detail: "内戦期の1983年1月1日付25ポンド券。" },
  { era: "1973", label: "1973", period: "独立後ディナール", mapYear: 1983, mapLegend: "1983年境界資料（収蔵紙幣は1973年）", featureNames: ["Bahrain"], country: "バーレーン", currency: "バーレーン・ディナール", flagPeriod: "1972–2002", short: "バーレーン", detail: "1973年シリーズの1ディナール券。" },
  { era: "2011", label: "2011", period: "独立時ポンド", mapYear: 2018, mapLegend: "2018年境界資料（収蔵紙幣は2011年）", featureNames: ["South Sudan"], country: "南スーダン", currency: "南スーダン・ポンド", flagPeriod: "2011–現在", short: "南スーダン", detail: "独立時シリーズの10ポンド券。" },
  { era: "1960", label: "1960", period: "独立後フラン", mapYear: 1965, mapLegend: "1965年境界資料（収蔵紙幣は1960年）", featureNames: ["Guinea"], country: "ギニア", currency: "ギニア・フラン", flagPeriod: "1958–現在", short: "ギニア", detail: "1960年3月1日付の100フラン券。" },
  { era: "2016", label: "2016", period: "独立50周年ドル", mapYear: 2018, mapLegend: "2018年境界資料（収蔵紙幣は2016年）", featureNames: ["Guyana"], country: "ガイアナ", currency: "ガイアナ・ドル", flagPeriod: "1966–現在", short: "ガイアナ", detail: "独立50周年記念50ドル券。" },
  { era: "2016", label: "2016", period: "マラウイ・クワチャ", mapYear: 2018, mapLegend: "2018年境界資料（収蔵紙幣は2016年）", featureNames: ["Malawi"], country: "マラウイ", currency: "マラウイ・クワチャ", flagPeriod: "2012–現在", short: "マラウイ", detail: "2016年1月1日付の20・50クワチャ券。" },
  { era: "2002", label: "2002–2017", period: "エジプト小額券", mapYear: 2018, mapLegend: "2018年境界資料（収蔵紙幣は2002–2017年）", featureNames: ["Egypt"], country: "エジプト", currency: "エジプト・ポンド（ピアストル券）", flagPeriod: "1984–現在", short: "エジプト", detail: "日付違いの25ピアストル2種と50ピアストル券。" },
  { era: "2012", label: "2012", period: "マンデラ・シリーズ", mapYear: 2018, mapLegend: "2018年境界資料（収蔵紙幣は2012年）", featureNames: ["South Africa"], country: "南アフリカ共和国", currency: "ランド", flagPeriod: "1994–現在", short: "南アフリカ", detail: "2012年マンデラ・シリーズの100ランド券。" },
  { era: "2006", label: "2006", period: "縦型テンゲ", mapYear: 2018, mapLegend: "2018年境界資料（収蔵紙幣は2006年）", featureNames: ["Kazakhstan"], country: "カザフスタン", currency: "テンゲ", flagPeriod: "1992–現在", short: "カザフスタン", detail: "2006年シリーズの200テンゲ券。" },
  { era: "1994", label: "1994–1999", period: "独立後スム", mapYear: 1993, mapLegend: "1993年境界資料（収蔵紙幣は1994・1999年）", featureNames: ["Uzbekistan"], country: "ウズベキスタン", currency: "スム", flagPeriod: "1991–現在", short: "ウズベキスタン", detail: "5・100・500スム券。" },
  { era: "1991", label: "1991–1993", period: "クロアチア・ディナール", mapYear: 1993, mapLegend: "1993年境界資料（収蔵紙幣は1991・1993年）", featureNames: ["Croatia"], country: "クロアチア", currencyKey: "croatia-dinar", currency: "クロアチア・ディナール", flagPeriod: "1990–現在", short: "クロアチア", detail: "ユーゴスラビア社会主義連邦共和国から独立した後の暫定通貨。1992年成立のユーゴスラビア連邦共和国には属していません。" },
  { era: "1992", label: "1992", period: "独立時デナル", mapYear: 1993, mapLegend: "1993年境界資料（収蔵紙幣は1992年）", featureNames: ["Macedonia (FYROM/North Macedonia)"], country: "北マケドニア", officialName: "マケドニア共和国", currency: "デナル（1992年券）", currencyFamily: "north-macedonia", currencyKey: "north-macedonia-denar-1992", currencyOrder: 1, regimeLabel: "独立初期のマケドニア共和国", flag: "/flags/macedonia-1992.svg", flagAlt: "1992年から1995年のマケドニア共和国旗", flagPeriod: "1992–1995", short: "マケドニア", detail: "独立初期の10デナル券。当時の国号と後の北マケドニアへの連続を分けて記録する。" },
  { era: "2018", label: "2018", period: "ポリマー・デナル", mapYear: 2018, featureNames: ["Macedonia (FYROM/North Macedonia)"], country: "北マケドニア", officialName: "マケドニア共和国（当時）", currency: "デナル（ポリマー券）", currencyFamily: "north-macedonia", currencyKey: "north-macedonia-denar-2018", currencyOrder: 2, regimeLabel: "国名変更前のマケドニア共和国", flagPeriod: "1995–現在", short: "マケドニア", detail: "2018年の10デナル・ポリマー券。2019年の国名変更前の発行である。" },
  { era: "1993", label: "1993", period: "独立時トゥイン", mapYear: 1993, featureNames: ["Kyrgyz Republic"], country: "キルギス", currency: "トゥイン", flagPeriod: "1992–2023", short: "キルギス", detail: "ソム導入時の1・10トゥイン券。" },
  { era: "1983", label: "1983", period: "紙券2ドル", mapYear: 1983, featureNames: ["Australia"], country: "オーストラリア", currency: "オーストラリア・ドル", flag: "/flags/australia.svg", flagAlt: "1983年当時のオーストラリア国旗", flagPeriod: "1954–現在", short: "豪州", detail: "Johnston–Stone署名の2ドル紙幣2点。" },
  { era: "1923", label: "1923", period: "銀証券", mapYear: 1923, featureNames: ["United States of America"], country: "アメリカ", officialName: "アメリカ合衆国", currency: "米ドル銀証券", currencyFamily: "united-states", currencyKey: "united-states-silver-certificate-1923", currencyOrder: 1, regimeLabel: "銀証券", flagPeriod: "1912–1959", short: "米国", detail: "Series of 1923の1ドル銀証券。" },
  { era: "1976", label: "1976", period: "独立200周年2ドル", mapYear: 1983, mapLegend: "1983年境界資料（収蔵紙幣は1976年）", featureNames: ["United States of America"], country: "アメリカ", officialName: "アメリカ合衆国", currency: "米ドル（Series 1976）", currencyFamily: "united-states", currencyKey: "united-states-federal-reserve-1976", currencyOrder: 2, regimeLabel: "連邦準備券・独立200周年", flagPeriod: "1960–現在", short: "米国", detail: "Series 1976の2ドル券3点。" },
  { era: "2009", label: "2009", period: "連邦準備券", mapYear: 2018, mapLegend: "2018年境界資料（収蔵紙幣は2009年）", featureNames: ["United States of America"], country: "アメリカ", officialName: "アメリカ合衆国", currency: "米ドル（Series 2009）", currencyFamily: "united-states", currencyKey: "united-states-federal-reserve-2009", currencyOrder: 3, regimeLabel: "現代の連邦準備券", flagPeriod: "1960–現在", short: "米国", detail: "Series 2009の1ドル券。" },
  { era: "1983", label: "1981–1988", period: "英国1ポンド券", mapYear: 1983, featureNames: ["United Kingdom"], country: "イギリス", officialName: "グレートブリテン及び北アイルランド連合王国", currency: "ポンド・スターリング", currencyKey: "united-kingdom-pound-1980s", flag: "/flags/united-kingdom.svg", flagAlt: "イギリス国旗", flagPeriod: "1801–現在", short: "英国", detail: "イングランド銀行とクライズデール銀行の1ポンド券を比較する1980年代の通貨期。" },
  { era: "1973", label: "1966–1973", period: "フォンデル5ギルダー", mapYear: 1983, mapLegend: "1983年境界資料（収蔵紙幣は1966・1973年）", featureNames: ["Netherlands"], country: "オランダ", officialName: "オランダ王国", currency: "オランダ・ギルダー", currencyKey: "netherlands-guilder-vondel", flag: "/flags/netherlands.svg", flagAlt: "オランダ国旗", flagPeriod: "1937–現在", short: "蘭国", detail: "フォンデルを描く1966年と1973年の5ギルダー券。" },
  { era: "1990", label: "1990", period: "ドラクロワ100フラン", mapYear: 1993, mapLegend: "1993年境界資料（収蔵紙幣は1990年）", featureNames: ["France"], country: "フランス共和国", officialName: "フランス共和国（第五共和政）", currency: "フランス・フラン", currencyFamily: "france", currencyKey: "france-franc-1990", currencyOrder: 5, flag: "/flags/france-1946.svg", flagAlt: "フランス国旗", flagPeriod: "1794–現在", short: "フランス", detail: "ドラクロワを描いた100フラン券が流通したユーロ移行前の時代。" },
  { era: "1985", label: "1966–2001", period: "戦後イタリア・リラ", mapYear: 1985, featureNames: ["Italy/Sardinia"], country: "イタリア", officialName: "イタリア共和国", currency: "イタリア・リラ", currencyKey: "italy-lira-postwar", flag: "/flags/italy.svg", flagAlt: "イタリア国旗", flagPeriod: "1946–現在", short: "伊国", detail: "アレトゥーサからモンテッソーリまでの7券種。" },
  { era: "1970", label: "1970", period: "ファリャ100ペセタ", mapYear: 1966, mapLegend: "1966年境界資料（収蔵紙幣は1970年）", featureNames: ["Spain"], country: "スペイン", officialName: "スペイン国", currency: "スペイン・ペセタ", currencyKey: "spain-peseta-1970", flag: "/flags/spain.svg", flagAlt: "1970年当時のスペイン国旗", flagPeriod: "1945–1977", short: "西国", detail: "マヌエル・デ・ファリャを描く1970年11月17日付100ペセタ券。" },
  { era: "1952", label: "1952", period: "肖像と風景10クローネ", mapYear: 1946, mapLegend: "1946年境界資料（収蔵紙幣は1952年）", featureNames: ["Denmark"], country: "デンマーク", officialName: "デンマーク王国", currency: "デンマーク・クローネ（肖像と風景系列）", currencyFamily: "denmark", currencyKey: "denmark-krone-1952", currencyOrder: 3, flag: "/flags/denmark.svg", flagAlt: "デンマーク国旗", flagPeriod: "19世紀–現在", short: "デンマーク", detail: "アンデルセンと風車を描く1952年発行の10クローネ券。" },
  { era: "2009", label: "2009", period: "橋と古代遺物50クローネ", mapYear: 2018, mapLegend: "2018年境界資料（収蔵紙幣は2009年）", featureNames: ["Denmark"], country: "デンマーク", officialName: "デンマーク王国", currency: "デンマーク・クローネ（橋系列）", currencyFamily: "denmark", currencyKey: "denmark-krone-2009", currencyOrder: 5, flag: "/flags/denmark.svg", flagAlt: "デンマーク国旗", flagPeriod: "19世紀–現在", short: "デンマーク", detail: "サリングスン橋と古代遺物を組み合わせた2009年の50クローネ券。" },
  { era: "1966", label: "1966–1968", period: "クローナ券と中央銀行300周年", mapYear: 1966, featureNames: ["Sweden"], country: "スウェーデン", officialName: "スウェーデン王国", currency: "スウェーデン・クローナ", currencyKey: "sweden-krona-1960s", flag: "/flags/sweden.svg", flagAlt: "スウェーデン国旗", flagPeriod: "1906–現在", short: "瑞典", detail: "1966年の5・10クローナ券と1968年の中央銀行300周年記念券。" }
];

const atlasCollectionScopes = new Map([
  ["venezuela-sovereign-bolivar", ["ve-2-2018", "ve-5-2018"]],
  ["venezuela-strong-bolivar", ["ve-20-2014", "ve-50-2018", "ve-2000-2016"]],
  ["チリ\u00001994\u0000チリ・ペソ", ["cl-1000-1994"]],
  ["yugoslavia-federal-dinar", ["sheet-yu-1993"]],
  ["ペルー\u00001987\u0000ペルー・インティ", ["pe-500-1987", "pe-10-1985", "pe-50-1986"]],
  ["brazil-new-cruzado", ["br-100-1989"]],
  ["austria-schilling", ["at-50-1986"]],
  ["フィンランド共和国\u00001986\u0000フィンランド・マルッカ", ["sheet-fi-10-1986"]],
  ["brazil-cruzeiro-1970", ["br-10-1974"]],
  ["argentina-peso-ley", ["ar-5-1974", "ar-5000-1977"]],
  ["argentina-peso-argentino", ["ar-10-1983-peso-argentino"]],
  ["argentina-austral", ["ar-1-1985", "ar-5-1985", "ar-10-1985"]],
  ["argentina-convertible-peso", ["ar-10-1992"]],
  ["turkey-e7-lira", ["sheet-tr-100-1983"]],
  ["turkey-e6-lira", ["sheet-tr-500"]],
  ["france-franc-1966", ["sheet-fr-10-1966", "sheet-fr-5-1966"]],
  ["france-new-franc-1965", ["sheet-fr-5-1965"]],
  ["france-franc-1946", []],
  ["ザール保護領\u00001947\u0000ザールマルク", ["sheet-saar-5-1947"]],
  ["hungary-1946", ["sheet-hu-1946", "hu-10000b-1946"]],
  ["france-franc-1943", ["sheet-fr-5-1943"]],
  ["brazil-cruzeiro-1942", ["br-5-1964"]],
  ["germany-reichsmark", []],
  ["germany-reichskreditkassenschein", ["de-1-1940"]],
  ["germany-rentenmark", []],
  ["germany-papiermark", ["de-2-1914", "de-50-1920", "de-1000-1922", "de-10000-1922", "de-20000-1923", "de-100000-1923", "de-2000000-1923", "de-5000000-1923", "de-10000000-1923", "de-20000000-1923", "de-50000000-1923", "de-100000000-1923", "de-500000000-1923", "de-1000000000-1923", "de-buer-1000000000-1923"]],
  ["austria-hungary-krone", ["at-1000-1922"]],
  ["brazil-milreis", []],
  ["austria-republic-krone", ["at-50-1919"]],
  ["germany-goldmark", ["de-50-1906"]],
  ["germany-deutsche-mark", []], ["germany-ddr-mark", []], ["germany-euro", []],
  ["denmark-krone-1914", []],
  ["denmark-krone-1936", ["sheet-dk-10-1936"]],
  ["denmark-krone-1972", ["sheet-dk-20-1972"]],
  ["philippines-japanese-occupation-peso", ["ph-1-1943", "ph-5-1943", "ph-10-1943", "ph-100-1944"]],
  ["philippines-republic-peso", []],
  ["japan-meiji-yen", ["jp-1-1885"]],
  ["japan-wartime-yen", ["jp-1-1943", "jp-5sen-1944", "jp-10sen-1944", "jp-50sen-1938", "jp-50sen-1945", "jp-50sen-1943", "jp-50sen-1944"]],
  ["japan-modern-yen", ["jp-50sen-1948", "jp-100-1946", "jp-100-1953", "jp-500-1969"]],
  ["japan-f-series", ["jp-10000-2024", "jp-5000-2024", "jp-1000-2024"]],
  ["roc-fabi", ["cn-10-1936"]],
  ["roc-federal-reserve-bank-yuan", ["cn-frbc-1fen-1938", "cn-frbc-5fen-1938", "cn-frbc-10fen-1938"]],
  ["roc-japanese-military-yen", ["cn-50sen-1937", "cn-50sen-1939", "cn-5-military-1938", "cn-10-military-1938"]],
  ["manchukuo-yuan", ["manchukuo-50fen-1941"]],
  ["roc-new-taiwan-dollar", []],
  ["myanmar-japanese-occupation-rupee", ["mm-1-1942", "mm-5-1942", "mm-10-occupation", "mm-100-1944"]],
  ["myanmar-kyat", []],
  ["malaya-japanese-occupation-dollar", ["my-1-occupation", "my-5-occupation", "my-10-occupation"]],
  ["malaysia-ringgit", []],
  ["ブルガリア\u00001951\u0000第2レフ", ["bg-25-1951", "bg-200-1951"]],
  ["yugoslavia-sfr-dinar", ["yu-10-1981", "yu-20-1981", "yu-50-1981"]],
  ["ポーランド\u00001988\u0000第3ズウォティ", ["pl-50-1988", "pl-100-1988"]],
  ["romania-old-leu", ["ro-500-1991"]], ["romania-new-leu", ["ro-1-2005"]],
  ["ukraine-hryvnia", ["ua-1-1992", "ua-2-1992"]],
  ["belarus-first-ruble", ["by-100-1992"]],
  ["belarus-second-ruble", ["by-50-2000", "by-100-2000", "by-500-2000", "by-1000-2000"]],
  ["mongolia-socialist-tugrik", ["mn-10-1981", "mn-20-1981", "mn-50-1981"]],
  ["mongolia-democratic-tugrik", ["mn-010-1993", "mn-020-1993", "mn-1-1993", "mn-5-1993", "mn-10-1993", "mn-20-1993"]],
  ["hong-kong-colonial-dollar", ["hk-5-1975", "hk-10-1992"]],
  ["hong-kong-sar-dollar", []],
  ["朝鮮民主主義人民共和国\u00002018\u0000第3ウォン", ["kp-50-2018-commemorative", "kp-200-2018-commemorative", "kp-500-2018-commemorative", "kp-1000-2018-commemorative", "kp-2000-2018-commemorative", "kp-5000-2017-kim-jong-suk", "kp-5000-2019-china-relations"]],
  ["モルドバ\u00002010\u0000モルドバ・レウ", ["md-1-2010"]],
  ["ケニア\u00002010\u0000ケニア・シリング", ["ke-50-2010"]]
  ,["ホンジュラス\u00002010\u0000レンピラ", ["hn-1-2010"]]
  ,["ukraine-ssr", []]
  ,["russia-soviet-ruble", ["su-1-1961", "su-3-1961", "su-5-1961"]]
  ,["transnistria-ruble-1994", ["pmr-1-1994", "pmr-5-1994", "pmr-10-1994"]]
  ,["ソマリア\u00001991\u0000ソマリア・シリング", ["so-50-1991"]]
  ,["ブルンジ\u00002011\u0000ブルンジ・フラン", ["bi-100-2011"]]
  ,["アンゴラ\u00002012\u0000クワンザ", ["ao-5-2012", "ao-10-2012"]]
  ,["ギニアビサウ\u00001990\u0000ペソ", ["gw-50-1990", "gw-100-1990"]]
  ,["エリトリア\u00001997\u0000ナクファ", ["er-10-1997"]]
  ,["タジキスタン\u00001994\u0000タジク・ルーブル／ディラム", ["tj-1-1994", "tj-10-1994", "tj-100-1994", "tj-5diram-1999"]]
  ,["トルクメニスタン\u00002017\u0000マナト", ["tm-1-2017"]]
  ,["カナダ\u00001986\u0000カナダ・ドル", ["ca-5-1986"]]
  ,["メキシコ\u00001970\u0000ペソ", ["mx-1-1970"]]
  ,["russia-federation-ruble-1997", ["ru-10-1997"]]
  ,["transnistria-ruble-2007", ["pmr-1-2007"]]
  ,["シリア\u00002009\u0000シリア・ポンド", ["sy-50-2009"]]
  ,["レバノン\u00001983\u0000レバノン・ポンド", ["lb-25-1983"]]
  ,["バーレーン\u00001973\u0000バーレーン・ディナール", ["bh-1-1973"]]
  ,["南スーダン\u00002011\u0000南スーダン・ポンド", ["ss-10-2011"]]
  ,["ギニア\u00001960\u0000ギニア・フラン", ["gn-100-1960"]]
  ,["ガイアナ\u00002016\u0000ガイアナ・ドル", ["gy-50-2016"]]
  ,["マラウイ\u00002016\u0000マラウイ・クワチャ", ["mw-20-2016", "mw-50-2016"]]
  ,["エジプト\u00002002\u0000エジプト・ポンド（ピアストル券）", ["eg-25pt-2002", "eg-25pt-2008", "eg-50pt-2017"]]
  ,["南アフリカ共和国\u00002012\u0000ランド", ["za-100-2012"]]
  ,["エリトリア\u00001997\u0000ナクファ", ["er-1-1997", "er-10-1997"]]
  ,["カザフスタン\u00002006\u0000テンゲ", ["kz-200-2006"]]
  ,["ウズベキスタン\u00001994\u0000スム", ["uz-5-1994", "uz-100-1994", "uz-500-1999"]]
  ,["croatia-dinar", ["hr-10-1991", "hr-200-1991", "hr-50000-1993", "hr-100000-1993"]]
  ,["north-macedonia-denar-1992", ["mk-10-1992"]]
  ,["north-macedonia-denar-2018", ["mk-10-2018"]]
  ,["キルギス\u00001993\u0000トゥイン", ["kg-1tyiyn-1993", "kg-10tyiyn-1993"]]
  ,["オーストラリア\u00001983\u0000オーストラリア・ドル", ["au-2-1983"]]
  ,["united-states-silver-certificate-1923", ["us-1-1923-silver"]]
  ,["united-states-federal-reserve-1976", ["us-2-1976"]]
  ,["united-states-federal-reserve-2009", ["us-1-2009"]]
  ,["united-kingdom-pound-1980s", ["gb-sct-1-1982", "gb-boe-1-1981"]]
  ,["netherlands-guilder-vondel", ["nl-5-1966", "nl-5-1973"]]
  ,["france-franc-1990", ["fr-100-1990"]]
  ,["italy-lira-postwar", ["it-500-1966", "it-1000-verdi-1969", "it-2000-1973", "it-1000-marco-polo-1982", "it-5000-1985", "it-10000-1984", "it-1000-montessori-1990"]]
  ,["spain-peseta-1970", ["es-100-1970"]]
  ,["denmark-krone-1952", ["dk-10-1952"]]
  ,["denmark-krone-2009", ["dk-50-2009"]]
  ,["sweden-krona-1960s", ["se-5-1966", "se-10-1966", "se-10-1968-commemorative"]]
]);
const atlasRegionOverrides = new Map([
  ["オーストリア共和国", "中央ヨーロッパ"],
  ["オーストリア＝ハンガリー帝国", "中央ヨーロッパ"],
  ["ドイツ帝国", "中央ヨーロッパ"],
  ["ヴァイマル共和国", "中央ヨーロッパ"],
  ["ナチス・ドイツ", "中央ヨーロッパ"],
  ["ドイツ民主共和国", "中央ヨーロッパ"],
  ["ドイツ連邦共和国", "中央ヨーロッパ"],
  ["ドイツ連邦共和国（ユーロ）", "中央ヨーロッパ"],
  ["フィンランド共和国", "北ヨーロッパ"],
  ["フランス共和国", "西ヨーロッパ"],
  ["トルコ共和国", "中東アジア"],
  ["ブルガリア", "バルカン半島"],
  ["ユーゴスラビア社会主義連邦共和国", "バルカン半島"],
  ["ユーゴスラビア連邦共和国", "バルカン半島"],
  ["ポーランド", "東ヨーロッパ"],
  ["ルーマニア", "東ヨーロッパ"],
  ["ベラルーシ", "東ヨーロッパ"],
  ["モルドバ", "東ヨーロッパ"],
  ["ウクライナ", "東ヨーロッパ"],
  ["ウクライナSSR", "東ヨーロッパ"],
  ["ソビエト連邦", "ソ連圏"],
  ["モンゴル", "東アジア"],
  ["香港", "東アジア"],
  ["朝鮮民主主義人民共和国", "東アジア"],
  ["カザフスタン", "中央アジア"],
  ["キルギス", "中央アジア"],
  ["タジキスタン", "中央アジア"],
  ["トルクメニスタン", "中央アジア"],
  ["ウズベキスタン", "中央アジア"],
  ["アフガニスタン", "中央アジア"],
  ["アルメニア", "中央アジア"],
  ["アゼルバイジャン", "中央アジア"],
  ["ジョージア", "中央アジア"]
]);
const atlasRegionViews = new Map([
  ["北アメリカ", [-168, 12, -52, 74]],
  ["中央アメリカ", [-118, 6, -59, 33]],
  ["南アメリカ", [-82, -56, -34, 14]],
  ["オセアニア", [108, -49, 180, 3]],
  ["東アジア", [94, 14, 151, 55]],
  ["東南アジア", [89, -12, 145, 30]],
  ["中央アジア", [45, 29, 91, 56]],
  ["中東アジア", [24, 12, 61, 43]],
  ["北ヨーロッパ", [-13, 53, 33, 72]],
  ["西ヨーロッパ", [-12, 41, 13, 60]],
  ["中央ヨーロッパ", [3, 43, 25, 57]],
  ["東ヨーロッパ", [19, 39, 61, 72]],
  ["イベリア半島", [-11, 35, 5, 45]],
  ["バルカン半島", [12, 34, 31, 48]],
  ["ロシア構成国", [19, 40, 180, 82]],
  ["ソ連圏", [19, 35, 180, 82]],
  ["アフリカ", [-20, -36, 55, 38]]
]);
const centralAsiaMapFeatureNames = new Set(["Afghanistan", "Armenia", "Azerbaijan", "Georgia", "Kazakhstan", "Kyrgyz Republic", "Tajikistan", "Turkmenistan", "Uzbekistan"]);
const europeanAtlasRegions = new Set(["北ヨーロッパ", "西ヨーロッパ", "中央ヨーロッパ", "東ヨーロッパ", "イベリア半島", "バルカン半島"]);
const atlasTimelineEras = new Set(["1885", "1914", "1919", "1920", "1923", "1936", "1938", "1940", "1941", "1943", "1946", "1947", "1948", "1951", "1952", "1960", "1961", "1964", "1965", "1966", "1970", "1972", "1973", "1974", "1975", "1976", "1981", "1983", "1985", "1986", "1987", "1988", "1989", "1990", "1991", "1992", "1993", "1994", "1997", "2000", "2002", "2005", "2006", "2007", "2009", "2010", "2011", "2012", "2014", "2016", "2017", "2018", "2024"]);
const historicalMapCache = new Map();
const historicalBoundaryFeatures = new Map([
  ["manchukuo", {
    type: "Feature",
    properties: { NAME: "Manchukuo (approximate)", BORDERPRECISION: 1 },
    geometry: { type: "Polygon", coordinates: [[[119.2, 41.2], [120.3, 40.3], [122.1, 39.8], [124, 40.2], [126, 40], [128, 41.4], [130.6, 42.3], [131.1, 43.4], [131.5, 44.9], [134.8, 48], [132, 48.9], [130.8, 51], [125.8, 53], [120.2, 52], [117.5, 47], [119, 44], [119.2, 41.2]]] }
  }]
]);
let historicalMapRequest = 0;
let historicalMapExitPromise = null;
const historicalMapExitDuration = 160;
const mapViewport = { width: 1000, height: 480, minScale: 1, maxScale: 18 };
let mapBaseCamera = { x: 0, y: 0, scale: 1 };
let mapCamera = { ...mapBaseCamera };
const mapPointers = new Map();
let mapGestureDistance = 0;
let mapGestureMoved = false;
let suppressNextMapClick = false;
let mapClickSuppressionTimer = 0;
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]);
}

function hashColor(value) {
  let hash = 0;
  for (const character of String(value)) hash = ((hash << 5) - hash + character.charCodeAt(0)) | 0;
  return palette[Math.abs(hash) % palette.length];
}

async function refresh() {
  const rules = import("./achievements.mjs").catch(() => null);
  const response = await fetch("data/collection.json", { cache: "no-store" });
  if (!response.ok) throw new Error("収蔵資料を読み込めませんでした。");
  const database = await response.json();
  try {
    const module = await rules;
    appState.achievementExhibits = module ? module.summarizeThemes(database).exhibits : null;
  } catch {
    appState.achievementExhibits = null;
  }
  database.items = database.items.filter(museumOwns);
  appState.database = database;
  renderArchiveSource();

}

function renderArchiveSource() {
  const source = appState.database.sourceSnapshot || {};
  const ribbon = $("#sourceRibbon");
  if (source.countryCount) {
    ribbon.hidden = false;
    const photoRegistration = Number(source.photoRegistrationCount) > 0 ? ` · 写真照合${source.photoRegistrationCount}件` : "";
    ribbon.innerHTML = `<span><b>Notion同期スナップショット</b> ${escapeHtml(source.importedAt || "")}</span><span>${source.countryCount}か国・地域の索引 · 詳細${source.detailedNotionCount || 0}件 · 一覧表${source.sheetCount || 0}件${photoRegistration}</span>`;
  } else {
    ribbon.hidden = true;
  }
}

function switchView(view, { syncUrl = true } = {}) {
  if (!appState.database) return;
  if (syncUrl && view === "history" && appState.view !== "history") {
    museum.returnView = appState.view;
    museum.returnNoteId = new URLSearchParams(location.search).get("note") || "";
  }
  appState.view = view;
  $(".global-search").hidden = view !== "collection";
  document.body.classList.toggle("printing-catalogue", view === "catalogue");
  $$(".view").forEach((element) => {
    const active = element.dataset.view === view;
    element.classList.toggle("is-active", active);
    if (active) {
      const footer = $(".app-footer");
      if (footer) element.append(footer);
    }
  });
  const navView = ["compare", "catalogue"].includes(view) ? "collection" : view;
  $$(".nav-item").forEach((element) => {
    const active = element.dataset.viewTarget === navView;
    element.classList.toggle("is-active", active);
    if (active) element.setAttribute("aria-current", "page"); else element.removeAttribute("aria-current");
  });
  $("#viewEyebrow").textContent = viewMeta[view][0];
  $("#viewTitle").textContent = viewMeta[view][1];
  if (view === "collection") {
    renderCollection();
  }
  if (view === "history") renderMuseumHistory();
  museumViewReady("exhibits", renderMuseumExhibits);
  museumViewReady("directory", renderMuseumDirectory);
  museumViewReady("compare", renderMuseumCompare);
  museumViewReady("catalogue", renderMuseumCatalogue);
  if (syncUrl) writeArchiveRoute();
  if (view === "dashboard") renderDashboard();
  window.scrollTo({ top: 0, behavior: "instant" });
}

function selectedAtlasEntry() {
  return atlasEntryFromSelection(appState.atlasEra, appState.atlasCountry, appState.atlasCurrency);
}

function atlasCountryName(entry) {
  return entry?.officialName || entry?.country || "";
}

function atlasPickerCountryName(entry) {
  if (!entry) return "";
  return entry.country === "ドイツ連邦共和国（ユーロ）" ? "ドイツ連邦共和国" : entry.country;
}

function atlasPickerKey(entry) {
  return entry.currencyKey || `${entry.country}\u0000${entry.currency}`;
}

function atlasScopeKey(entry) {
  return entry.currencyKey || legacyAtlasScopeKey(entry);
}

function legacyAtlasScopeKey(entry) {
  return `${entry.country}\u0000${entry.era}\u0000${entry.currency}`;
}

// Only index the visible collection. Replacing the snapshot invalidates all lookups together.
let collectionIndex;
function collectionLookup() {
  const database = appState.database;
  const { items } = database;
  if (collectionIndex?.database === database && collectionIndex.items === items &&
      collectionIndex.size === items.length) return collectionIndex;
  const byId = new Map();
  const regions = new Map();
  const indexedRegions = new Map();
  items.forEach((item, position) => {
    byId.set(item.id, { item, position });
    if (!regions.has(item.country)) regions.set(item.country, item.region);
  });
  for (const { country, region } of database.collectionIndex || []) {
    if (!indexedRegions.has(country)) indexedRegions.set(country, region);
  }
  collectionIndex = { database, items, size: items.length, byId, regions, indexedRegions, scopes: new Map() };
  return collectionIndex;
}

function museumItem(id) {
  return collectionLookup().byId.get(id)?.item;
}

function itemsInCollectionOrder(ids) {
  const { byId } = collectionLookup();
  return Array.from(new Set(ids), id => byId.get(id)).filter(Boolean)
    .sort((a, b) => a.position - b.position).map(row => row.item);
}

function atlasCollectionItems(entry) {
  const key = atlasScopeKey(entry);
  const { scopes } = collectionLookup();
  if (!scopes.has(key)) scopes.set(key, itemsInCollectionOrder(atlasCollectionScopes.get(key)));
  return scopes.get(key);
}

function atlasCollectionCount(entry) {
  return atlasCollectionItems(entry).length;
}

const latestByFeature = new Map();
for (const entry of [...historicalAtlas].sort((left, right) =>
  Number(right.era) - Number(left.era) || Number(right.currencyOrder || 0) - Number(left.currencyOrder || 0))) {
  for (const name of entry.featureNames || []) {
    if (!latestByFeature.has(name)) latestByFeature.set(name, entry);
  }
}

function latestAtlasEntryForFeatureName(featureName) {
  return latestByFeature.get(featureName) || null;
}

function atlasEntryFromSelection(era, country, currency) {
  if (currency) {
    const currencyEntry = historicalAtlas.find((entry) => entry.currencyKey === currency);
    if (currencyEntry) return currencyEntry;
  }
  return historicalAtlas.find((entry) => entry.era === era && entry.country === country);
}

function setAtlasEntry(entry) {
  appState.atlasEra = entry.era;
  appState.atlasRegion = atlasRegion(entry);
  appState.atlasCountry = entry.country;
  appState.atlasCurrency = entry.currencyKey || "";
}

function setAtlasRegion(era, region) {
  appState.atlasEra = era;
  appState.atlasRegion = region;
  appState.atlasCountry = "";
  appState.atlasCurrency = "";
}

function restoreAtlasSelection() {
  const params = new URLSearchParams(window.location.search);
  const hasUrlSelection = atlasParamKeys.some((key) => params.has(key));
  let saved = null;
  if (!hasUrlSelection) {
    try { saved = JSON.parse(window.localStorage.getItem(atlasStateStorageKey) || "null"); } catch { saved = null; }
  }
  const requested = hasUrlSelection ? {
    era: params.get("era") || "",
    region: params.get("region") || "",
    country: params.get("country") || "",
    currency: params.get("currency") || ""
  } : saved;
  const requestedEntry = atlasEntryFromSelection(requested?.era, requested?.country, requested?.currency);
  if (requestedEntry) {
    setAtlasEntry(requestedEntry);
    return;
  }
  const regions = historicalAtlas.filter((entry) => entry.era === requested?.era).map(atlasRegion);
  if (regions.length) {
    setAtlasRegion(requested.era, regions.includes(requested.region) ? requested.region : regions[0]);
    return;
  }
  const latestEntry = historicalAtlas
    .filter((entry) => atlasTimelineEras.has(entry.era))
    .sort((left, right) => Number(right.era) - Number(left.era))[0];
  if (latestEntry) setAtlasEntry(latestEntry);
}

function atlasSelection() {
  return {
    era: appState.atlasEra,
    region: appState.atlasRegion,
    country: appState.atlasCountry,
    currency: appState.atlasCurrency
  };
}

function atlasSelectionUrl() {
  const url = new URL(location.pathname, location.origin);
  Object.entries(atlasSelection()).forEach(([key, value]) => value ? url.searchParams.set(key, value) : url.searchParams.delete(key));
  return url;
}

function persistAtlasSelection() {
  try { window.localStorage.setItem(atlasStateStorageKey, JSON.stringify(atlasSelection())); } catch { /* Storage may be unavailable. */ }
  writeArchiveRoute();
}

function selectAtlasEntry(entry, { revealMap = false } = {}) {
  if (!entry) return;
  appState.lineageOrigin = null;
  setAtlasEntry(entry);
  persistAtlasSelection();
  renderDashboard();
  if (revealMap) {
    $(".world-map").focus({ preventScroll: true });
    $(".world-map-wrap").scrollIntoView({ block: "center", behavior: "instant" });
  } else if (mobileAtlasLayout.matches && !$("#atlasRelations").hidden) {
    $(".world-map-wrap").scrollIntoView({ block: "nearest" });
  }
}

function selectAtlasRegion(era, region) {
  setAtlasRegion(era, region);
  persistAtlasSelection();
  renderDashboard();
}

function centerActiveEra(behavior = "smooth") {
  const eraList = $("#eraList");
  const activeEra = $(".era-button.is-active", eraList);
  if (!activeEra || !eraList.clientWidth) return;
  eraList.scrollTo({ left: activeEra.offsetLeft - (eraList.clientWidth - activeEra.offsetWidth) / 2, behavior });
}

function syncHorizontalPicker(target) {
  if (!target) return;
  const maxScroll = Math.max(0, target.scrollWidth - target.clientWidth);
  $$(`[data-scroll-target="${target.id}"]`).forEach((button) => {
    button.disabled = button.dataset.scrollDirection === "-1" ? target.scrollLeft <= 1 : target.scrollLeft >= maxScroll - 1;
  });
}

function syncHorizontalPickers() {
  syncHorizontalPicker($("#countrySymbols"));
}

const atlasFlagSymbolByCountry = new Map([
  ["フィリピン", "ph"], ["日本", "jp"], ["中華民国", "tw"], ["ミャンマー", "mm"],
  ["マレーシア", "my"], ["ブルガリア", "bg"], ["ポーランド", "pl"], ["ルーマニア", "ro"],
  ["ウクライナ", "ua"], ["ベラルーシ", "by"], ["モンゴル", "mn"], ["香港", "hk"],
  ["朝鮮民主主義人民共和国", "kp"], ["モルドバ", "md"], ["デンマーク", "dk"],
  ["ホンジュラス", "hn"], ["ソマリア", "so"], ["ブルンジ", "bi"], ["アンゴラ", "ao"],
  ["ギニアビサウ", "gw"], ["エリトリア", "er"], ["タジキスタン", "tj"], ["トルクメニスタン", "tm"], ["カナダ", "ca"]
  ,["メキシコ", "mx"], ["ロシア連邦", "ru"], ["シリア", "sy"], ["レバノン", "lb"], ["バーレーン", "bh"]
  ,["南スーダン", "ss"], ["ギニア", "gn"], ["ガイアナ", "gy"], ["マラウイ", "mw"], ["エジプト", "eg"]
  ,["南アフリカ共和国", "za"], ["カザフスタン", "kz"], ["ウズベキスタン", "uz"], ["クロアチア", "hr"]
  ,["北マケドニア", "mk"], ["キルギス", "kg"], ["アメリカ", "us"]
]);

function atlasFlagMarkup(entry) {
  if (entry.flag) return `<img src="${entry.flag.replace(/^\//, "")}" alt="${escapeHtml(entry.flagAlt || `${atlasCountryName(entry)}の旗`)}">`;
  const symbol = atlasFlagSymbolByCountry.get(entry.country);
  if (symbol) return `<svg class="country-flag-svg" viewBox="0 0 60 40" role="img" aria-label="${escapeHtml(entry.flagAlt || `${atlasCountryName(entry)}の旗`)}"><use href="flags/country-flags.svg#flag-${symbol}"></use></svg>`;
  return `<span class="country-flag-label" aria-label="${escapeHtml(`${atlasCountryName(entry)}の旗資料を確認中`)}">${escapeHtml(entry.short || entry.country).slice(0, 3)}</span>`;
}

function atlasRegion(entry) {
  if (!entry) return "";
  const { indexedRegions, regions } = collectionLookup();
  return atlasRegionOverrides.get(entry.country) || indexedRegions.get(entry.country) || regions.get(entry.country) || "その他";
}

function placeAtlasMap() {
  const map = $(".world-map-wrap");
  const action = $("#viewCountryCollection");
  if (mobileAtlasLayout.matches) {
    $(".atlas-heading").before(map);
    map.after(action, $("#atlasRelations"));
  } else {
    $(".atlas-stage").append(map);
    $("#mapFacts").after(action);
    $(".country-picker").after($("#atlasRelations"));
  }
}

// These paths compare issuing authorities across countries. Currency families stay
// independent, and a shared predecessor keeps just one collection scope.
const atlasPredecessors = new Map([
  ["ハンガリー", ["austria-hungary-krone"]],
  ["オーストリア共和国", ["austria-hungary-krone"]],
  ["クロアチア", ["yugoslavia-sfr-dinar"]],
  ["北マケドニア", ["yugoslavia-sfr-dinar"]],
  ["ユーゴスラビア連邦共和国", ["yugoslavia-sfr-dinar"]],
  ["ウクライナ", ["ukraine-ssr"]],
  ...["ロシア連邦", "ベラルーシ", "モルドバ", "カザフスタン", "キルギス",
    "タジキスタン", "トルクメニスタン", "ウズベキスタン"].map(country => [country, ["russia-soviet-ruble"]])
]);

function atlasRelations(entry) {
  if (!entry) return [];
  const previous = (atlasPredecessors.get(entry.country) || [])
    .map(key => historicalAtlas.find(item => item.currencyKey === key)).filter(Boolean);
  const groups = [];
  if (previous.length) groups.push(["前身国・旧体制", previous]);
  // Membership is simultaneous, not a second chronological step.
  const unionKeys = new Set([entry, ...previous].map(item => item.memberOf).filter(Boolean));
  const unions = historicalAtlas.filter(item => unionKeys.has(item.currencyKey));
  if (unions.length) groups.push(["当時の連邦", unions]);
  const members = historicalAtlas.filter(item => item.memberOf && item.memberOf === entry.currencyKey);
  if (members.length) groups.push(["当時の構成共和国", members]);
  const earlierKeys = new Set([entry, ...members].map(item => item.currencyKey).filter(Boolean));
  const next = historicalAtlas.filter(item =>
    atlasPredecessors.get(item.country)?.some(key => earlierKeys.has(key)));
  if (next.length) groups.push(["後継国・独立後", next]);
  return groups;
}

function renderAtlasRelations(container, entry, collection = false) {
  const groups = atlasRelations(entry);
  container.hidden = !groups.length;
  container.dataset.origin = historicalAtlas.indexOf(entry);
  container.innerHTML = groups.map(([title, entries]) => {
    const origin = appState.lineageOrigin;
    const ordered = entries.includes(origin) ? [origin, ...entries.filter(item => item !== origin)] : entries;
    const choices = ordered.map(item => {
      const count = atlasCollectionCount(item);
      const action = collection && count ? "collection" : "map";
      const name = atlasPickerCountryName(item);
      const caption = action === "collection" ? `${item.label} · ${count}件を見る` :
        `${item.mapYear}年の地図${collection ? "" : " · " + count + "件収蔵"}`;
      return `<button type="button" data-related-${action}="${historicalAtlas.indexOf(item)}">
        <span class="country-flag">${atlasFlagMarkup(item)}</span>
        <span><strong>${escapeHtml(name)}</strong><small>${escapeHtml(caption)}</small></span>
      </button>`;
    });
    const extra = choices.length > 2
      ? `<details><summary>ほかの国・時期（${choices.length - 2}）</summary><div>${choices.slice(2).join("")}</div></details>`
      : "";
    return `<div class="lineage-group" role="group" aria-label="${title}"><h5>${title}</h5><div>${choices.slice(0, 2).join("")}${extra}</div></div>`;
  }).join("");
  const link = treeLink(entry);
  if (link) {
    container.hidden = false;
    container.insertAdjacentHTML("beforeend", link);
  }
  if (groups.length && collection) {
    container.insertAdjacentHTML("beforeend", `<button type="button" class="museum-link" data-related-map="${historicalAtlas.indexOf(entry)}">${escapeHtml(atlasPickerCountryName(entry))}の地図を見る →</button>`);
  }
}

function showAtlasCollection(entry) {
  if (!entry || !atlasCollectionCount(entry)) return;
  appState.search = "";
  appState.limit = pageSize;
  appState.collectionAtlasEntry = entry;
  appState.filters = emptyCollectionFilters();
  $("#globalSearch").value = "";
  $("#collectionFilterPanel").open = false;
  switchView("collection");
}

function renderCurrencyChronology(entry) {
  const chronology = $("#currencyChronology");
  const list = $("#currencyChronologyList");
  if (!entry?.currencyFamily) {
    chronology.hidden = true;
    list.replaceChildren();
    return;
  }
  const entries = historicalAtlas
    .filter((item) => item.currencyFamily === entry.currencyFamily)
    .sort((a, b) => a.currencyOrder - b.currencyOrder);
  const familyName = entry.short || atlasCountryName(entry);
  list.setAttribute("aria-label", `${familyName}の紙幣・通貨期`);
  chronology.hidden = false;
  list.innerHTML = entries.map((item) => {
    const active = item.currencyKey === entry.currencyKey;
    return `<button type="button" role="option" aria-selected="${active}" class="currency-era${active ? " is-active" : ""}" data-atlas-currency="${escapeHtml(item.currencyKey)}">
      <i aria-hidden="true"></i><span class="currency-era-years">${escapeHtml(item.label)}</span>
      <strong>${escapeHtml(item.period)}</strong><small>${escapeHtml(item.regimeLabel || atlasCountryName(item))}</small>
    </button>`;
  }).join("");
  requestAnimationFrame(() => {
    const active = $(".currency-era.is-active", list);
    if (!active) return;
    // Keep the selected period visible within its list without moving the map offscreen.
    const row = active.getBoundingClientRect();
    const panel = list.getBoundingClientRect();
    if (row.top < panel.top) list.scrollTop += row.top - panel.top;
    else if (row.bottom > panel.bottom) list.scrollTop += row.bottom - panel.bottom;
  });
}

// Each scoped accession belongs to a single historical currency period.
const atlasEntryByNote = new Map();
for (const entry of historicalAtlas) {
  for (const id of atlasCollectionScopes.get(atlasScopeKey(entry)) || []) atlasEntryByNote.set(id, entry);
}

function archivePlates(items) {
  return items.filter(item => item.type === "banknote" &&
    (museumPublicImage(item, "front") || museumPublicImage(item, "back")));
}

// Initialise once so map changes, resizing and returning from a detail keep the same plate.
function initArchivePlates({ selectPlateIndex, anotherPlateIndex }) {
  const notes = archivePlates(appState.database.items);
  const panel = $("#archivePlates");
  const button = $("#plateNote");
  const art = $("#plateArt");
  let index = selectPlateIndex(notes);

  function display(next) {
    panel.hidden = !notes.length;
    if (panel.hidden) return;
    index = (next + notes.length) % notes.length;
    const note = notes[index];
    $("#plateDetails").dataset.museumNote = note.id;
    const entry = atlasEntryByNote.get(note.id);
    button.onclick = () => entry ? selectAtlasEntry(entry, { revealMap: true }) : openPublicNote(note);
    $("#plateCaption").innerHTML = `<span>${publicNoteCountryMarkup(note)} · ${escapeHtml(note.year || "年代不明")}</span>
      <strong>${escapeHtml(note.title)}</strong> <span id="plateDestination">${entry ? "地図へ" : "詳細へ"}</span>`;
    art.innerHTML = Array.from({ length: Math.min(3, notes.length) }, (_, offset) => {
      const item = notes[(index + offset) % notes.length];
      return museumImage(item, museumPublicImage(item, "front") ? "front" : "back");
    }).join("");
    for (const control of panel.querySelectorAll(".plate-arrow, #plateShuffle")) control.hidden = notes.length < 2;
  }

  art.addEventListener("error", event => {
    if (event.target !== art.firstElementChild) {
      event.target.remove();
      return;
    }
    notes.splice(index, 1);
    display(index);
  }, true);
  $("#platePrevious").onclick = () => display(index - 1);
  $("#plateNext").onclick = () => display(index + 1);
  $("#plateShuffle").onclick = () => display(anotherPlateIndex(notes.length, index));
  display(index);
}

const pickerEras = Array.from(new Map(historicalAtlas
  .filter(entry => atlasTimelineEras.has(entry.era))
  .map(entry => [entry.era, entry])).values()).sort((a, b) => Number(a.era) - Number(b.era));

function renderDashboard() {
  $("#heroSpecimenCount").textContent = String(appState.database.items.length).padStart(2, "0");
  const eras = pickerEras;
  const selectedEraIndex = eras.findIndex((entry) => entry.era === appState.atlasEra);
  const eraList = $("#eraList");
  if (!eraList.childElementCount) {
    eraList.innerHTML = `<div class="era-timeline" style="--era-count:${eras.length}"><div class="era-track" aria-hidden="true"><span style="width:${eras.length > 1 ? selectedEraIndex / (eras.length - 1) * 100 : 0}%"></span></div>${eras.map((entry, index) => `<button type="button" role="option" aria-selected="${entry.era === appState.atlasEra}" class="era-button${entry.era === appState.atlasEra ? " is-active" : ""}" data-atlas-era="${entry.era}" style="--era-index:${index}"><i aria-hidden="true"></i><strong>${entry.era}</strong><span>${entry.eraPeriod || entry.period}</span></button>`).join("")}</div>`;
  } else {
    const active = $(".era-button.is-active", eraList);
    const next = $$(".era-button", eraList)[selectedEraIndex];
    if (active !== next) {
      active?.classList.remove("is-active");
      active?.setAttribute("aria-selected", "false");
      next?.classList.add("is-active");
      next?.setAttribute("aria-selected", "true");
      $(".era-track span", eraList).style.width = (selectedEraIndex / (eras.length - 1) * 100) + "%";
    }
  }
  requestAnimationFrame(() => requestAnimationFrame(() => {
    centerActiveEra();
    syncHorizontalPickers();
  }));
  const eraEntries = historicalAtlas.filter((entry) => entry.era === appState.atlasEra);
  $("#eraPickerValue").textContent = appState.atlasEra || "選択";
  $("#eraPickerSummary").textContent = `${eras.length}年代から選択`;
  $("#eraPickerTrigger").setAttribute("aria-label", `年代を選ぶ。現在は${appState.atlasEra || "未選択"}`);
  const entriesByRegion = new Map();
  for (const entry of eraEntries) {
    const region = atlasRegion(entry);
    if (!entriesByRegion.has(region)) entriesByRegion.set(region, new Map());
    entriesByRegion.get(region).set(atlasPickerKey(entry), entry);
  }
  if (appState.atlasRegion && !entriesByRegion.has(appState.atlasRegion)) {
    setAtlasRegion(appState.atlasEra, "");
  }
  $("#regionSymbols").innerHTML = Array.from(entriesByRegion, ([region, entries]) => {
    const active = region === appState.atlasRegion;
    return `<button type="button" role="option" aria-selected="${active}" class="region-symbol${active ? " is-active" : ""}" data-atlas-region="${escapeHtml(region)}"><strong>${escapeHtml(region)}</strong><small>${entries.size}件の国名・通貨</small></button>`;
  }).join("");
  $("#regionPickerValue").textContent = appState.atlasRegion || "選択";
  $("#regionPickerSummary").textContent = `${entriesByRegion.size}地域から選択`;
  $("#regionPickerTrigger").setAttribute("aria-label", `地域を選ぶ。現在は${appState.atlasRegion || "未選択"}`);
  const countries = Array.from(entriesByRegion.get(appState.atlasRegion)?.values() || []);
  $("#countrySymbols").innerHTML = appState.atlasRegion ? countries.map((entry) => {
    const count = atlasCollectionCount(entry);
    const active = entry.currencyKey ? entry.currencyKey === appState.atlasCurrency : entry.country === appState.atlasCountry;
    const displayName = atlasPickerCountryName(entry);
    const wideName = displayName.length > 12;
    const entryIndex = historicalAtlas.indexOf(entry);
    return `<button type="button" role="option" aria-selected="${active}" aria-label="${escapeHtml(`${displayName} ${entry.label || entry.flagPeriod}`)}" class="country-symbol${wideName ? " has-wide-name" : ""}${active ? " is-active" : ""}" data-atlas-entry-index="${entryIndex}"><span class="country-flag">${atlasFlagMarkup(entry)}</span><span><strong>${escapeHtml(displayName)}</strong><small>${escapeHtml(entry.label || entry.flagPeriod)} · ${count}件収蔵</small></span></button>`;
  }).join("") : `<span class="picker-guidance">先に地域を選択してください</span>`;
  const selectedEntry = selectedAtlasEntry();
  renderAtlasRelations($("#atlasRelations"), selectedEntry);
  const activeCountry = $("#countrySymbols .is-active");
  if (activeCountry) {
    const strip = $("#countrySymbols");
    strip.scrollLeft += activeCountry.getBoundingClientRect().left - strip.getBoundingClientRect().left;
  }
  $("#atlasNextStep").textContent = selectedEntry
    ? ""
    : appState.atlasRegion
      ? `次は「03 国名」から選択してください。地図上の国から直接選ぶこともできます。`
      : `次は「02 地域」を選択してください。`;
  renderAtlasMap();
}

function equalEarthPoint(coordinate) {
  const lambda = coordinate[0] * Math.PI / 180;
  const phi = Math.max(-89.99, Math.min(89.99, coordinate[1])) * Math.PI / 180;
  const a1 = 1.340264, a2 = -0.081106, a3 = 0.000893, a4 = 0.003796, m = Math.sqrt(3) / 2;
  const l = Math.asin(m * Math.sin(phi));
  const l2 = l * l;
  const l6 = l2 * l2 * l2;
  const x = lambda * Math.cos(l) / (m * (a1 + 3 * a2 * l2 + l6 * (7 * a3 + 9 * a4 * l2)));
  const y = l * (a1 + a2 * l2 + l6 * (a3 + a4 * l2));
  return [500 + x * 164, 240 - y * 164];
}

function polygonPath(rings) {
  return rings.map((ring) => ring.map((coordinate, index) => {
    const [x, y] = equalEarthPoint(coordinate);
    return `${index ? "L" : "M"}${x.toFixed(2)},${y.toFixed(2)}`;
  }).join("") + "Z").join("");
}

function geometryPath(geometry) {
  if (!geometry) return "";
  if (geometry.type === "Polygon") return polygonPath(geometry.coordinates);
  if (geometry.type === "MultiPolygon") return geometry.coordinates.map(polygonPath).join("");
  if (geometry.type === "GeometryCollection") return geometry.geometries.map(geometryPath).join("");
  return "";
}

function projectedBounds(features) {
  const bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  const visit = (value) => {
    if (!Array.isArray(value)) return;
    if (typeof value[0] === "number" && typeof value[1] === "number") {
      const [x, y] = equalEarthPoint(value);
      bounds.minX = Math.min(bounds.minX, x); bounds.maxX = Math.max(bounds.maxX, x);
      bounds.minY = Math.min(bounds.minY, y); bounds.maxY = Math.max(bounds.maxY, y);
      return;
    }
    value.forEach(visit);
  };
  features.forEach((feature) => visit(feature.geometry?.coordinates));
  return bounds;
}

function regionGeometry(bounds) {
  const [west, south, east, north] = bounds;
  const segments = 12;
  const interpolate = (start, end, index) => start + (end - start) * index / segments;
  const ring = [];
  for (let index = 0; index <= segments; index += 1) ring.push([interpolate(west, east, index), north]);
  for (let index = 1; index <= segments; index += 1) ring.push([east, interpolate(north, south, index)]);
  for (let index = 1; index <= segments; index += 1) ring.push([interpolate(east, west, index), south]);
  for (let index = 1; index <= segments; index += 1) ring.push([west, interpolate(south, north, index)]);
  return { type: "Polygon", coordinates: [ring] };
}

// A region selection tests the same map features on every visit.
const projectedViews = new WeakMap();
function projectedPolygonView(features) {
  if (features.length && features[0].view) {
    // A multi-territory selection uses the largest exterior polygon, first on ties.
    return features.reduce((largest, feature) => feature.view.area > largest.area ? feature.view : largest, features[0].view);
  }
  if (features.length !== 1) return computePolygonView(features);
  const feature = features[0];
  if (!projectedViews.has(feature)) projectedViews.set(feature, computePolygonView(features));
  return projectedViews.get(feature);
}

function computePolygonView(features) {
  let largest = null;
  const polygons = [];
  const collect = (geometry) => {
    if (!geometry) return;
    if (geometry.type === "Polygon") polygons.push(geometry.coordinates);
    if (geometry.type === "MultiPolygon") polygons.push(...geometry.coordinates);
    if (geometry.type === "GeometryCollection") geometry.geometries.forEach(collect);
  };
  features.forEach((feature) => collect(feature.geometry));
  for (const polygon of polygons) {
    const points = polygon[0] || [];
    if (points.length < 3) continue;
    let twiceArea = 0;
    let centroidX = 0;
    let centroidY = 0;
    const bounds = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
    const first = equalEarthPoint(points[0]);
    let current = first;
    for (let index = 1; index <= points.length; index += 1) {
      const next = index === points.length ? first : equalEarthPoint(points[index]);
      const cross = current[0] * next[1] - next[0] * current[1];
      twiceArea += cross;
      centroidX += (current[0] + next[0]) * cross;
      centroidY += (current[1] + next[1]) * cross;
      bounds.minX = Math.min(bounds.minX, current[0]); bounds.maxX = Math.max(bounds.maxX, current[0]);
      bounds.minY = Math.min(bounds.minY, current[1]); bounds.maxY = Math.max(bounds.maxY, current[1]);
      current = next;
    }
    const area = Math.abs(twiceArea) / 2;
    if (!largest || area > largest.area) {
      const divisor = 3 * twiceArea;
      largest = {
        area,
        bounds,
        x: Math.abs(divisor) > 0.000001 ? centroidX / divisor : (bounds.minX + bounds.maxX) / 2,
        y: Math.abs(divisor) > 0.000001 ? centroidY / divisor : (bounds.minY + bounds.maxY) / 2
      };
    }
  }
  if (largest) return largest;
  const bounds = projectedBounds(features);
  return { area: 0, bounds, x: (bounds.minX + bounds.maxX) / 2, y: (bounds.minY + bounds.maxY) / 2 };
}

async function loadHistoricalMap(year) {
  if (!historicalMapCache.has(year)) {
    const load = async () => {
      if ("DecompressionStream" in window) {
        try {
          const { loadDrawing } = await import("./map-drawing.mjs");
          const drawing = await loadDrawing(year);
          if (drawing) return drawing;
        } catch { /* Keep the full coordinate data as a fallback for unavailable drawings. */ }
        try {
          const packed = await fetch(`maps/display/world_${year}.json.gz`);
          if (packed.ok) {
            const [{ decodeMap }, bytes] = await Promise.all([
              import("./map-codec.mjs?v=lazy-20261220"), packed.arrayBuffer()
            ]);
            const compressed = new Uint8Array(bytes)[0] === 31;
            const decoded = compressed
              ? new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))
              : bytes;
            return decodeMap(await new Response(decoded).json(), { lazy: true });
          }
        } catch { /* The original GeoJSON also serves browsers without gzip streams. */ }
      }
      const response = await fetch(`maps/world_${year}.geojson`);
      if (!response.ok) throw new Error(`地図データ ${year} を読み込めません。`);
      return response.json();
    };
    historicalMapCache.set(year, load().catch(error => { historicalMapCache.delete(year); throw error; }));
  }
  return historicalMapCache.get(year);
}

function retireHistoricalHighlight() {
  const groups = [$("#historicalBorderData"), $("#historicalRegionData")];
  if (!groups.some((group) => group.childElementCount) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return Promise.resolve();
  }
  if (historicalMapExitPromise) return historicalMapExitPromise;
  groups.forEach((group) => group.classList.add("is-burning-out"));
  $("#historicalLabel").classList.remove("is-visible");
  $("#mapDataStatus").textContent = "境界を切替中";
  historicalMapExitPromise = new Promise((resolve) => {
    window.setTimeout(resolve, historicalMapExitDuration);
  }).finally(() => {
    historicalMapExitPromise = null;
  });
  return historicalMapExitPromise;
}

// Coastlines, selection and coverage share immutable features, but each layer
// needs its own DOM nodes and accessibility attributes.
const featurePaths = new WeakMap();
function featurePath(feature) {
  if (!featurePaths.has(feature)) featurePaths.set(feature, feature.draw ? feature.draw() : geometryPath(feature.geometry));
  return featurePaths.get(feature);
}

function mapHighlightPath(feature, className, index, interactive = false) {
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", featurePath(feature));
  path.setAttribute("fill-rule", "evenodd");
  path.setAttribute("class", className);
  path.style.setProperty("--map-entry-delay", `${Math.min(index, 5) * 35}ms`);
  const featureName = feature.properties?.NAME || "";
  if (featureName) path.dataset.featureName = featureName;
  const entry = interactive ? latestAtlasEntryForFeatureName(featureName) : null;
  if (entry) {
    path.dataset.mapFeatureName = featureName;
    path.setAttribute("role", "button");
    path.setAttribute("tabindex", "0");
    path.setAttribute("aria-label", `${atlasCountryName(entry)}を最新年代で表示`);
  }
  return path;
}

function clampMapCamera(camera) {
  const scale = Math.max(mapViewport.minScale, Math.min(mapViewport.maxScale, camera.scale));
  return {
    x: Math.max(mapViewport.width - mapViewport.width * scale, Math.min(0, camera.x)),
    y: Math.max(mapViewport.height - mapViewport.height * scale, Math.min(0, camera.y)),
    scale
  };
}

function applyMapCamera(camera) {
  mapCamera = clampMapCamera(camera);
  $("#mapCamera").style.transform = `translate(${mapCamera.x.toFixed(2)}px, ${mapCamera.y.toFixed(2)}px) scale(${mapCamera.scale.toFixed(3)})`;
}

function setMapBaseCamera(camera) {
  mapBaseCamera = clampMapCamera(camera);
  applyMapCamera(mapBaseCamera);
}

function resetMapCamera() {
  applyMapCamera(mapBaseCamera);
}

function mapCameraCenteredAt(x, y, scale) {
  return { x: mapViewport.width / 2 - x * scale, y: mapViewport.height / 2 - y * scale, scale };
}

function showMapLabel(entry, scale, [markerX, markerY], markerScreenRadius, labelX, labelY) {
  $("#mapGlow feGaussianBlur").setAttribute("stdDeviation", (7 / scale).toFixed(3));
  const marker = $("#mapMarker");
  marker.setAttribute("cx", markerX);
  marker.setAttribute("cy", markerY);
  marker.setAttribute("r", (markerScreenRadius / scale).toFixed(3));
  marker.style.strokeWidth = `${(1.5 / scale).toFixed(3)}px`;
  const label = $("#mapLabel");
  label.setAttribute("x", labelX + 12 / scale);
  label.setAttribute("y", labelY);
  label.style.fontSize = `${(18 / scale).toFixed(3)}px`;
  label.style.strokeWidth = `${(4.5 / scale).toFixed(3)}px`;
  label.style.dominantBaseline = "middle";
  label.textContent = entry.mapLabel || atlasCountryName(entry);
  $("#historicalLabel").classList.add("is-visible");
}

function mapClientPoint(event) {
  const bounds = $(".world-map").getBoundingClientRect();
  return {
    x: (event.clientX - bounds.left) * mapViewport.width / bounds.width,
    y: (event.clientY - bounds.top) * mapViewport.height / bounds.height
  };
}

function panMapCamera(dx, dy) {
  applyMapCamera({ ...mapCamera, x: mapCamera.x + dx, y: mapCamera.y + dy });
}

function zoomMapCameraAt(point, factor) {
  const scale = Math.max(mapViewport.minScale, Math.min(mapViewport.maxScale, mapCamera.scale * factor));
  const ratio = scale / mapCamera.scale;
  applyMapCamera({
    x: point.x - (point.x - mapCamera.x) * ratio,
    y: point.y - (point.y - mapCamera.y) * ratio,
    scale
  });
}

function mapPointDistance([first, second]) {
  return Math.hypot(second.x - first.x, second.y - first.y);
}

function mapPointMidpoint([first, second]) {
  return { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
}

function attachMapInteractions() {
  const svg = $(".world-map");
  svg.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (!mapPointers.size) {
      mapGestureDistance = 0;
      mapGestureMoved = false;
    }
    mapPointers.set(event.pointerId, mapClientPoint(event));
    // Capture on the pressed map element so a tap keeps the country's path as
    // the click target. Capturing on the SVG itself makes every tap look like
    // a background click and prevents country selection.
    event.target.setPointerCapture(event.pointerId);
    svg.classList.add("is-interacting");
  });
  svg.addEventListener("pointermove", (event) => {
    if (!mapPointers.has(event.pointerId)) return;
    event.preventDefault();
    const before = [...mapPointers.values()];
    const previous = mapPointers.get(event.pointerId);
    const current = mapClientPoint(event);
    mapPointers.set(event.pointerId, current);
    const after = [...mapPointers.values()];
    if (mapPointers.size === 1) {
      const dx = current.x - previous.x;
      const dy = current.y - previous.y;
      mapGestureDistance += Math.hypot(dx, dy);
      if (mapGestureDistance > 4) mapGestureMoved = true;
      panMapCamera(dx, dy);
    } else if (mapPointers.size === 2) {
      const beforeDistance = mapPointDistance(before);
      const afterDistance = mapPointDistance(after);
      const beforeMidpoint = mapPointMidpoint(before);
      const afterMidpoint = mapPointMidpoint(after);
      mapGestureDistance += Math.abs(afterDistance - beforeDistance) + Math.hypot(afterMidpoint.x - beforeMidpoint.x, afterMidpoint.y - beforeMidpoint.y);
      if (mapGestureDistance > 4) mapGestureMoved = true;
      panMapCamera(afterMidpoint.x - beforeMidpoint.x, afterMidpoint.y - beforeMidpoint.y);
      if (beforeDistance > 0) zoomMapCameraAt(afterMidpoint, afterDistance / beforeDistance);
    }
  });
  const finishPointer = (event) => {
    if (!mapPointers.has(event.pointerId)) return;
    if (mapGestureMoved) {
      suppressNextMapClick = true;
      window.clearTimeout(mapClickSuppressionTimer);
      mapClickSuppressionTimer = window.setTimeout(() => { suppressNextMapClick = false; }, 400);
    }
    mapPointers.delete(event.pointerId);
    if (!mapPointers.size) svg.classList.remove("is-interacting");
  };
  svg.addEventListener("pointerup", finishPointer);
  svg.addEventListener("pointercancel", finishPointer);
  svg.addEventListener("wheel", (event) => {
    event.preventDefault();
    svg.classList.add("is-interacting");
    zoomMapCameraAt(mapClientPoint(event), Math.exp(-event.deltaY * .0015));
    requestAnimationFrame(() => svg.classList.remove("is-interacting"));
  }, { passive: false });
}

async function renderAtlasMap() {
  const entry = selectedAtlasEntry();
  const others = entry?.currencyFamily && !atlasCollectionCount(entry) ? historicalAtlas
    .filter(other => other.currencyFamily === entry.currencyFamily && atlasCollectionCount(other))
    .sort((a,b) => a.currencyOrder - b.currencyOrder) : [];
  const adjacent = [others.filter(other => other.currencyOrder < entry.currencyOrder).at(-1),
    others.find(other => other.currencyOrder > entry.currencyOrder)].filter(Boolean);
  $("#nearbyPeriods").hidden = !adjacent.length;
  $("#nearbyPeriods").innerHTML = adjacent.length ? `<p>この期の所蔵は0件です。資料のある前後期</p>${adjacent.map(other =>
    `<button class="button button-light" data-atlas-currency="${escapeHtml(other.currencyKey)}">${escapeHtml(other.period)} · ${atlasCollectionCount(other)}件</button>`).join("")}` : "";
  $(".map-country-heading").classList.toggle("has-long-name", atlasPickerCountryName(entry).length > 8);
  const outlineOnly = entry?.territoryMode === "outline-only";
  syncMuseumAtlasLink(entry);
  const eraEntry = historicalAtlas.find((item) => item.era === appState.atlasEra);
  const mapYear = entry?.mapYear ?? eraEntry.mapYear;
  museum.coverageMap = null;
  renderMuseumCoverage(entry);
  const regionBounds = !entry && appState.atlasRegion ? atlasRegionViews.get(appState.atlasRegion) : null;
  const requestId = ++historicalMapRequest;
  $(".world-map").classList.toggle("is-outline-only", outlineOnly);
  $("#mapLegend").classList.toggle("is-outline-only", outlineOnly);
  $("#mapContextLegend").hidden = true;
  $("#historicalLabel").classList.remove("is-visible");
  $("#mapLabel").textContent = "";
  $("#clearAtlasSelection").hidden = !entry;
  const mapFlag = $("#mapCountryFlag");
  mapFlag.hidden = !entry;
  mapFlag.innerHTML = entry ? atlasFlagMarkup(entry) : "";
  $("#mapCountryDetail").hidden = Boolean(entry);
  if (!entry && appState.atlasRegion) {
    const isCentralAsia = appState.atlasRegion === "中央アジア";
    $("#mapOverline").textContent = `${appState.atlasRegion} · REGION`;
    $("#mapCountryName").textContent = appState.atlasRegion;
    $("#mapCountryNative").hidden = true;
    $("#mapCountryNative").textContent = "";
    $("#mapCountryDetail").textContent = isCentralAsia
      ? "中央アジアに分類した9か国を網掛けで表示しています。国名・通貨を選ぶと、その当時の国境へ移動します。"
      : "選択した地域を拡大し、概略範囲を網掛けで表示しています。国名・通貨を選ぶと、その当時の国境へ移動します。";
    $("#viewCountryCollection").hidden = true;
    $("#mapFacts").hidden = true;
    $("#mapControlFact").hidden = true;
    $("#mapBoundaryLabel").textContent = isCentralAsia ? "中央アジア9か国" : "選択地域（概略）";
    $("#mapEraLegend").textContent = `${mapYear}年境界資料`;
    renderCurrencyChronology(null);
  } else if (!entry) {
    $("#mapOverline").textContent = "BORDERLESS WORLD";
    $("#mapCountryName").textContent = "国名・通貨を選択してください";
    $("#mapCountryNative").hidden = true;
    $("#mapCountryNative").textContent = "";
    $("#mapCountryDetail").textContent = "地図にはまだ国境がありません。上の年代、地域、国名・通貨を選ぶと、当時の姿が現れます。";
    $("#viewCountryCollection").hidden = true;
    $("#mapFacts").hidden = true;
    $("#mapControlFact").hidden = true;
    $("#mapBoundaryLabel").textContent = "選択国の国境";
    $("#mapEraLegend").textContent = "海岸線のみ表示";
    renderCurrencyChronology(null);
  } else {
    $("#mapOverline").textContent = entry.mapOverline || `${entry.label} · HISTORICAL BORDER`;
    $("#mapCountryName").textContent = atlasPickerCountryName(entry);
    $("#mapCountryNative").textContent = entry.nativeName || "";
    $("#mapCountryNative").hidden = !entry.nativeName;
    $("#mapCurrency").textContent = entry.currency;
    $("#mapControlLabel").textContent = entry.mapControlLabel || `${entry.label}の状態`;
    $("#mapControl").textContent = entry.mapControl || "";
    $("#mapControlFact").hidden = !entry.mapControl;
    $("#mapFacts").hidden = false;
    const collectionCount = atlasCollectionCount(entry);
    $("#viewCountryCollection").hidden = false;
    $("#viewCountryCollection").disabled = collectionCount === 0;
    const action = collectionCount ? `収蔵${collectionCount}件を見る →` : "収蔵紙幣なし";
    $("#viewCountryCollection").innerHTML = mobileAtlasLayout.matches
      ? `<span>${escapeHtml(atlasPickerCountryName(entry))} · ${escapeHtml(entry.label)}</span> <span>${action}</span>`
      : collectionCount ? `収蔵資料を見る（${collectionCount}件） <span aria-hidden="true">→</span>` : action;
    $("#mapEraLegend").textContent = entry.mapLegend || `${entry.mapYear}年境界資料`;
    $("#mapBoundaryLabel").textContent = entry.mapBoundaryLabel || "選択国の国境";
    renderCurrencyChronology(entry);
  }
  $("#mapTitle").textContent = entry ? `${atlasCountryName(entry)}の歴史地図` : "世界地図";
  $("#mapDataStatus").textContent = `${mapYear}年資料を読込中`;
  try {
    const [data, coastlineData] = await Promise.all([
      loadHistoricalMap(mapYear), loadHistoricalMap(2018), retireHistoricalHighlight()
    ]);
    if (requestId !== historicalMapRequest) return;
    const boundaryFeature = entry?.boundaryKey ? historicalBoundaryFeatures.get(entry.boundaryKey) : null;
    const selected = boundaryFeature ? [boundaryFeature] : entry ? data.features.filter((feature) => entry.featureNames.includes(feature.properties?.NAME)) : [];
    const contextBoundaries = entry?.country === "中華民国" && mapYear === 1940 ? [historicalBoundaryFeatures.get("manchukuo")] : [];
    const regionFeature = regionBounds ? { type: "Feature", properties: {}, geometry: regionGeometry(regionBounds) } : null;
    const regionProjectedBounds = regionFeature ? projectedBounds([regionFeature]) : null;
    const regionalFeatures = appState.atlasRegion === "中央アジア"
      ? data.features.filter((feature) => centralAsiaMapFeatureNames.has(feature.properties?.NAME))
      : regionProjectedBounds ? data.features.filter((feature) => {
        if (europeanAtlasRegions.has(appState.atlasRegion) && centralAsiaMapFeatureNames.has(feature.properties?.NAME)) return false;
        const focus = projectedPolygonView([feature]);
        return Number.isFinite(focus.x) && Number.isFinite(focus.y)
          && focus.x >= regionProjectedBounds.minX && focus.x <= regionProjectedBounds.maxX
          && focus.y >= regionProjectedBounds.minY && focus.y <= regionProjectedBounds.maxY;
      }) : [];
    const group = $("#historicalMapData");
    if (!group.childElementCount) {
      group.replaceChildren(...coastlineData.features.map((feature) => mapHighlightPath(feature, "map-territory", 0, true)));
    }
    const regionGroup = $("#historicalRegionData");
    regionGroup.classList.remove("is-burning-out");
    regionGroup.replaceChildren(...regionalFeatures.map((feature, index) => mapHighlightPath(feature, "map-region-hatch map-highlight-entering", index)));
    const borderGroup = $("#historicalBorderData");
    borderGroup.classList.remove("is-burning-out");
    borderGroup.replaceChildren(...selected.map((feature, index) => {
      const precision = Number(feature.properties?.BORDERPRECISION || 3);
      return mapHighlightPath(feature, `map-selected-border map-highlight-entering precision-${precision}${entry?.territoryMode ? ` ${entry.territoryMode}` : ""}`, index);
    }), ...contextBoundaries.map((feature, index) => mapHighlightPath(feature, "map-context-boundary map-highlight-entering precision-1", selected.length + index)));
    $("#mapContextLegend").hidden = !contextBoundaries.length;
    museum.coverageMap = { data, mapYear, era: appState.atlasEra };
    renderMuseumCoverage(entry);
    let camera = { x: 0, y: 0, scale: 1 };
    if (regionFeature) {
      const bounds = regionProjectedBounds;
      const width = bounds.maxX - bounds.minX;
      const height = bounds.maxY - bounds.minY;
      const scale = Math.max(1.35, Math.min(4.8, 260 / Math.max(width, height, 1)));
      const x = (bounds.minX + bounds.maxX) / 2;
      const y = (bounds.minY + bounds.maxY) / 2;
      camera = mapCameraCenteredAt(x, y, scale);
    } else if (entry && selected.length) {
      const focus = projectedPolygonView(selected);
      const { bounds, x, y } = focus;
      const width = bounds.maxX - bounds.minX;
      const height = bounds.maxY - bounds.minY;
      const span = Math.max(width, height);
      const scale = Math.max(1.4, Math.min(9, 180 / Math.max(span, 1)));
      const displayedMinorSpan = Math.min(width, height) * scale;
      const markerScreenRadius = Math.max(2.5, Math.min(4, displayedMinorSpan * 0.055));
      camera = mapCameraCenteredAt(x, y, scale);
      const markerPoint = entry.markerCoordinates ? equalEarthPoint(entry.markerCoordinates) : [x, y];
      // The mobile layout crops the sides of the SVG. Put long names below the border.
      const labelWidth = (entry.mapLabel || atlasCountryName(entry)).length * 18;
      const right = clampMapCamera(camera).x + bounds.maxX * scale + 12 + labelWidth;
      const [labelX, labelY] = entry.memberOf ? markerPoint : right > (mobileAtlasLayout.matches ? 865 : 985)
        ? [x - (12 + labelWidth / 2) / scale, bounds.maxY + 26 / scale]
        : [bounds.maxX, y];
      showMapLabel(entry, scale, markerPoint, markerScreenRadius, labelX, labelY);
    } else if (entry?.focusCoordinates) {
      const [x, y] = equalEarthPoint(entry.focusCoordinates);
      const scale = 7;
      camera = mapCameraCenteredAt(x, y, scale);
      showMapLabel(entry, scale, [x, y], 3.5, x, y);
    }
    setMapBaseCamera(camera);
    $("#mapDataStatus").textContent = entry && !selected.length ? (entry.focusCoordinates ? `${mapYear}年 · 位置表示` : "対象境界を特定できません") : `${mapYear}年 · ${data.features.length}地域`;
    $("#mapDescription").textContent = entry ? (entry.mapDescription || (entry.focusCoordinates && !selected.length ? `${mapYear}年の世界境界。基礎資料に個別境界がないため、${atlasCountryName(entry)}の位置を示しています。` : outlineOnly ? `${mapYear}年の境界資料。${entry.mapBoundaryLabel || `${atlasCountryName(entry)}の外郭`}を線で表示しています。` : `${mapYear}年の世界境界。${atlasCountryName(entry)}を強調表示しています。`)) : regionFeature ? appState.atlasRegion === "中央アジア" ? `${mapYear}年資料の世界地図。中央アジアに分類した9か国を網掛けで強調表示しています。` : `${mapYear}年資料の世界地図。${appState.atlasRegion}の概略範囲を網掛けで強調表示しています。` : `${mapYear}年資料の正確な海岸線。国境は非表示です。`;
  } catch (error) {
    if (requestId !== historicalMapRequest) return;
    $("#historicalBorderData").classList.remove("is-burning-out");
    $("#historicalRegionData").classList.remove("is-burning-out");
    $("#mapDataStatus").textContent = error.message;
  }
}

const normalizeSearch = value => String(value ?? "").normalize("NFKC").toLocaleLowerCase("ja");
const searchIndex = new WeakMap();
function searchRecord(item) {
  if (!searchIndex.has(item)) {
    searchIndex.set(item, {
      country: normalizeSearch(item.country),
      title: normalizeSearch(item.title),
      fields: normalizeSearch([item.country, item.region, item.currency, item.denomination, item.year,
        item.issueType, item.title, ...(item.tags || [])].join(" ")),
      story: normalizeSearch(item.story)
    });
  }
  return searchIndex.get(item);
}

function searchedItems(items) {
  const query = normalizeSearch(appState.search).trim();
  if (!query) return items;
  const terms = query.split(/\s+/);
  const exact = [];
  const catalogue = [];
  const background = [];
  for (const item of items) {
    const { country, title, fields, story } = searchRecord(item);
    if (country === query || title === query) exact.push(item);
    else if (terms.every(term => fields.includes(term))) catalogue.push(item);
    else if (terms.every(term => fields.includes(term) || story.includes(term))) background.push(item);
  }
  return [...exact, ...catalogue, ...background];
}

const periodBounds = new Map([
  ["before-1920", [0, 1919]], ["1920-1949", [1920, 1949]], ["1950-1979", [1950, 1979]],
  ["1980-1999", [1980, 1999]], ["after-2000", [2000, 9999]]
]);
function matchesPeriod(year, period) {
  const years = String(year || "").match(/\d{4}/g);
  if (period === "unknown") return !years;
  const bounds = periodBounds.get(period);
  return !bounds || (years && Math.min(...years) <= bounds[1] && Math.max(...years) >= bounds[0]);
}

const collectionOrder = new Intl.Collator("ja", { numeric: true });
function filteredItems(labels) {
  const { filters, sort, collectionAtlasEntry } = appState;
  const source = collectionAtlasEntry ? atlasCollectionItems(collectionAtlasEntry) : appState.database.items;
  const items = [];
  for (const item of searchedItems(source)) {
    if (filters.stateStatus && item.stateStatus !== filters.stateStatus) continue;
    if (filters.type && item.type !== filters.type) continue;
    if (filters.period && !matchesPeriod(item.year, filters.period)) continue;
    // Each picker includes all options allowed by the preceding pickers.
    const macroRegion = macroRegionForItem(item);
    labels?.macroRegion.add(macroRegion);
    if (filters.macroRegion && macroRegion !== filters.macroRegion) continue;
    if (item.region) labels?.region.add(item.region);
    if (filters.region && item.region !== filters.region) continue;
    if (item.country) labels?.country.add(item.country);
    if (filters.country && item.country !== filters.country) continue;
    if (item.currency) labels?.currency.add(item.currency);
    if (filters.currency && item.currency !== filters.currency) continue;
    items.push(item);
  }
  if (sort) items.sort((a, b) => collectionOrder.compare(a[sort] || "", b[sort] || ""));
  return items;
}

function noteCard(item) {
  const showVisual = museumOwns(item);
  const side = museumVisibleImage(item, "front") ? "front" : "back";
  const image = museumVisibleImage(item, side) ? museumImage(item, side) : "";
  const issueBadge = item.issueType ? `<span class="commemorative-label">${escapeHtml(item.issueType)}</span>` : "";
  const gap = museum.data?.imageGaps?.[item.id];
  const hint = deviceImages.get(item, side) ? "端末の画像"
    : gap?.kind === "catalogue" ? "額面を照合中" : gap ? "画像未登録" : "";
  const interactionLabel = "の詳細を見る";
  const interaction = ` role="button" tabindex="0" aria-label="${escapeHtml(item.country)} ${escapeHtml(item.title)} ${escapeHtml(item.year || "")}${interactionLabel}"`;
  return `<article class="note-card"${interaction} data-note-id="${escapeHtml(item.id)}">
    ${showVisual ? `<div class="note-visual" style="--note-bg:${hashColor(item.country)}">${image}<span class="note-country-code">${escapeHtml(item.country.slice(0, 12))}</span><span class="note-denom">${escapeHtml(item.denomination)}</span></div>` : ""}
    <div class="note-body"><div class="note-meta"><span class="country-label">${escapeHtml(item.country)}</span>${issueBadge}</div>
      <h4>${escapeHtml(item.title || `${item.denomination} ${item.currency}`)}</h4><p>${escapeHtml(item.year || "年代不明")} · ${escapeHtml(item.currency)}</p>
      <div class="note-footer">${hint ? `<span class="reference-hint">${hint}</span>` : ""}<span>詳細を見る →</span></div>
    </div></article>`;
}

function updateCollection(resetRange = true) {
  if (resetRange) appState.limit = pageSize;
  renderCollection();
  writeArchiveRoute(true);
}

let collectionResults = [];
function renderCollection() {
  $("#sortCollection").value = appState.sort;
  for (const button of $$("[data-layout]")) {
    button.setAttribute("aria-pressed", button.dataset.layout === appState.layout);
    button.classList.toggle("is-active", button.dataset.layout === appState.layout);
  }
  $("#typeFilter").closest("label").hidden = new Set(appState.database.items.map(item => item.type)).size < 2;
  $("#globalSearch").placeholder = appState.collectionAtlasEntry ? "この通貨期の資料を検索" : "全収蔵資料を検索";
  $("#view-collection").classList.toggle("has-active-search", Boolean(appState.search.trim()));
  const scope = appState.collectionAtlasEntry;
  const selectedCountry = appState.filters.country;
  const countryEntry = selectedCountry && historicalAtlas
    .filter(item => item.country === selectedCountry)
    .sort((a, b) => Number(b.era) - Number(a.era))[0];
  renderAtlasRelations($("#collectionRelations"), scope || countryEntry, true);
  $("#collectionAtlasScope").hidden = !scope;
  $("#collectionAtlasLabel").textContent = scope ? `歴史地図 · ${atlasPickerCountryName(scope)} · ${scope.label} · ${scope.currency}` : "";
  const fillFilter = (selector, values, selected) => {
    const select = $(selector);
    select.innerHTML = `<option value="">すべて</option>${values.map((value) => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`).join("")}`;
    if (selected && !values.includes(selected)) select.add(new Option(selected, selected));
    select.value = selected;
  };
  const labels = { macroRegion: new Set(), region: new Set(), country: new Set(), currency: new Set() };
  const items = filteredItems(labels);
  const macroRegions = macroRegionOrder.filter(region => labels.macroRegion.has(region));
  fillFilter("#macroRegionFilter", macroRegions, appState.filters.macroRegion);
  for (const key of ["region", "country", "currency"]) {
    const values = [...labels[key]].sort((a, b) => a.localeCompare(b, "ja"));
    fillFilter("#" + key + "Filter", values, appState.filters[key]);
  }
  $("#periodFilter").value = appState.filters.period;
  $("#stateStatusFilter").value = appState.filters.stateStatus;
  $("#typeFilter").value = appState.filters.type;
  const total = appState.database.items.length;
  const totalLabel = items.length === total ? "" : ` <small>／ 全${total}件</small>`;
  $("#collectionSummary").innerHTML = `<span><strong>${items.length}</strong> 件を表示${totalLabel}</span>`;
  const activeFilterCount = Object.values(appState.filters).filter(Boolean).length;
  $("#activeFilterCount").textContent = activeFilterCount ? `${activeFilterCount}条件を適用中` : "条件なし";
  const grid = $("#collectionGrid");
  grid.classList.toggle("is-table", appState.layout === "table");
  $("#downloadMuseumCsv").textContent = `検索結果 ${items.length}件（CSV）`;
  $("#downloadMuseumJson").textContent = `全収蔵資料 ${total}件（JSON）`;
  collectionResults = items;
  renderCollectionPage();
}

function renderCollectionPage(start = 0) {
  const items = collectionResults;
  const grid = $("#collectionGrid");
  $("#moreItems").hidden = appState.limit >= items.length;
  $("#moreItems").textContent = `次の${Math.min(pageSize, Math.max(0,items.length-appState.limit))}件を表示`;
  $("#collectionRange").textContent = items.length ? `1–${Math.min(appState.limit,items.length)}件目` : "";
  const cards = items.slice(start, appState.limit).map(noteCard).join("");
  if (start) grid.insertAdjacentHTML("beforeend", cards);
  else grid.innerHTML = cards || `<div class="empty-state"><strong>条件に合う紙幣がありません</strong><button type="button" class="button button-light" data-reset-collection>検索・絞り込みを解除</button></div>`;
}

function publicNoteCountryMarkup(item) {
  const country = escapeHtml(item.country);
  const atlasEntry = atlasEntryByNote.get(item.id);
  // The atlas uses a regional flag for these occupation notes, whose issuer was the Japanese military.
  if (!atlasEntry || atlasEntry.currencyKey === "philippines-japanese-occupation-peso") return country;
  // The 1914 imperial note is grouped with the Papiermark in the atlas by currency.
  const flagEntry = item.id === "de-2-1914"
    ? historicalAtlas.find((entry) => entry.currencyKey === "germany-goldmark")
    : atlasEntry;
  const caption = [flagEntry.flagAlt || `${atlasCountryName(flagEntry)}の旗`, flagEntry.flagPeriod].filter(Boolean).join(" · ");
  return `<span class="public-note-flag" aria-hidden="true" title="${escapeHtml(caption)}">${atlasFlagMarkup(flagEntry)}</span> ${country}`;
}

function renderNoteImages(item) {
  const imagePane = $("#publicNoteImages");
  imagePane.hidden = !museumOwns(item);
  const sides = ["front","back"].filter(side => museumVisibleImage(item, side));
  const gap = museum.data?.imageGaps?.[item.id];
  const credits = new Set();
  imagePane.innerHTML = sides.map(side => {
    const label = side === "front" ? "表面" : "裏面";
    const local = deviceImages.get(item, side);
    const record = local ? null : museum.data.imageRecords[item.id][side];
    const caption = local ? deviceImages.caption(item, side) || "このブラウザーの画像" : record.caption;
    if (record?.credit) credits.add(record.credit);
    return `<figure><button class="note-zoom" data-note-zoom="${side}" aria-label="${label}を拡大">${museumImage(item, side)}</button>
      <figcaption>${label}${caption ? " · " + escapeHtml(caption) : ""}</figcaption></figure>`;
  }).join("");
  if (credits.size) {
    imagePane.insertAdjacentHTML("beforeend", `<details id="imageCredits"><summary>画像の帰属・利用条件</summary>
      ${[...credits].map(text => `<p>${escapeHtml(text)}</p>`).join("")}</details>`);
  }
  if (!sides.length || gap?.kind === "catalogue") {
    const heading = gap?.kind === "catalogue" ? "額面を照合中" : "画像未登録";
    imagePane.insertAdjacentHTML("beforeend", `<section class="note-reference"><h3>${heading}</h3>
      ${gap?.note ? `<p>${escapeHtml(gap.note)}</p>` : ""}</section>`);
  }
  imagePane.insertAdjacentHTML("beforeend", deviceImages.controls(item));
}

function openPublicNote(item, { syncUrl = true } = {}) {
  if (!item) return;
  const dialog = $("#publicNoteDialog");
  dialog.dataset.itemId = item.id;
  const country = publicNoteCountryMarkup(item);
  $("#publicNoteDialogTitle").innerHTML = `${country} · ${escapeHtml(item.title)}`;
  $("#publicNoteKicker").textContent = item.year || "年代不明";
  renderNoteImages(item);
  const facts = [
    ["資料番号", item.id],
    ...(item.issueType ? [["発行区分", item.issueType]] : []),
    ["通貨", item.currency],
    ["額面", item.denomination],
    ["記録上の年代・年銘", item.year || "不明"],
    ...museumNoteDateFacts(item),
    ["国家・体制", item.stateStatus || "未記録"]
  ];
  const renderFact = (label, content) => `<div><dt>${escapeHtml(label)}</dt><dd>${content}</dd></div>`;
  $("#publicNoteFacts").innerHTML = renderFact("発行国・体制", country) +
    facts.map(([label, value]) => renderFact(label, escapeHtml(value))).join("");
  renderPublicNoteStory(item.story);
  const motifs = item.motifs || "";
  $("#publicNoteMotifs").textContent = motifs || "モチーフはまだ登録されていません。";
  renderMuseumNoteLinks(item);
  renderMuseumGalleryLinks(item);
  renderNoteResources(item);
  $("#publicNoteClose").textContent = appState.view === "collection" ? "収蔵資料へ戻る" : "閉じる";
  if (!dialog.open) dialog.showModal();
  if (syncUrl) writeArchiveRoute();
  $(".public-note-body", dialog).scrollTop = 0;
}

function publicNoteStoryPoints(story) {
  if (!story) return [];
  const sections = [
    ["肖像・人物：", "肖像・人物"], ["発行背景：", "発行背景"],
    ["当時の社会情勢：", "当時の社会情勢"], ["特殊な点：", "この紙幣の特徴"],
    ["採用モチーフは、", null],
    ["通貨制度と、", "収蔵資料として"]
  ];
  // Banknote Lifecycle Ledger puts the section markers at the start of a line and indents paragraph continuations.
  const lines = story.split("\n");
  const lineStarts = sections.map(([marker]) => lines.findIndex(line => line.startsWith(marker)));
  if (lineStarts[0] === 0 && lineStarts.slice(1).every((start, index) => start > lineStarts[index])) {
    return sections.flatMap(([marker, heading], index) => {
      if (!heading) return [];
      const body = lines.slice(lineStarts[index], lineStarts[index + 1]).join("\n").slice(marker.length).trim();
      return [[heading, body]];
    });
  }
  const points = [];
  let remaining = story;
  for (const [marker, heading] of sections) {
    const markerIndex = remaining.indexOf(marker);
    if (markerIndex === -1) continue;
    const before = remaining.slice(0, markerIndex).trim();
    if (before) points.push(["", before]);
    remaining = remaining.slice(markerIndex + marker.length);
    const nextIndexes = sections.map(([nextMarker]) => remaining.indexOf(nextMarker)).filter((index) => index >= 0);
    const end = nextIndexes.length ? Math.min(...nextIndexes) : remaining.length;
    const text = remaining.slice(0, end).trim();
    if (heading) points.push([heading, text]);
    remaining = remaining.slice(end);
  }
  if (!points.length) points.push(["", story]);
  return points;
}

function renderPublicNoteStory(story) {
  const container = $("#publicNoteStory");
  container.replaceChildren();
  const points = publicNoteStoryPoints(story);
  if (!points.length) {
    const empty = document.createElement("p");
    empty.className = "public-note-empty";
    empty.textContent = "歴史解説はまだ登録されていません。";
    container.append(empty);
    return;
  }
  for (const [heading, text] of points) {
    const block = document.createElement("div");
    block.className = "public-note-story-block";
    if (heading) {
      const title = document.createElement("h4");
      title.textContent = heading;
      block.append(title);
    }
    const body = document.createElement("p");
    body.textContent = text;
    block.append(body);
    container.append(block);
  }
}

function attachEvents() {
  attachMapInteractions();
  document.addEventListener("click", (event) => {
    const mapAction = event.target.closest("[data-map-action]");
    if (mapAction) {
      const action = mapAction.dataset.mapAction;
      if (action === "reset") resetMapCamera();
      else zoomMapCameraAt({ x: mapViewport.width / 2, y: mapViewport.height / 2 }, action === "zoom-in" ? 1.4 : 1 / 1.4);
    }
    const viewTarget = event.target.closest("[data-view-target]");
    if (viewTarget) {
      if (viewTarget.matches(".nav-item") && viewTarget.dataset.viewTarget === "exhibits") gallery.exhibitId = "";
      if (viewTarget.dataset.viewTarget === "history" && appState.view === "dashboard") {
        const node = museum.tree?.byEntry.get(selectedAtlasEntry());
        if (node) {
          selectTreeNode(node);
          if (node.countryId) museum.tab = "history";
        }
      }
      switchView(viewTarget.dataset.viewTarget);
    }
    const eraTarget = event.target.closest("[data-atlas-era]");
    if (eraTarget) {
      eraTarget.closest("dialog")?.close();
      const era = eraTarget.dataset.atlasEra;
      const firstEntry = historicalAtlas.find((entry) => entry.era === era);
      selectAtlasRegion(era, atlasRegion(firstEntry));
    }
    const regionTarget = event.target.closest("[data-atlas-region]");
    if (regionTarget) {
      regionTarget.closest("dialog")?.close();
      selectAtlasRegion(appState.atlasEra, regionTarget.dataset.atlasRegion);
    }
    const related = event.target.closest("[data-related-map], [data-related-collection]");
    if (related) {
      const { relatedMap, relatedCollection } = related.dataset;
      const entry = historicalAtlas[Number(relatedMap ?? relatedCollection)];
      if (!entry) return;
      appState.lineageOrigin = historicalAtlas[Number(related.closest(".country-relations").dataset.origin)];
      setAtlasEntry(entry);
      if (relatedCollection !== undefined) {
        showAtlasCollection(entry);
      } else {
        if (appState.view !== "dashboard") switchView("dashboard", { syncUrl: false });
        else renderDashboard();
        $("#mapCountryName").focus({ preventScroll: true });
        $(mobileAtlasLayout.matches ? ".world-map-wrap" : ".world-map").scrollIntoView({ block: "nearest" });
      }
      persistAtlasSelection();
      return;
    }
    const countryTarget = event.target.closest("[data-atlas-entry-index]");
    if (countryTarget) {
      const entry = historicalAtlas[Number(countryTarget.dataset.atlasEntryIndex)];
      if (!entry) return;
      selectAtlasEntry(entry);
    }
    const currencyTarget = event.target.closest("[data-atlas-currency]");
    if (currencyTarget) {
      const entry = historicalAtlas.find((item) => item.currencyKey === currencyTarget.dataset.atlasCurrency);
      if (!entry) return;
      selectAtlasEntry(entry);
    }
    const mapTarget = event.target.closest("[data-map-feature-name]");
    if (event.target.closest(".world-map") && suppressNextMapClick) {
      suppressNextMapClick = false;
      window.clearTimeout(mapClickSuppressionTimer);
      return;
    }
    if (mapTarget) {
      selectAtlasEntry(latestAtlasEntryForFeatureName(mapTarget.dataset.mapFeatureName));
    }
    const scrollTarget = event.target.closest("[data-scroll-target]");
    if (scrollTarget) {
      const target = $(`#${scrollTarget.dataset.scrollTarget}`);
      if (target) target.scrollBy({ left: Number(scrollTarget.dataset.scrollDirection) * target.clientWidth * .8, behavior: "smooth" });
    }
    const noteTarget = event.target.closest("[data-note-id]");
    if (noteTarget) openPublicNote(museumItem(noteTarget.dataset.noteId));
    const close = event.target.closest("[data-close-dialog]");
    if (close?.dataset.closeDialog === "publicNoteDialog") closePublicNote();
    else if (close) $(`#${close.dataset.closeDialog}`).close();
    const atlasPickerTrigger = event.target.closest("[data-open-atlas-picker]");
    if (atlasPickerTrigger) {
      const dialog = $(`#${atlasPickerTrigger.dataset.openAtlasPicker}`);
      dialog.showModal();
      requestAnimationFrame(() => dialog.querySelector("[aria-selected='true']")?.scrollIntoView({ block: "center" }));
    }
  });
  document.addEventListener("keydown", (event) => {
    const noteTarget = event.target.closest?.("[data-note-id]");
    if (noteTarget && ["Enter", " "].includes(event.key)) { event.preventDefault(); openPublicNote(museumItem(noteTarget.dataset.noteId)); }
    const mapTarget = event.target.closest?.("[data-map-feature-name]");
    if (mapTarget && ["Enter", " "].includes(event.key)) { event.preventDefault(); selectAtlasEntry(latestAtlasEntryForFeatureName(mapTarget.dataset.mapFeatureName)); }
    if (event.target.matches?.(".world-map")) {
      const panBy = 45;
      const actions = {
        ArrowLeft: () => panMapCamera(panBy, 0), ArrowRight: () => panMapCamera(-panBy, 0),
        ArrowUp: () => panMapCamera(0, panBy), ArrowDown: () => panMapCamera(0, -panBy),
        "+": () => zoomMapCameraAt({ x: 500, y: 240 }, 1.4), "=": () => zoomMapCameraAt({ x: 500, y: 240 }, 1.4),
        "-": () => zoomMapCameraAt({ x: 500, y: 240 }, 1 / 1.4), "0": resetMapCamera
      };
      if (actions[event.key]) { event.preventDefault(); actions[event.key](); }
    }
  });
  $("#countrySymbols").addEventListener("scroll", () => syncHorizontalPicker($("#countrySymbols")), { passive: true });
  window.addEventListener("resize", () => {
    window.clearTimeout(atlasResizeTimer);
    atlasResizeTimer = window.setTimeout(() => {
      centerActiveEra("auto");
      syncHorizontalPickers();
    }, 120);
  });
  $("#viewCountryCollection").addEventListener("click", () => showAtlasCollection(selectedAtlasEntry()));
  $("#clearAtlasScope").addEventListener("click", () => {
    appState.collectionAtlasEntry = null;
    updateCollection();
    $("#globalSearch").focus();
  });
  $("#clearAtlasSelection").addEventListener("click", () => {
    const entry = selectedAtlasEntry();
    if (!entry) return;
    selectAtlasRegion(appState.atlasEra, atlasRegion(entry));
  });
  $("#moreItems").addEventListener("click", () => {
    const previous = appState.limit;
    appState.limit += pageSize;
    renderCollectionPage(previous);
    writeArchiveRoute(true);
    $("#collectionGrid").children[previous]?.focus();
  });
  $("#sortCollection").addEventListener("change", e => { appState.sort = e.target.value; updateCollection(); });
  $("#globalSearch").addEventListener("input", (event) => {
    appState.search = event.target.value;
    updateCollection();
  });
  $("#macroRegionFilter").addEventListener("change", (event) => { appState.filters.macroRegion = event.target.value; appState.filters.region = ""; appState.filters.country = ""; appState.filters.currency = ""; updateCollection(); });
  $("#regionFilter").addEventListener("change", (event) => { appState.filters.region = event.target.value; appState.filters.country = ""; appState.filters.currency = ""; updateCollection(); });
  $("#countryFilter").addEventListener("change", (event) => { appState.filters.country = event.target.value; appState.filters.currency = ""; updateCollection(); });
  $("#currencyFilter").addEventListener("change", (event) => { appState.filters.currency = event.target.value; updateCollection(); });
  $("#periodFilter").addEventListener("change", (event) => { appState.filters.period = event.target.value; updateCollection(); });
  $("#stateStatusFilter").addEventListener("change", (event) => { appState.filters.stateStatus = event.target.value; updateCollection(); });
  $("#typeFilter").addEventListener("change", (event) => { appState.filters.type = event.target.value; updateCollection(); });
  const resetCollection = () => {
    appState.search = "";
    appState.filters = emptyCollectionFilters();
    $("#globalSearch").value = "";
    updateCollection();
  };
  $("#clearFilters").addEventListener("click", resetCollection);
  $("#collectionGrid").addEventListener("click", event => {
    if (!event.target.closest("[data-reset-collection]")) return;
    resetCollection();
    $("#globalSearch").focus();
  });
  const layoutButtons = $$("[data-layout]");
  layoutButtons.forEach(button => button.addEventListener("click", () => {
    appState.layout = button.dataset.layout;
    updateCollection(false);
  }));

}

async function init() {
  $("#publicNoteDialog").addEventListener("cancel", event => { event.preventDefault(); closePublicNote(); });
  if (mobileAtlasLayout.matches) placeAtlasMap();
  mobileAtlasLayout.addEventListener("change", () => { placeAtlasMap(); if (appState.database && appState.view === "dashboard") renderDashboard(); });
  attachEvents();
  attachMuseumEvents();
  attachMuseumGalleryEvents();
  try {
    const [plates] = await Promise.all([
      import("./banknote-plates.mjs").catch(() => null), refresh(), initMuseum()
    ]);
    if (plates) initArchivePlates(plates);
    await deviceImages.init();
    restoreArchiveRoute();
    $("#loadingState").hidden = true;
    $("#appViews").hidden = false;
    $("#statusDot").classList.add("is-online");
    $("#statusText").textContent = "公開スナップショット";
  } catch (error) {
    $("#loadingState").innerHTML = `<div class="loading-seal">!</div><p>${escapeHtml(error.message)}</p>`;
    $("#statusDot").classList.add("is-offline");
    $("#statusText").textContent = "接続できません";
  }
}

init();
