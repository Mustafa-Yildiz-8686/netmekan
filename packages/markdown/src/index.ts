import hljs from "highlight.js";
import MarkdownIt from "markdown-it";
import taskLists from "markdown-it-task-lists";
import sanitizeHtml from "sanitize-html";

const USERNAME_RE = /^[a-zA-Z0-9_.çğıöşüÇĞİÖŞÜ]{3,24}/u;

const EMOJI: Record<string, string> = {
  smile: "😄",
  grin: "😁",
  laugh: "😂",
  wink: "😉",
  heart: "❤️",
  thumbsup: "👍",
  thumbsdown: "👎",
  fire: "🔥",
  tada: "🎉",
  thinking: "🤔",
  cry: "😢",
  angry: "😠",
  wave: "👋",
  eyes: "👀",
  rocket: "🚀",
  coffee: "☕",
  beer: "🍺",
  cat: "🐈",
  dog: "🐕",
  question: "❓",
  exclamation: "❗",
};

const md = new MarkdownIt({
  html: false,
  linkify: true,
  breaks: true,
  typographer: false,
  highlight(code, language) {
    if (language && hljs.getLanguage(language)) {
      return `<pre class="hljs"><code>${hljs.highlight(code, { language }).value}</code></pre>`;
    }
    return `<pre class="hljs"><code>${hljs.highlightAuto(code).value}</code></pre>`;
  },
});

md.use(taskLists, { enabled: false, label: true });

// @mention, but never inside an email address (linkify handles those) or a word.
md.inline.ruler.before("emphasis", "mention", (state, silent) => {
  const start = state.pos;
  if (state.src.charCodeAt(start) !== 0x40 /* @ */) return false;
  const previous = start > 0 ? (state.src[start - 1] ?? "") : "";
  if (previous && /[\w.@-]/.test(previous)) return false;
  const match = USERNAME_RE.exec(state.src.slice(start + 1));
  if (!match?.[0]) return false;
  if (!silent) {
    const html = md.utils.escapeHtml(match[0]);
    const token = state.push("html_inline", "", 0);
    token.content = `<a class="mention" href="/u/${encodeURIComponent(match[0])}">@${html}</a>`;
  }
  state.pos = start + 1 + match[0].length;
  return true;
});

// :emoji: shortcodes. Unknown shortcodes are left as literal text.
md.inline.ruler.before("emphasis", "emoji", (state, silent) => {
  const match = /^:([a-z0-9_+-]{2,32}):/i.exec(state.src.slice(state.pos));
  if (!match) return false;
  const value = EMOJI[match[1]!.toLowerCase()];
  if (!value) return false;
  if (!silent) {
    const token = state.push("text", "", 0);
    token.content = value;
  }
  state.pos += match[0].length;
  return true;
});

const SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    "p",
    "br",
    "hr",
    "strong",
    "em",
    "del",
    "s",
    "code",
    "pre",
    "blockquote",
    "ul",
    "ol",
    "li",
    "a",
    "img",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "table",
    "thead",
    "tbody",
    "tr",
    "th",
    "td",
    "span",
    "input",
  ],
  allowedAttributes: {
    a: ["href", "class", "rel", "target"],
    img: ["src", "alt", "width", "height", "loading"],
    code: ["class"],
    pre: ["class"],
    span: ["class"],
    input: ["type", "checked", "disabled"],
    li: ["class"],
    th: ["align"],
    td: ["align"],
  },
  allowedClasses: {
    a: ["mention"],
    code: ["hljs", "language-*"],
    pre: ["hljs"],
    span: ["hljs-*"],
    li: ["task-list-item"],
  },
  allowedSchemes: ["http", "https", "mailto"],
  allowProtocolRelative: false,
  transformTags: {
    a: (tagName, attribs) => ({
      tagName,
      attribs: {
        ...attribs,
        rel: "nofollow noopener noreferrer",
        ...(attribs.href?.startsWith("/") ? {} : { target: "_blank" }),
      },
    }),
  },
  exclusiveFilter: (frame) =>
    frame.tag === "img" &&
    !/^\/api\/v1\/media\/[A-Za-z0-9-]+\/[A-Za-z0-9_-]+/.test(frame.attribs.src ?? ""),
};

export function renderMarkdown(source: string): string {
  return sanitizeHtml(md.render(source), SANITIZE_OPTIONS);
}

/** Plain text used for search vectors, excerpts and notifications. */
export function markdownToPlainText(source: string): string {
  const html = renderMarkdown(source);
  return sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} })
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function excerptFromMarkdown(source: string, maxLength = 200): string {
  const plain = markdownToPlainText(source);
  return plain.length > maxLength ? `${plain.slice(0, maxLength - 1).trimEnd()}…` : plain;
}

export function extractMentions(source: string): string[] {
  const matches = source.matchAll(/(^|[^\w.@])@([a-zA-Z0-9_.çğıöşüÇĞİÖŞÜ]{3,24})/gu);
  return [...new Set([...matches].map((match) => match[2]!))];
}

export * from "./sozluk";
