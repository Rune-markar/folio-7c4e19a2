# World Banknote Archive - public snapshot

This repository serves the public collection and exhibits. Banknote Lifecycle Ledger registers public accessions in the shared collection file.

- Live site: https://rune-markar.github.io/folio-7c4e19a2/
- Shared public database: `data/collection.json` (the initial holdings were imported from the NAS archive)
- Excluded from this snapshot: write operations, storage locations, acquisition prices, private source URLs

The URL slug is intentionally non-descriptive, but obscurity is not authentication. The published data is treated as public.

## 開発の基本理念

通常の入口は紙幣の歴史地図です。歴史地図では収蔵品の検索欄を表示しません。歴史地図では、選択した通貨期の収蔵品を先に表示できます。「発行当時の背景」を開くと当時の解説があり、関連資料のある国・時期では国家史に進めます。紙幣事典からも国家史と通貨史を参照できます。

**国家・体制を表示するときは、対象の時代に対応する国旗を名称に併記する。**
歴史地図、国家系譜図、関連国家へのリンク、同時代比較など、国や体制を識別する表示に適用する。旗の図案が変わった場合は、表示する制式・使用期間を明記する。共通の国旗が存在しない場合や根拠が足りない場合はその事情を記録し、史料として商船旗などを用いる場合は旗の種類を明記する。図案の出典と利用条件は [flags/SOURCE.md](flags/SOURCE.md) に記録する。

## 保有資料写真からの登録

写真フォルダを使った棚卸し、既存登録との照合、公開用画像の選定、出典記録、検証、未確定資料の報告は [docs/BANKNOTE_REGISTRATION_WORKFLOW.md](docs/BANKNOTE_REGISTRATION_WORKFLOW.md) に従う。公開用画像の個別出典と利用条件は [media/SOURCE.md](media/SOURCE.md) に記録する。

2026年8月15日の追加写真53枚の照合結果は [docs/PHOTO_BATCH_2026-08-15.md](docs/PHOTO_BATCH_2026-08-15.md) に記録している。

2026年8月16日のGoogle Drive写真13枚の照合結果は [docs/PHOTO_BATCH_2026-08-16.md](docs/PHOTO_BATCH_2026-08-16.md) に記録している。

## 歴史地図の同一系統国に関する基本基準

同じ国・地域の紙幣が複数の通貨期、発行期、または政治体制にまたがる場合は、ドイツと同じ縦型の「紙幣・通貨の系譜」を地図左側に表示する。国ごとの専用 UI は作らず、次の共通データ仕様で扱う。

歴史地図の選択順は「01 年代 → 02 地域 → 03 国名」とする。01と02は同じ行のコンパクトな選択欄とし、押した時だけ縦一覧の選択ウィンドウを開く。03のカード見出しと選択後の地図見出しは重複表示を避けて国名だけを示し、通貨名は詳細内の「当時の通貨」へ集約する。同じ年代・国名に複数の通貨期がある場合は内部では別々の選択肢として扱い、カードとアクセシブルネームの年代で区別する。地域の正本は台帳の `collectionIndex` とし、収蔵品の `region` は一致させる。歴史上の国号と台帳名が一致しない場合だけ `atlasRegionOverrides` で補う。02を選んだ段階では `atlasRegionViews` の概略範囲へ地図を拡大して網掛けし、03を選ぶと対象の国・通貨期の境界表示へ切り替える。地図は1本指またはマウスドラッグで移動し、2本指ピンチ、マウスホイール、画面上のボタンで拡大・縮小できる。リセット操作で現在の選択対象へ戻り、別の年代・地域・国を選ぶと新しい対象へ自動的に再フォーカスする。初回表示は登録済みの最新年代を開き、以後はURLパラメータまたはブラウザ保存値から選択状態を復元する。地図上の選択可能な国を押した場合は、その国について登録済みの最も新しい年代・通貨期へ直接移動する。国選択後に地図右上の「地図の国選択を解除」を押すと、年代と地域を保ったまま地域表示へ戻る。

中央アジア地域表示は、アフガニスタン、アルメニア、アゼルバイジャン、カザフスタン、キルギス、ジョージア、タジキスタン、トルクメニスタン、ウズベキスタンの明示的な集合として扱う。緯度経度の概略範囲がヨーロッパの地域表示と重なっても、これらの国をヨーロッパ側の網掛けへ含めない。

各地図期の収蔵件数と「収蔵資料を見る」は `atlasCollectionScopes` のID集合を正本とし、国名全文検索で代用しない。収蔵0件の比較用・後続期は地図に残し、件数を0件と表示して収蔵資料のボタンを無効化する。

