// @vitest-environment node

import { describe, expect, it } from "vitest";
import { createPdfArtifact, createPdfFileName } from "./pdf";

describe("PDF module SSR safety", () => {
  it("can be imported without browser globals or loading the PDF runtime", () => {
    expect(typeof window).toBe("undefined");
    expect(typeof document).toBe("undefined");
    expect(typeof createPdfArtifact).toBe("function");
    expect(typeof createPdfFileName).toBe("function");
  });
});
