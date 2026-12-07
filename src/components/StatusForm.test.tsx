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
import type { ReviewedObject } from "@/domains/ReviewedObject/model";
import { StatusForm } from "./StatusForm";

const object: ReviewedObject = {
  bucket: "b",
  key: "k/notes.txt",
  name: "notes.txt",
  etag: null,
  size: 1,
  contentType: "text/plain",
  kind: "text",
  lastModified: null,
  status: "pending",
  statusUpdatedAt: null,
  reviewer: null,
  indexedAt: null,
};

function renderForm() {
  const onChange = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <StatusForm object={object} onChange={onChange} />
    </QueryClientProvider>,
  );
  return { onChange };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("StatusForm", () => {
  test("ステータスを送り、変更できたら親に知らせる", async () => {
    const sent: unknown[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      sent.push(JSON.parse(String(init.body)));
      return new Response(
        JSON.stringify({
          object: {
            ...object,
            status: "approved",
            statusUpdatedAt: "2026-01-01T00:00:00Z",
            reviewer: "a@example.com",
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });
    const { onChange } = renderForm();

    fireEvent.click(screen.getByRole("button", { name: "承認" }));
    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(sent).toEqual([{ status: "approved" }]);
  });
});
