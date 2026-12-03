import { describe, expect, it, vi } from "vitest";
import { downloadArtifact } from "./download";

describe("browser report download", () => {
  it("clicks a temporary link and always revokes its object URL", () => {
    vi.useFakeTimers();
    const createObjectURL = vi.fn(() => "blob:medpriority-report");
    const revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });

    downloadArtifact({
      blob: new Blob(["report"], { type: "text/plain" }),
      fileName: "medpriority-report.csv",
    });

    expect(createObjectURL).toHaveBeenCalledOnce();
    expect(click).toHaveBeenCalledOnce();
    const link = click.mock.instances[0] as HTMLAnchorElement;
    expect(link.download).toBe("medpriority-report.csv");
    expect(link.href).toBe("blob:medpriority-report");
    expect(link.isConnected).toBe(false);
    expect(revokeObjectURL).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:medpriority-report");

    click.mockRestore();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("revokes the object URL when the browser click throws", () => {
    vi.useFakeTimers();
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", {
      createObjectURL: vi.fn(() => "blob:failed-report"),
      revokeObjectURL,
    });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {
      throw new Error("Download blocked");
    });

    expect(() => downloadArtifact({ blob: new Blob(["report"]), fileName: "report.pdf" })).toThrow(
      "Download blocked",
    );
    vi.runAllTimers();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:failed-report");
    expect(document.querySelector('a[download="report.pdf"]')).not.toBeInTheDocument();

    click.mockRestore();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
});
