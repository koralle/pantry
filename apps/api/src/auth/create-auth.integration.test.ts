import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import type { ContractRouterClient } from "@orpc/contract";
import { contract } from "@pantry/api-contract";
import {
  session as sessionsTable,
  user as usersTable,
} from "@pantry/db/schema/auth-schema";
import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, test } from "vite-plus/test";

import { createApp } from "../app";
import { withTestDb } from "../test/db/migrated-db";
import { trustedOriginOf } from "../trusted-origin";
import type { Auth } from "./create-auth";
import { createAuth } from "./create-auth";
import { authenticateRequest, cookieSessionAuthenticator } from "./session";

const baseURL = "http://localhost:3000";
const secret = "test-secret-at-least-32-characters-long";
const password = "password-1234";

const testDb = withTestDb();
const getDb = () => testDb.getDb();

type App = ReturnType<typeof createApp>;
type Client = ContractRouterClient<typeof contract>;

let auth: Auth;

const createRpcClient = (app: App, cookie?: string): Client => {
  const link = new RPCLink({
    fetch: async (request) => {
      if (cookie === undefined) {
        return await app.fetch(request);
      }

      const headers = new Headers(request.headers);
      headers.set("cookie", cookie);

      return await app.fetch(new Request(request, { headers }));
    },
    url: `${baseURL}/rpc`,
  });

  return createORPCClient<Client>(link);
};

const unusedDb = (): never => {
  throw new Error("db is not used in this test");
};

const createTestApp = (): App =>
  createApp({
    authenticate: async (headers, responseHeaders) =>
      await authenticateRequest(
        [cookieSessionAuthenticator(auth)],
        headers,
        responseHeaders
      ),
    db: getDb,
    handleAuthRequest: auth.handler,
    trustedOrigin: () => trustedOriginOf(baseURL),
  });

const createSessionCookie = (response: Response): string => {
  const setCookie = response.headers.get("set-cookie");
  if (setCookie === null) {
    throw new Error("session cookie was not set");
  }

  const [pair] = setCookie.split(";");
  if (pair === undefined || pair.length === 0) {
    throw new Error("session cookie was not set");
  }

  return pair;
};

/** Better Auth の HTTP ルートでサインインし、Cookie ヘッダーに載せる値を返す。 */
const signIn = async (app: App, email: string): Promise<string> => {
  const response = await app.request(`${baseURL}/api/auth/sign-in/email`, {
    body: JSON.stringify({ email, password }),
    headers: { "content-type": "application/json" },
    method: "POST",
  });
  expect(response.status).toBe(200);
  return createSessionCookie(response);
};

/**
 * 自己登録は HTTP からもサーバー API からも閉じている（create-auth.ts の disableSignUp）ため、
 * テストのユーザーは運用者と同じ `createUser` で作る。作成したユーザーは HTTP の sign-in で
 * パスワードどおりにサインインできる（credential account も作られる）。
 */
const createTestUser = async ({
  email,
  name,
}: {
  readonly email: string;
  readonly name: string;
}) => (await auth.api.createUser({ body: { email, name, password } })).user;

