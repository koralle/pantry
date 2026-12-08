/**
 * @file index.tsx
 *
 * Input:    なし（現在地から導出）
 * Output:   AppHeader component
 * Position: Top bar — brand wordmark (left), desktop new-bookmark / bulk-import CTA + account icon (right)
 *
 * SYNC: When modified, update these files to stay in sync:
 * - ../layout.tsx (composition)
 * - ../../features/app-shell/styles.ts (topbar / wordmark recipes)
 */
import { Link, useMatchRoute, useSearch } from "@tanstack/react-router";
import { Package, Plus, Upload, UserRound } from "lucide-react";

import {
  desktopOnlyWrap,
  topbar,
  topbarActions,
  wordmark,
  wordmarkBadge,
} from "../../features/app-shell/styles";
import { defaultBookmarkSearch } from "../../features/navigation/lib/bookmark-search";
import { iconButton } from "../../shared/components/icon-button/styles";
import { button } from "../../shared/components/styled-button/styles";

export const AppHeader = () => {
  const matchRoute = useMatchRoute();
  const isSettingPageActive = !!matchRoute({ to: "/settings" });
  // 一覧の絞り込みを一括登録へ引き継ぐ（戻ったときに消えないように）。
  const listSearch = useSearch({
    from: "/_protected/bookmarks/",
    shouldThrow: false,
  });

  return (
    <header className={topbar}>
      <Link className={wordmark} search={defaultBookmarkSearch} to="/bookmarks">
        <span aria-hidden className={wordmarkBadge}>
          <Package size={15} />
        </span>
        <span translate="no">Pantry</span>
      </Link>

      <div className={topbarActions}>
        <Link
          aria-label="一括登録"
          className={iconButton({ size: "lg" })}
          search={listSearch ?? defaultBookmarkSearch}
          title="URLをまとめて登録"
          to="/bookmarks/import"
        >
          <Upload aria-hidden size={18} />
        </Link>

        <div className={desktopOnlyWrap}>
          <Link
            className={button({ size: "sm", visual: "accent" })}
            search={{}}
            to="/bookmarks/quick"
          >
            <Plus aria-hidden size={14} />
            登録
          </Link>
        </div>

        <Link
          aria-current={isSettingPageActive ? "page" : undefined}
          aria-label="アカウント"
          className={iconButton({ active: isSettingPageActive, size: "lg" })}
          to="/settings"
        >
          <UserRound aria-hidden size={18} />
        </Link>
      </div>
    </header>
  );
};
