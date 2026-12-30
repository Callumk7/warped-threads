import { expect, it } from "vite-plus/test";
import { getRouter } from "../router";

it("isolates Query caches between router instances", () => {
  const first = getRouter();
  const second = getRouter();
  const queryKey = ["request-data"];

  first.options.context.queryClient.setQueryData(queryKey, "first request");

  expect(first.options.context.queryClient.getQueryData(queryKey)).toBe("first request");
  expect(second.options.context.queryClient.getQueryData(queryKey)).toBeUndefined();
});
