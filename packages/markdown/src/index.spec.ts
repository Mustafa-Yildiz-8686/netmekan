import { describe, expect, it } from "vitest";
import {
  excerptFromMarkdown,
  extractMentions,
  markdownToPlainText,
  renderMarkdown,
} from "./index.js";

const dangerous = [
  "<script>alert(1)</script>",
  '<img src=x onerror="alert(1)">',
  '<a href="javascript:alert(1)">click</a>',
  '<iframe src="https://evil.example"></iframe>',
  '<svg onload="alert(1)"><circle /></svg>',
  "<math><mtext><script>alert(1)</script></mtext></math>",
  '<div style="background:url(javascript:alert(1))">x</div>',
  "[click](javascript:alert(1))",
  "![x](data:image/svg+xml;base64,PHN2Zz48c2NyaXB0PmFsZXJ0KDEpPC9zY3JpcHQ+PC9zdmc+)",
  '<a href="//evil.example">protocol relative</a>',
  '<p onclick="alert(1)">handler</p>',
  "<style>body{display:none}</style>",
  '<form action="https://evil.example"><input name="x"></form>',
  '<object data="https://evil.example"></object>',
  '<embed src="https://evil.example">',
];

describe("renderMarkdown", () => {
  for (const payload of dangerous) {
    it(`neutralises ${payload.slice(0, 40)}`, () => {
      const html = renderMarkdown(payload);
      expect(html).not.toMatch(/<script|<iframe|<svg|<math|<style|<form|<object|<embed/i);
      expect(html).not.toMatch(/<[^>]+\son\w+\s*=/i);
      expect(html).not.toMatch(/<a[^>]+href="(?:javascript|data):/i);
    });
  }

  it("renders GFM, mentions, emoji and safe code", () => {
    const html = renderMarkdown(
      "Merhaba @owner, :fire:\n\n- [x] görev\n- [ ] diğer\n\n```ts\nconst x = 1;\n```",
    );
    expect(html).toContain('href="/u/owner"');
    expect(html).toContain("🔥");
    expect(html).toContain("<pre");
    expect(html).toContain("const");
    expect(html).toContain("checkbox");
  });

  it("allows only media URLs from this API as images", () => {
    expect(renderMarkdown("![alt](/api/v1/media/public/abc/128)")).toContain("<img");
    expect(renderMarkdown("![alt](https://evil.example/tracker.png)")).not.toContain("<img");
  });

  it("does not turn an email address into a mention", () => {
    const html = renderMarkdown("mail me at test@example.com");
    expect(html).not.toContain("/u/example.com");
  });

  it("produces plain text and excerpts", () => {
    expect(markdownToPlainText("**bold** and [link](https://example.com)")).toBe("bold and link");
    expect(excerptFromMarkdown("a".repeat(300), 20)).toHaveLength(20);
  });

  it("extracts unique mentions", () => {
    expect(extractMentions("@ali and @veli, @ali")).toEqual(["ali", "veli"]);
  });
});
