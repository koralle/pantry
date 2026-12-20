import type {
  Brand,
  BrandName,
  GenericSchema,
  InferOutput,
  ObjectEntries,
} from "valibot";
import * as v from "valibot";

// oxlint-disable-next-line no-empty-interface, no-empty-object-type -- メンバーを持たない目印
export interface ValueObject extends Brand<"ValueObject"> {}

export interface Entity<Id extends ValueObject> extends Brand<"Entity"> {
  readonly id: Id;
}

export interface Aggregate<
  AggregateId extends ValueObject,
> extends Brand<"Aggregate"> {
  readonly aggregateId: AggregateId;
}

export type ObjectSchemaOf<TEntries extends ObjectEntries> = v.ObjectSchema<
  TEntries,
  undefined
>;

export type MarkedSchema<
  TSchema extends GenericSchema,
  TName extends BrandName,
> = v.SchemaWithPipe<
  readonly [TSchema, v.BrandAction<InferOutput<TSchema>, TName>]
>;

// 戻り値注釈は declaration 出力の TS4023 回避に必要（docs/adr/0003 参照）
export const valueObjectSchema = <
  const TName extends BrandName,
  TSchema extends GenericSchema,
>(
  name: TName,
  schema: TSchema
) => v.pipe(schema, v.brand("ValueObject"), v.brand(name));

export const entitySchema = <
  TIdSchema extends GenericSchema<unknown, ValueObject>,
  TEntries extends ObjectEntries,
>(
  idSchema: TIdSchema,
  entries: TEntries
): MarkedSchema<ObjectSchemaOf<{ id: TIdSchema } & TEntries>, "Entity"> =>
  v.pipe(v.object({ id: idSchema, ...entries }), v.brand("Entity"));

export const aggregateSchema = <
  TIdSchema extends GenericSchema<unknown, ValueObject>,
  TEntries extends ObjectEntries,
>(
  idSchema: TIdSchema,
  entries: TEntries
): MarkedSchema<
  ObjectSchemaOf<{ aggregateId: TIdSchema } & TEntries>,
  "Aggregate"
> =>
  v.pipe(v.object({ aggregateId: idSchema, ...entries }), v.brand("Aggregate"));
