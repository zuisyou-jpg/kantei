/*
 * 無料龍神鑑定フォームの中身（config.js のあとに読み込み、題名・説明・質問を上書きします）。
 * config.js（LIFF ID と送信先URL）は触らずに、質問だけをこのファイルで変えられます。
 * ※ SUBMIT_MESSAGE は Apps Script（Code.gs）の SUBMIT_KEYWORD と同じ文にしてください。
 * ※ 一度使った id は変えないでください（スプレッドシートの列と結びついています）。
 */
(function () {
  var C = window.FORM_CONFIG;
  C.PAGE_TITLE = "無料龍神鑑定";
  C.SUBMIT_MESSAGE = "【無料龍神鑑定】申し込みました";
  C.LEAD =
    "龍神様にお伺いを立て、あなたへのお言葉と、これから先の金運・仕事運の流れを視させていただきます。\n" +
    "下の質問にお答えいただき、いちばん下の「送信する」を押してください。";
  C.QUESTIONS = [
    { id: "name", type: "text", label: "お名前", required: true, maxLength: 40,
      placeholder: "例）山田 花子", help: "下のお名前でお呼びします" },
    { id: "birthday", type: "birthday", label: "生年月日", required: true },
    { id: "worry", type: "textarea", label: "今のお悩み・お願いごと", required: true, maxLength: 1000,
      help: "お金・お仕事・人間関係など、どんなことでも大丈夫です",
      placeholder: "いま心にかかっていることを、思うままにお書きください" },
    { id: "future", type: "textarea", label: "どんな未来を叶えたいですか", required: true, maxLength: 1000,
      help: "どんな小さなことでも大丈夫です",
      placeholder: "これから叶えたい未来や、なりたい自分をお書きください" },
    { id: "work", type: "textarea", label: "いまのお仕事・収入で気になっていること", required: false, maxLength: 1000,
      help: "お書きいただける方のみで大丈夫です",
      placeholder: "例）頑張っても評価されず、収入も増えません" },
  ];
})();
