import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

// Tests must use fixtures, never the configured live Supabase project.
beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.reject(new Error("Unexpected network request in test"))),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
