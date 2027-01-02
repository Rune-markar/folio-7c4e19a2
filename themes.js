// Both renderers consume exactly this ordered list, including notes awaiting an image.
window.banknoteThemes = (items) => {
  const themes = {},
    sorted = [...items]
      .filter(
        (n) =>
          n.type === "banknote" &&
          Number(n.collectionQty || 0) + Number(n.duplicateQty || 0) > 0,
      )
      .sort((a, b) => (parseInt(a.year) || 9999) - (parseInt(b.year) || 9999));
  const add = (key, title, description, notes) => {
    if (notes.length)
      themes[key] = {
        title,
        description,
        noteIds: notes.map((n) => n.id),
        eventIds: [],
        atlasKeys: [],
        topic: true,
      };
  };
  for (const [title, test, text] of [
    [
      "動物のいる風景",
      /鳥(?!居)|魚|象(?!徴)|馬|動物|ライオン|鹿|鷲|インコ(?!シ)|オサガメ|タイマイ|メガネグマ|ワシ(?!ントン)|スズメ|獅子|カワセミ|スイギュウ|バッファロー|クジャク|コウノトリ|バイソン|ロバ(?!ート)|鼠|猪|金鵄|鶏|イルカ|羊(?!飼)|牛車|龍|竜/,
      "裏面の野生動物、紋章の鳥、伝説の竜。生き物がどんな役割で描かれているか、両面を見比べてください。",
    ],
    [
      "都市と建築",
      /橋(?!頭堡)|建物|宮殿|寺|城|神殿|本店|庁舎|会堂|駅舎|聖堂|拝殿|礼拝堂|劇場|神社|天満宮|モスク|(?<!専)門|塔|建築群|研究所|スタジアム|修道院|市街|宮廷|都市景観|発電所|記念館|邸宅|議事堂|美術館|空港|城塞|生家|風車|広場|スカラ座|教員養成校|銀行ビル|神廟|記念碑|展覧館|頤和園/,
      "橋、寺院、宮殿をたどり、紙幣に選ばれた街の風景を読みます。",
    ],
    [
      "指導者の肖像",
      /指導者|大統領|首相|独裁|総統|マンデラ|アタテュルク|孫文|革命家|指導した|ワシントン|ジェファーソン/,
      "人物の視線、服装、肖像の大きさに注目します。",
    ],
    [
      "植民地と独立",
      /植民地|独立/,
      "独立の前後に、発行者の名や図柄がどう変わったかを追います。",
    ],
    [
      "軍票と占領",
      /軍票|占領/,
      "発行した国と、実際に使われた土地の関係を通貨単位から探ります。",
    ],
    [
      "通貨改革",
      /デノミ|通貨改革|新通貨/,
      "新しい通貨が生まれた時代を額面や単位からたどります。",
    ],
    [
      "版画と色彩",
      /多色|彩色|色彩|彫刻|装飾/,
      "細い線の重なり、色の移り変わり、縁の装飾を拡大して鑑賞します。",
    ],
  ]) {
    const catalogue = window.banknoteStories?.["topic-" + title]?.catalogue;
    const known = new Map(sorted.map((n) => [n.id, n]));
    add(
      "topic-" + title,
      title,
      text,
      // The public catalogue uses a reviewed list. Keep automatic discovery for other collections.
      catalogue?.every((id) => known.has(id))
        ? catalogue.map((id) => known.get(id))
        : sorted.filter((n) => {
            if (title === "動物のいる風景" || title === "都市と建築")
              return test.test(n.motifs || "");
            if (title === "指導者の肖像")
              return test.test(
                [n.motifs, n.story?.split("発行背景：")[0]].join(" "),
              );
            return test.test([n.motifs, n.story].join(" "));
          }),
    );
  }
  for (const [key, start, end, title, description] of [
    [
      "early",
      0,
      1914,
      "帝国と近代のはじまり",
      "第一次世界大戦の前に流通した紙幣の文字と装飾をたどります。",
    ],
    [
      "war",
      1914,
      1946,
      "二つの世界大戦の時代",
      "戦争と経済の動揺のなかで、どのような紙幣が発行されたのでしょうか。",
    ],
    [
      "postwar",
      1946,
      1990,
      "戦後の暮らしと国家",
      "復興から冷戦末期まで、産業と人々の営みを映す図柄を集めました。",
    ],
    [
      "modern",
      1990,
      2000,
      "新しい国と通貨",
      "1990年代の国境の変化と通貨の交代を紙幣から読み解きます。",
    ],
    [
      "today",
      2000,
      9999,
      "現代の紙幣デザイン",
      "2000年以降の紙幣に描かれた歴史と、デザインの変化に注目します。",
    ],
    [
      "unknown",
      9999,
      10000,
      "年代を探る紙幣",
      "年代の手がかりを、発行者の表記や図柄から探します。",
    ],
  ])
    add(
      "period-" + key,
      title,
      description,
      sorted.filter((n) => {
        const y = parseInt(n.year) || 9999;
        return y >= start && y < end;
      }),
    );
  return themes;
};
