# @pantry/domain

タグとブックマークのドメインオブジェクトを Valibot で定義するパッケージ。
ランタイム依存は Valibot だけで、UI・DB・HTTP・認証・フレームワークには依存しない
（`src/package-boundary.test.ts` が検査する）。

## 境界

- **ここ（`@pantry/domain`）が正本**: 値オブジェクトのスキーマと推論型、規則と不変条件。
  正規化、検証、重複判定、一覧カーソル、取り込み URL の抽出。
- **外側のアダプタ**: ドメインのスキーマを各技術へ橋渡しするだけの層。
  - oRPC の contract と procedure — `@pantry/api-contract` / `apps/api`
  - Drizzle のスキーマとクエリ — `@pantry/db`
  - React のフォーム・候補リスト — `apps/web`

`@pantry/api-contract` は `bookmarkUrlSchema` などを再定義せず、このパッケージから
再エクスポートする。ドメインの規則を変えるときはこのパッケージだけを直し、
外側に同じ判定を書き戻さない。

## DDD のマーカー（`@pantry/domain/ddd`）

`ValueObject` / `Entity<Id>` / `Aggregate<AggregateId>` を型レベルの目印として置く。
実体は Valibot の `v.brand()` を積んだもので、スキーマが正本のまま変わらない。
判断の記録は [ADR-0003](../../docs/adr/0003-ddd-markers-with-valibot-brand.md)。

```ts
export const tagIdSchema = valueObjectSchema(
  "TagId",
  v.pipe(v.number(), v.integer(), v.minValue(1))
);

export const tagSchema = aggregateSchema(tagIdSchema, {
  color: v.nullable(tagColorSchema),
  lastUsedAt: v.nullable(v.date()),
  name: tagNameSchema,
  pinned: v.boolean(),
  sortOrder: v.number(),
});
```

- `<name>Schema` は必ずヘルパーを通す。`v.brand()` を直接書かない。
- `Aggregate` は `Entity` を継承しない。リポジトリの port を `A extends Aggregate` で
  制約すれば、子エンティティを誤って単体で保存できない。
- `entitySchema` / `aggregateSchema` の戻り値注釈（`MarkedSchema<...>`）は消さない。
  無いと宣言出力が `TS4023` で落ちる。
- 集約の ID フィールドは `aggregateId`。DB の列名は `id` なので、復元は境界で写す。

## 3つの関心事

| 種類 | ファイル | 内容 |
| --- | --- | --- |
| ドメインオブジェクト | `{model}.ts` | 値オブジェクト・集約ルートのスキーマと型、1 集約で閉じる不変条件 |
| ドメインサービス | `{model}-policy.ts` | 複数の集約を見渡す業務規則 |
| リードモデル | `{model}-query.ts` | URL・キャッシュキーの正規化、カーソル、画面用のソートと絞り込み |

リードモデルの型にはマーカーを付けない。ライトモデル（集約）とリードモデルを
型で区別するためで、`package-boundary.test.ts` が `{model}-query.ts` の `ddd` 依存を禁止している。

## エクスポート

| subpath | 内容 |
| --- | --- |
| `@pantry/domain/ddd` | `ValueObject` / `Entity` / `Aggregate`、`valueObjectSchema` / `entitySchema` / `aggregateSchema`、`MarkedSchema` / `ObjectSchemaOf` |
| `@pantry/domain/tag` | `tagIdSchema` / `tagNameSchema` / `tagColorSchema` / `tagSchema` と推論型 `TagId` / `TagName` / `TagColor` / `Tag`、`normalizeTagNameParts` / `parseTagName` / `renameTag` |
| `@pantry/domain/tag-policy` | `tagNamesMatch` / `findTagBySameName` / `canCreateTagNamed` |
| `@pantry/domain/tag-query` | `uniqueNormalizedTagNames` / `filterTagCandidates` / `sortTagsForNav` |
| `@pantry/domain/bookmark` | `bookmarkIdSchema` / `bookmarkUrlSchema` / `bookmarkTitleSchema` / `bookmarkNoteSchema` / `bookmarkNoteValueSchema` / `bookmarkVersionSchema` / `bookmarkSchema` と推論型、`normalizeBookmarkUrl` / `normalizeBookmarkNote`、`assertUniqueTagIds` / `changeBookmarkTitle` / `replaceBookmarkTags` |
| `@pantry/domain/bookmark-scan` | `scanImportUrls` / `ImportUrlScan` |
| `@pantry/domain/bookmark-list-query` | `bookmarkListViewSchema` / `bookmarkListQuerySchema` / `bookmarkListCursorSchema` と推論型、`BOOKMARK_LIST_PAGE_SIZE` / `BOOKMARK_LIST_MAX_TAG_COUNT` / `BOOKMARK_LIST_VIEWS`、`normalizeBookmarkListQuery`、カーソルの encode / decode |

バレル（`.`）は持たない。利用側は必ず subpath を指定して import する。

## 配置

ドメイン知識ごとにディレクトリを切り、実装とテストを隣に置く。

```text
src/
├── ddd.ts
├── package-boundary.test.ts
├── tag/
│   ├── tag.ts / tag.test.ts
│   ├── tag-policy.ts / tag-policy.test.ts
│   └── tag-query.ts / tag-query.test.ts
└── bookmark/
    ├── bookmark.ts / bookmark.test.ts
    ├── bookmark-scan.ts / bookmark-scan.test.ts
    └── bookmark-list-query.ts / bookmark-list-query.test.ts
```

## 未検証の文字列と検証済みの値オブジェクト

`normalizeTagNameParts` は表示・検索用の正規化で、**`TagName` を返さない**。 `TagName` は `parseTagName` 経由でのみ得る。`validateTagName` のような
「常に成功して値オブジェクトを返す」入口を増やさないこと。

`BookmarkNote` は「非空文字列」の値オブジェクトで、未入力はその外側 `bookmarkNoteValueSchema`（推論型 `BookmarkNote | null`）で表す。 `(string | null) & Brand<...>` と書くと `null & Brand<...>` が `never` になり、 `null` を代入できなくなる。

## 結果の型

検証結果は例外ではなく判別可能なユニオンで返す。`@pantry/utils` の `Result` は
使わない。

```ts
const result = parseTagName(input);
if (!result.ok) {
  // result.issue === "empty" | "too-long"
  return result.issue;
}
const { display, normalized } = result.value;
```

## 開発

```sh
pnpm --filter @pantry/domain test
pnpm --filter @pantry/domain typecheck
```

`{model}.property.test.ts` は fast-check によるプロパティベーステストで、「どんな入力でも
成り立つはずの性質」を確かめる。個々の規則の期待値は同じディレクトリの `{model}.test.ts` が
持ち、こちらは不変条件（冪等性・順序保存・件数の内訳・往復）だけを見る。生成器は `src/test-helpers.ts` に共有する。

```text
src/tag/tag.property.test.ts                       正規化の冪等性・検証の一致
src/tag/tag-query.property.test.ts                 部分列・順序保存・初出順
src/bookmark/bookmark.property.test.ts             version の増分・タグ ID の一意性
src/bookmark/bookmark-list-query.property.test.ts  カーソルの往復・クエリの冪等性
src/bookmark/bookmark-scan.property.test.ts        件数の内訳・貼り直しの安定性
```
