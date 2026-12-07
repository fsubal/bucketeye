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
import { problemTypeUri } from "@/domains/Problem/model";
import { WebhookForm } from "./WebhookForm";

function renderForm() {
  const onCreated = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <WebhookForm onCreated={onCreated} />
    </QueryClientProvider>,
  );
  return { onCreated };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("WebhookForm", () => {
  test("入力を送り、登録できたら親に知らせる", async () => {
    const sent: unknown[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      sent.push(JSON.parse(String(init.body)));
      return new Response(
        JSON.stringify({
          webhook: {
            id: "w1",
            url: "https://example.com/hook",
            events: ["object.status_changed"],
            active: true,
            description: "",
            createdBy: "a@example.com",
            createdAt: "2026-01-01T00:00:00Z",
            secretHint: "abcd…",
            secret: "abcdefghijklmnopqrstuvwxyz",
          },
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      );
    });
    const { onCreated } = renderForm();

    fireEvent.change(screen.getByRole("textbox", { name: "URL" }), {
      target: { value: "https://example.com/hook" },
    });
    fireEvent.click(screen.getByRole("button", { name: "登録" }));
    await waitFor(() => expect(onCreated).toHaveBeenCalled());
    expect(sent).toEqual([
      { url: "https://example.com/hook", events: ["object.status_changed"] },
    ]);
  });

  test("サーバーがエラーを返したら、親に知らせずにエラーを表示する", async () => {
    vi.stubGlobal(
      "fetch",
      async () =>
        new Response(
          JSON.stringify({
            type: problemTypeUri("validationFailed"),
            title: "Request body failed validation",
            status: 422,
            detail: "URL は https で始めてください",
          }),
          {
            status: 422,
            headers: { "Content-Type": "application/problem+json" },
          },
        ),
    );
    const { onCreated } = renderForm();

    fireEvent.change(screen.getByRole("textbox", { name: "URL" }), {
      target: { value: "https://example.com/hook" },
    });
    fireEvent.click(screen.getByRole("button", { name: "登録" }));
    expect(
      await screen.findByText("URL は https で始めてください"),
    ).toBeInTheDocument();
    expect(onCreated).not.toHaveBeenCalled();
  });
});
