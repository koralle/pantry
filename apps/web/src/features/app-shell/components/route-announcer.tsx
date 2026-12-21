import { useEffect, useState } from "react";

import { srOnly } from "../../../shared/styles/sr-only";

const ANNOUNCE_FALLBACK = "ページを移動しました";
/**
 * head の汎用名とデータ取得後の名前のように、続けて title が変わる画面がある。
 * 落ち着くまで待ち、最後の title だけを通知する（二重読み上げを避ける）。
 */
const ANNOUNCE_DELAY_MS = 250;

/**
 * SPA の画面遷移は `document.title` の変化だけでは読み上げに伝わらないため、
 * 画面名（title）が変わったら live region で通知する。
 * title の書き換えはルートの head が行うので、head の変化を監視して拾う。
 */
export const RouteAnnouncer = () => {
  const [message, setMessage] = useState("");

  useEffect(() => {
    let announced = document.title;
    let timer = 0;
    const observer = new MutationObserver(() => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        const title =
          document.title === "" ? ANNOUNCE_FALLBACK : document.title;
        if (title === announced) {
          return;
        }
        announced = title;
        setMessage(title);
      }, ANNOUNCE_DELAY_MS);
    });
    observer.observe(document.head, {
      characterData: true,
      childList: true,
      subtree: true,
    });
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, []);

  return (
    <p aria-live="polite" className={srOnly}>
      {message}
    </p>
  );
};