describe(createAuth, () => {
  beforeAll(() => {
    auth = createAuth({ appEnv: "test", baseURL, db: getDb(), secret });
  });

  test("未認証の self-sign-up API は production で 400 を返し、ユーザーを作らない", async () => {
    const productionAuth = createAuth({
      appEnv: "production",
      baseURL,
      db: getDb(),
      secret,
    });
    const app = createApp({
      authenticate: async () => null,
      db: unusedDb,
      handleAuthRequest: productionAuth.handler,
      trustedOrigin: () => trustedOriginOf(baseURL),
    });
    const email = "self-signup@example.com";

    // ブラウザの画面を経由せず、Cookie / Origin / Referer を付けない直接呼び出し。
    const response = await app.request(`${baseURL}/api/auth/sign-up/email`, {
      body: JSON.stringify({ email, name: "attacker", password }),
      headers: { "content-type": "application/json" },
      method: "POST",
    });

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      code: "EMAIL_PASSWORD_SIGN_UP_DISABLED",
    });
    expect(response.headers.get("set-cookie")).toBeNull();
    await expect(
      getDb().select().from(usersTable).where(eq(usersTable.email, email))
    ).resolves.toHaveLength(0);
  });

  test("メール・パスワードのサインインを Better Auth の HTTP ルートで受ける", async () => {
    await createTestUser({ email: "koralle@example.com", name: "koralle" });

    // adapter が packages/db の複数形テーブルへ書き込んでいることを、実際のテーブルで確かめる。
    await expect(getDb().select().from(usersTable)).resolves.toMatchObject([
      { email: "koralle@example.com", name: "koralle" },
    ]);

    const app = createTestApp();

    const signInResponse = await app.request(
      `${baseURL}/api/auth/sign-in/email`,
      {
        body: JSON.stringify({
          email: "koralle@example.com",
          password,
        }),
        headers: {
          "content-type": "application/json",
        },
        method: "POST",
      }
    );

    expect(signInResponse.status).toBe(200);

    const cookie = createSessionCookie(signInResponse);
    await expect(getDb().select().from(sessionsTable)).resolves.toHaveLength(1);

    await expect(createRpcClient(app, cookie).me()).resolves.toStrictEqual({
      email: "koralle@example.com",
      id: expect.any(String),
      name: "koralle",
    });
  });

  test("admin が banUser したユーザーは、既存の Cookie でも me が 401 になる", async () => {
    const app = createTestApp();
    const target = await createTestUser({
      email: "banned@example.com",
      name: "banned",
    });
    const admin = await createTestUser({
      email: "admin@example.com",
      name: "admin",
    });
    await getDb()
      .update(usersTable)
      .set({ role: "admin" })
      .where(eq(usersTable.id, admin.id));

    const targetCookie = await signIn(app, "banned@example.com");
    const adminCookie = await signIn(app, "admin@example.com");

    await expect(
      createRpcClient(app, targetCookie).me()
    ).resolves.toMatchObject({ id: target.id });

    await auth.api.banUser({
      body: { userId: target.id },
      headers: new Headers({ cookie: adminCookie }),
    });

    await expect(createRpcClient(app, targetCookie).me()).rejects.toMatchObject(
      {
        code: "UNAUTHORIZED",
        status: 401,
      }
    );
    // ban は対象の session だけを失効させ、admin の session は残る。
    await expect(createRpcClient(app, adminCookie).me()).resolves.toMatchObject(
      { id: admin.id }
    );
  });

  test("サインイン時のクライアント IP は CF-Connecting-IP から記録する", async () => {
    const app = createTestApp();
    const user = await createTestUser({
      email: "ip@example.com",
      name: "ip",
    });

    const response = await app.request(`${baseURL}/api/auth/sign-in/email`, {
      body: JSON.stringify({ email: "ip@example.com", password }),
      headers: {
        "cf-connecting-ip": "203.0.113.7",
        "content-type": "application/json",
        // クライアントが付けた値に edge が追記した形。Better Auth は複数値を信用しない。
        "x-forwarded-for": "198.51.100.1, 203.0.113.7",
      },
      method: "POST",
    });
    expect(response.status).toBe(200);

    // rate limit も同じ getIp でキーを作るため、session の ipAddress で解決結果を確かめる。
    const sessions = await getDb()
      .select()
      .from(sessionsTable)
      .where(eq(sessionsTable.userId, user.id));
    // createUser は session を作らないため、sign-in で作られた session だけが残る。
    expect(
      sessions.map((session) => session.ipAddress).filter(Boolean)
    ).toStrictEqual(["203.0.113.7"]);
  });

  test("CF-Connecting-IP が無ければ単一値の X-Forwarded-For を使う", async () => {
    const app = createTestApp();
    const user = await createTestUser({
      email: "xff@example.com",
      name: "xff",
    });

    const response = await app.request(`${baseURL}/api/auth/sign-in/email`, {
      body: JSON.stringify({ email: "xff@example.com", password }),
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "198.51.100.23",
      },
      method: "POST",
    });
    expect(response.status).toBe(200);

    const sessions = await getDb()
      .select()
      .from(sessionsTable)
      .where(eq(sessionsTable.userId, user.id));
    // createUser は session を作らないため、sign-in で作られた session だけが残る。
    expect(
      sessions.map((session) => session.ipAddress).filter(Boolean)
    ).toStrictEqual(["198.51.100.23"]);
  });

  test("本番では X-Forwarded-For を信用しない", async () => {
    const productionAuth = createAuth({
      appEnv: "production",
      baseURL,
      db: getDb(),
      secret,
    });
    const app = createApp({
      authenticate: async () => null,
      db: unusedDb,
      handleAuthRequest: productionAuth.handler,
      trustedOrigin: () => trustedOriginOf(baseURL),
    });
    const { user } = await productionAuth.api.createUser({
      body: { email: "prod-xff@example.com", name: "prod", password },
    });

    const response = await app.request(`${baseURL}/api/auth/sign-in/email`, {
      body: JSON.stringify({ email: "prod-xff@example.com", password }),
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "198.51.100.99",
      },
      method: "POST",
    });
    expect(response.status).toBe(200);

    const sessions = await getDb()
      .select()
      .from(sessionsTable)
      .where(eq(sessionsTable.userId, user.id));
    expect(sessions.map((session) => session.ipAddress)).not.toContain(
      "198.51.100.99"
    );
  });

  test("me で session が延長されたら Set-Cookie をレスポンスへ載せる", async () => {
    const app = createTestApp();
    const user = await createTestUser({
      email: "refresh@example.com",
      name: "refresh",
    });
    const cookie = await signIn(app, "refresh@example.com");

    const responses: Response[] = [];
    const client = createORPCClient<Client>(
      new RPCLink({
        fetch: async (request) => {
          const headers = new Headers(request.headers);
          headers.set("cookie", cookie);
          const response = await app.fetch(new Request(request, { headers }));
          responses.push(response.clone());
          return response;
        },
        url: `${baseURL}/rpc`,
      })
    );

    // 延長が要らない新しい session では Set-Cookie を返さない。
    await expect(client.me()).resolves.toMatchObject({ id: user.id });
    expect(responses.at(-1)?.headers.getSetCookie()).toStrictEqual([]);

    // updateAge（既定 1 日）を過ぎた session にする。
    const nearExpiry = new Date(Date.now() + 60 * 60 * 1000);
    await getDb()
      .update(sessionsTable)
      .set({ expiresAt: nearExpiry })
      .where(eq(sessionsTable.userId, user.id));

    await expect(client.me()).resolves.toMatchObject({ id: user.id });

    const setCookies = responses.at(-1)?.headers.getSetCookie() ?? [];
    expect(
      setCookies.some((value) => value.startsWith("better-auth.session_token="))
    ).toBeTruthy();
    // Cookie の session（サインインで作ったもの）だけが延長される。
    const sessions = await getDb()
      .select()
      .from(sessionsTable)
      .where(eq(sessionsTable.userId, user.id));
    expect(
      Math.max(...sessions.map((session) => session.expiresAt.getTime()))
    ).toBeGreaterThan(nearExpiry.getTime());
  });

  test("Cookie セッションが無ければ me は 401 を返す", async () => {
    const app = createTestApp();

    await expect(createRpcClient(app).me()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
      status: 401,
    });
  });
});
