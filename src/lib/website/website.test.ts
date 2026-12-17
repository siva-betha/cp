import { describe, expect, it } from "vitest";
import { analyzeWebsiteColors } from "./analyze";
import { isPublicIp } from "./ip-classifier";
import { validateExtractUrl } from "./url-guard";

describe("isPublicIp", () => {
  it.each([
    "127.0.0.1",
    "10.0.0.1",
    "172.16.0.1",
    "172.31.255.254",
    "192.168.1.1",
    "100.64.0.1",
    "169.254.169.254",
    "0.0.0.0",
    "224.0.0.1",
    "::1",
    "::",
    "fe80::1",
    "fc00::1",
    "fd12:3456::1",
    "::ffff:127.0.0.1",
    "::ffff:169.254.169.254",
    "::ffff:10.0.0.1",
  ])("rejects non-public IP %s", (ip) => {
    expect(isPublicIp(ip)).toBe(false);
  });

  it.each(["93.184.216.34", "1.1.1.1", "8.8.8.8", "2606:4700:4700::1111"])(
    "allows public IP %s",
    (ip) => {
      expect(isPublicIp(ip)).toBe(true);
    },
  );
});

describe("validateExtractUrl", () => {
  it("accepts standard https and http URLs", () => {
    const res = validateExtractUrl("https://example.com/about");
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.hostname).toBe("example.com");
      expect(res.port).toBe(443);
    }
  });

  it("rejects non-http protocols, non-standard ports, credentials, and localhost", () => {
    expect(validateExtractUrl("file:///etc/passwd").ok).toBe(false);
    expect(validateExtractUrl("ftp://example.com").ok).toBe(false);
    expect(validateExtractUrl("https://user:pass@example.com").ok).toBe(false);
    expect(validateExtractUrl("https://example.com:8080").ok).toBe(false);
    expect(validateExtractUrl("http://localhost:80").ok).toBe(false);
    expect(validateExtractUrl("http://169.254.169.254/latest").ok).toBe(false);
  });
});

describe("analyzeWebsiteColors", () => {
  it("merges near-duplicates and assigns semantic roles", () => {
    const result = analyzeWebsiteColors([
      { value: "rgb(255, 255, 255)", kind: "background", weight: 50000 },
      { value: "#fefefe", kind: "background", weight: 1000 },
      { value: "#111827", kind: "text", weight: 8000 },
      { value: "#3b82f6", kind: "background", weight: 2000 },
    ]);
    expect(result).toHaveLength(3);
    expect(result[0]!.role).toBe("background");
    expect(result[1]!.role).toBe("text");
    expect(result[2]!.role).toBe("accent");
  });
});
