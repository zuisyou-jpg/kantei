/*
 * 無料画像金運鑑定フォームの設定。
 *
 * ★ 質問を増やす・変える・消すときは、このファイルの QUESTIONS だけを書き換えてください。
 *   スプレッドシートの列は、新しい質問の id が届いたときに自動で右へ足されます。
 *   （一度使った id は名前を変えないでください。変えると別の列になります）
 *
 * 使える type：
 *   text      … 1行の文字（お名前など）
 *   textarea  … 何行も書ける文字（お悩みなど）
 *   birthday  … 生年月日（年・月・日を選ぶだけ。和暦も表示）
 *   radio     … 選択肢から1つ（options に選択肢を並べる）
 *   image     … 写真（max に枚数。スマホの写真やカメラから選べる）
 *
 * required: true は「必須」。maxLength は文字数の上限。
 */
window.FORM_CONFIG = {
  // LINE Developers の LIFF ID（手順書の「4. LIFF」で表示されたものに置き換える）
  LIFF_ID: "2013135944-szV1J5mH",

  // Google Apps Script の「ウェブアプリのURL」（手順書の「3. Apps Script」で表示されたものに置き換える）
  API_URL: "https://script.google.com/macros/s/AKfycbyGG-zWxGWTAE9G8KgDk6G7RXQxN7lsdLe4Gv07ePvoSfGwRz4cIGJDzjGBF96qxHVA4A/exec",

  // 送信したあと、お客様からトークに自動で送られる一言（これを合図に受付完了メッセージを返します）
  // ※ Apps Script 側の SUBMIT_KEYWORD と同じ文にしてください
  SUBMIT_MESSAGE: "【無料画像金運鑑定】申し込みました",

  SHOP_NAME: "瑞龍庵",
  READER_NAME: "瑞祥",
  PAGE_TITLE: "無料画像金運鑑定",
  LEAD:
    "ご自宅の廊下のお写真から、金運の通り道を視させていただきます。\n" +
    "下の質問にお答えいただき、いちばん下の「送信する」を押してください。",

  QUESTIONS: [
    { id: "name", type: "text", label: "お名前", required: true, maxLength: 40,
      placeholder: "例）山田 花子", help: "下のお名前でお呼びします" },
    { id: "birthday", type: "birthday", label: "生年月日", required: true },
    { id: "gender", type: "radio", label: "性別", required: true,
      options: ["女性", "男性", "答えない"] },
    { id: "hallway_photo", type: "image", label: "廊下のお写真", required: true, max: 1,
      help: "玄関から奥へ向かって、廊下全体が写るように撮ってください" },
    { id: "worry", type: "textarea", label: "現在のお悩み", required: true, maxLength: 1000,
      placeholder: "例）頑張っているのに、お金がなかなか残りません" },
    { id: "request", type: "textarea", label: "鑑定してほしい内容", required: true, maxLength: 1000,
      placeholder: "例）これからの金運の流れを知りたいです" },
    { id: "future", type: "textarea", label: "今後どうなりたいか", required: true, maxLength: 1000,
      placeholder: "例）お金の心配をせずに、家族と穏やかに暮らしたいです" },
  ],
};
