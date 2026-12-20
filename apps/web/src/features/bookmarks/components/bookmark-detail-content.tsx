import type { BookmarkDetail } from "@pantry/api-contract/schemas/bookmark-procedures";
import { formatDate } from "@pantry/utils/date";
import { domainOf } from "@pantry/utils/url";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowUpRight, Pencil } from "lucide-react";
import { Fragment } from "react";

import { CopyButton } from "../../../shared/components/copy-button";
import { FaviconTile } from "../../../shared/components/favicon-tile";
import { button } from "../../../shared/components/styled-button/styles";
import { TagChip } from "../../../shared/components/tag-chip";
import {
  backlink,
  detailActs,
  detailBacklinkRow,
  detailDanger,
  detailDangerDescription,
  detailDangerHeading,
  detailDangerText,
  detailDateValue,
  detailDomain,
  detailMetaLabel,
  detailMetaList,
  detailMetaRow,
  detailMetaValue,
  detailNote,
  detailNoteLink,
  detailPage,
  detailTags,
  detailTitle,
  detailTop,
  detailUrl,
  detailUrlIcon,
  detailUrlRow,
  detailWrap,
} from "../../../shared/styles/detail";
import type { BookmarkSearchSchema } from "../../navigation/lib/bookmark-search";
import {
  buildListBackSearch,
  detailSearchFromList,
} from "../../navigation/lib/bookmark-search-builders";
import { splitNoteLinks } from "../lib/note-links";
import { BookmarkDeleteDialog } from "./bookmark-delete-dialog";
import { BookmarkFavoriteToggle } from "./bookmark-favorite-toggle";

const NoteBody = ({ note }: { readonly note: string }) => (
  <p className={detailNote}>
    {splitNoteLinks(note).map((part) =>
      part.isUrl ? (
        <a
          className={detailNoteLink}
          href={part.text}
          key={part.key}
          rel="noopener noreferrer"
          target="_blank"
        >
          {part.text}
        </a>
      ) : (
        <Fragment key={part.key}>{part.text}</Fragment>
      )
    )}
  </p>
);

const MetaRow = ({
  label,
  children,
}: {
  readonly children: React.ReactNode;
  readonly label: string;
}) => (
  <div className={detailMetaRow}>
    <span className={detailMetaLabel}>{label}</span>
    <div className={detailMetaValue}>{children}</div>
  </div>
);

export const BookmarkDetailContent = ({
  bookmark,
  listSearch,
}: {
  readonly bookmark: BookmarkDetail;
  readonly listSearch: BookmarkSearchSchema;
}) => {
  const domain = domainOf(bookmark.url);

  return (
    <div className={detailPage}>
      <div className={detailBacklinkRow}>
        <Link className={backlink} search={listSearch} to="/bookmarks">
          <ArrowLeft aria-hidden size={14} /> 一覧
        </Link>
      </div>

      <div className={detailWrap}>
        <article>
          <div className={detailTop}>
            <FaviconTile domain={domain} size="lg" />
            <span className={detailDomain}>{domain}</span>
            <BookmarkFavoriteToggle
              favorite={bookmark.favorite}
              id={bookmark.id}
            />
          </div>

          <h1 className={detailTitle}>{bookmark.title}</h1>

          <div className={detailActs}>
            <a
              className={button({ visual: "accent" })}
              href={bookmark.url}
              rel="noopener noreferrer"
              target="_blank"
            >
              <ArrowUpRight aria-hidden size={14} /> サイトを開く
            </a>
            <Link
              className={button()}
              params={{ id: bookmark.id }}
              search={detailSearchFromList(listSearch)}
              to="/bookmarks/$id/edit"
            >
              <Pencil aria-hidden size={14} /> 編集
            </Link>
          </div>

          <div className={detailMetaList}>
            <MetaRow label="URL">
              <div className={detailUrlRow}>
                <a
                  className={detailUrl}
                  href={bookmark.url}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  <ArrowUpRight
                    aria-hidden
                    className={detailUrlIcon}
                    size={14}
                  />
                  <span>{bookmark.url}</span>
                </a>
                <CopyButton
                  announcement="URLをコピーしました"
                  label="URLをコピー"
                  value={bookmark.url}
                />
              </div>
            </MetaRow>

            {bookmark.tagNames.length > 0 ? (
              <MetaRow label="タグ">
                <div className={detailTags}>
                  {bookmark.tagNames.map((name) => (
                    <Link
                      key={name}
                      search={buildListBackSearch([name], listSearch)}
                      to="/bookmarks"
                    >
                      <TagChip name={name} />
                    </Link>
                  ))}
                </div>
              </MetaRow>
            ) : null}

            {bookmark.note === null ? null : (
              <MetaRow label="メモ">
                <NoteBody note={bookmark.note} />
              </MetaRow>
            )}

            <MetaRow label="作成">
              <span className={detailDateValue}>
                {formatDate(bookmark.createdAt)}
              </span>
            </MetaRow>
            <MetaRow label="更新">
              <span className={detailDateValue}>
                {formatDate(bookmark.updatedAt)}
              </span>
            </MetaRow>
          </div>

          <div className={detailDanger}>
            <div className={detailDangerText}>
              <h2 className={detailDangerHeading}>このブックマークを削除</h2>
              <p className={detailDangerDescription}>
                一覧から削除します。元に戻すことはできません。
              </p>
            </div>
            <BookmarkDeleteDialog bookmark={bookmark} listSearch={listSearch} />
          </div>
        </article>
      </div>
    </div>
  );
};
