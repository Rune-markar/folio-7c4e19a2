import { importBackup } from "./import-backup.mjs";

const source = "https://2-propanol.github.io";
const result = document.getElementById("result");
if (window.opener && window === window.top) {
  result.textContent = "旧台帳からのデータを待っています。";
  const channel = new MessageChannel();
  const port = channel.port1;
  const timer = setTimeout(() => {
    port.close();
    result.textContent = "接続できませんでした。旧台帳のJSON書き出しをご利用ください。";
  }, 15000);
  port.onmessage = ({data}) => {
    clearTimeout(timer);
    port.close();
    window.opener = null;
    try {
      const state = importBackup(localStorage, data);
      if (state === "conflict") {
        result.textContent = "新台帳に別の記録があるため、移行を停止しました。どちらの記録も変更していません。両方のJSONを別々に保存してください。";
        return;
      }
      result.textContent = state === "same" ? "同じデータが移行済みです。" : "保存内容を照合し、移行が完了しました。";
      result.textContent += " 旧台帳のデータも残っています。";
    } catch {
      result.textContent = "移行が完了しませんでした。旧台帳の記録は残っています。JSONを書き出して保管してください。";
    }
  };
  window.opener.postMessage("banknote-ledger:ready", source, [channel.port2]);
}