1. 同一系統の各期に共通の `currencyFamily` を設定する。国号や政治体制が変わっても、紙幣史として連続して比較する対象なら同じ値を使う。
2. 各期には一意な `currencyKey` と、古い期を `1` とする昇順の `currencyOrder` を設定する。画面ではこの順番どおり上から下へ並べる。
3. `label` は紙幣・通貨期の年代、`period` は利用者が選ぶ期の名称、`regimeLabel` はその時期の国・体制を示す。選択すると当該期の地図、国名、通貨、解説を一体で切り替える。
4. 収蔵品から同一系統の複数期が確認できた国にはこの仕様を適用する。占領地券と後続国家は法的同一性ではなく、同じ地域の紙幣史を比較する表示上の「系統国」として接続する。たとえば日本軍占領下フィリピンの軍票は日本の国内通貨系譜ではなく、現代フィリピンへ続く `philippines` 系譜に置く。
5. 該当年代の境界データがない場合は、利用できる最寄りの地図年を `mapYear` に指定し、`mapLegend` で紙幣年代と境界資料年の差を明記する。

適用中の系譜、占領期の扱い、新規登録時の確認項目は [docs/HISTORICAL_ATLAS_LINEAGES.md](docs/HISTORICAL_ATLAS_LINEAGES.md) にまとめる。2026-08-14に空欄を解消したカタログ番号の照合記録は [docs/CATALOG_AUDIT_2026-08-14.md](docs/CATALOG_AUDIT_2026-08-14.md) に保存する。

## 国家史・展示室と公開データの保存

データ仕様、実装範囲、公開出力と復元手順は [docs/MUSEUM_EXPANSION.md](docs/MUSEUM_EXPANSION.md) を参照してください。

## 収集実績と展示

[Banknote Lifecycle Ledger（紙幣循環台帳）の収集実績](https://2-propanol.github.io/banknote-circulation/#achievements) と展示室は、Pagesで公開された `data/collection.json` を共通の `achievements.mjs` で判定します。達成したテーマは展示室に自動で掲載されます。代表資料が所蔵から外れた場合は所蔵中の資料から補い、達成条件を下回ると実績展の掲載が終了します。既存の `achievementExhibits` は旧展示の代表選択を可能な範囲で引き継ぐために読み取ります。NASの旧スナップショットで共有ファイルを置換しないでください。

本蔵と重複の合計が1枚以上の資料だけを公開アーカイブの収蔵資料に含めます。券面画像には、台帳で確認した資料と同じ年銘・変種のものを使用します。

収蔵資料画面のCSV・JSONは、券種単位の資料情報を書き出します。枚数の管理には共有の `data/collection.json` を使用します。

## 公開版の表示

GitHub Pages が `main` をビルドすると、フッターにビルド時刻（日本時間、`vYYYY.MM.DD.HHMMSS`）とビルドに使ったコミットを埋め込みます。ローカルで同じ表示を確認するには、GitHub Pages の Jekyll ビルドを経由してください。

## 必須監査

変更後は依存パッケージ不要の `node scripts/audit.mjs` と `node scripts/check-atlas-interactions.mjs` を実行する。前者はJSON、ID、地域、公開項目、画像出典・権利確認状態、歴史地図境界、通貨系譜、国旗、収蔵スコープ、物語構造を一括確認し、後者は地図見出しとパン・ズーム操作の実装を確認する。

実績展のロジックを変更したときは `node --test test/achievement-exhibits.test.mjs` も実行する。

## 紙幣の物語を整理して表示する手順

紙幣詳細の解説は、`data/collection.json` の `story` に保存された一次データを変更せず、表示時に論点ごとへ分解する。

1. `app.js` の `renderPublicNoteStory()` で、`肖像・人物`、`発行背景`、`当時の社会情勢`、`特殊な点`、`通貨制度と` の順に見出し化する。
2. `採用モチーフは` の説明は、同じ画面の「券面のモチーフ」と重複するため、物語表示には含めない。元データは保全する。
3. `index.html` では物語の入れ物を段落要素からブロック要素へ変更し、`styles.css` で各論点の余白・左罫線・行間を整える。
4. 変更後は、データの全件を読み込めること、既存のラベル順で表示されること、390px 幅で本文が横にはみ出さないことを確認する。

## 公開資料の閲覧と更新

地図から開いた検索は選択した通貨期を対象とします。「全収蔵資料から検索」で対象を広げられます。収蔵一覧は24件ずつ表示し、図録とCSVは検索に該当する全件を使います。画面・検索条件・資料IDはURLで復元し、履歴で戻ると表示件数と読んでいた位置に戻ります。収蔵資料と展示室から、比較と図録を開けます。

画像の有無と利用条件は別に記録します。券面ごとの出典・表示・印刷可否を編集した後は `node scripts/build-image-config.mjs` と監査を実行してください。判断の手順は [画像出典台帳](media/SOURCE.md) にあります。

収蔵データや画像の追加・訂正をコミット後、公開前に `node scripts/build-revisions.mjs` を実行し、生成された `data/revisions.json` を同じ公開に含めます。資料詳細には公開台帳で確認できる変更日・変更箇所・コミットへのリンクを表示します。地図の原典を更新した場合は `node scripts/pack-atlas.mjs` で配信用地図を再生成します。

`node --test test/*.test.mjs` で実績展の判定と配信用地図の復元を確認できます。地図の検査は原典とすべての地物・座標・属性を照合します。
