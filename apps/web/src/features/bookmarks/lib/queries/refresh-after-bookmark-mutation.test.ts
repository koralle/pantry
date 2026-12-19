import { describe, expect, test, vi } from "vite-plus/test";

import { refreshAfterBookmarkMutation } from "./refresh-after-bookmark-mutation";

describe(refreshAfterBookmarkMutation, () => {
  test("route の再取得が失敗しても reject せず、操作名をログに残す", async () => {
    const invalidate = vi.fn<() => Promise<void>>(async () => {
      throw new Error("loader failed");
    });
    const removeQueries = vi.fn<() => void>();
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    expect(() => {
      refreshAfterBookmarkMutation(
        { invalidate },
        { removeQueries } as never,
        "UpdateBookmark"
      );
    }).not.toThrow();

    await vi.waitFor(() => {
      expect(removeQueries).toHaveBeenCalledTimes(2);
      expect(removeQueries).toHaveBeenNthCalledWith(2, {
        queryKey: expect.any(Array),
      });
      expect(invalidate).toHaveBeenCalledOnce();
      expect(consoleError).toHaveBeenCalledWith(
        "Failed to refresh route data after UpdateBookmark",
        expect.any(Error)
      );
    });

    consoleError.mockRestore();
  });
});
