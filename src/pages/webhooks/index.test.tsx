// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import WebhooksIndex from "./index";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** fetch を差し替え、配送一覧（listDeliveries）が呼ばれた回数と ping の回数を数える */
function stubApi() {
  const calls = { deliveries: 0, ping: 0 };
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    if (url.endsWith("/deliveries")) {
      calls.deliveries++;
      return json({ deliveries: [] });
    }
    if (url.endsWith("/ping") && init?.method === "POST") {
      calls.ping++;
      return json({ event: {} });
    }
    return json({
      webhooks: [
        {
          id: "w1",
          url: "https://example.com/hook",
          events: ["object.status_changed"],
          active: true,
          description: "",
          createdBy: "a@example.com",
          createdAt: "2026-01-01T00:00:00Z",
          secretHint: "abcd…",
        },
      ],
    });
  });
  return calls;
}

async function renderPage() {
  const utils = render(
    <QueryClientProvider client={new QueryClient()}>
      <WebhooksIndex />
    </QueryClientProvider>,
  );
  await screen.findByText("https://example.com/hook");
  return utils;
}

async function openDeliveries(calls: { deliveries: number }) {
  fireEvent.click(screen.getByRole("button", { name: "配送履歴" }));
  await waitFor(() => expect(calls.deliveries).toBe(1));
  await screen.findByText("配送はまだありません");
}

/** ここから先は fake timers で ping 後の 3 秒を進める */
async function ping(calls: { ping: number }) {
  vi.useFakeTimers();
  fireEvent.click(screen.getByRole("button", { name: "テスト配送" }));
  await vi.advanceTimersByTimeAsync(0);
  expect(calls.ping).toBe(1);
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("WebhooksIndex のテスト配送", () => {
  test("3 秒後に配送一覧が開いていれば読み直す", async () => {
    const calls = stubApi();
    await renderPage();
    await openDeliveries(calls);

    await ping(calls);
    await vi.advanceTimersByTimeAsync(2999);
    expect(calls.deliveries).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls.deliveries).toBe(2);
  });

  test("3 秒以内に配送一覧を閉じたら読み直さない", async () => {
    const calls = stubApi();
    await renderPage();
    await openDeliveries(calls);

    await ping(calls);
    fireEvent.click(screen.getByRole("button", { name: "配送履歴" }));
    await vi.advanceTimersByTimeAsync(3000);
    expect(calls.deliveries).toBe(1);
  });

  test("配送一覧を閉じたまま送ったら読み直さない", async () => {
    const calls = stubApi();
    await renderPage();

    await ping(calls);
    await vi.advanceTimersByTimeAsync(3000);
    expect(calls.deliveries).toBe(0);
  });

  test("3 秒以内にアンマウントされたら読み直さない", async () => {
    const calls = stubApi();
    const { unmount } = await renderPage();
    await openDeliveries(calls);

    await ping(calls);
    unmount();
    await vi.advanceTimersByTimeAsync(3000);
    expect(calls.deliveries).toBe(1);
  });
});
