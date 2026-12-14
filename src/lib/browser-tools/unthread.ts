export interface UnthreadResult {
  article: string;
  postCount: number;
}

const NOISE_LINE_PATTERNS = [
  /^(?:show this thread|show more|read more|view replies|translate post)$/i,
  /^replying to\s+@[\w.]+/i,
  /^(?:\d{1,2}:\d{2}\s*(?:AM|PM)?(?:\s*[·•]\s*.*)?)$/i,
  /^(?:\d+\s*(?:retweets?|reposts?|likes?|replies|bookmarks?|views?))$/i,
];

export function unthreadText(raw: string): UnthreadResult {
  const normalized = raw.replace(/\r\n/g, "\n").trim();
  if (!normalized) {
    return { article: "", postCount: 0 };
  }

  // Split by blank lines or explicit divider lines
  const rawChunks = normalized
    .split(/\n{2,}|\n---+\n/g)
    .map((c) => c.trim())
    .filter(Boolean);

  const cleanedParagraphs: string[] = [];

  for (const chunk of rawChunks) {
    const lines = chunk
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => {
        if (!line) return false;
        if (NOISE_LINE_PATTERNS.some((re) => re.test(line))) return false;
        if (/^@[\w.]+$/.test(line)) return false;
        return true;
      })
      .map((line) => {
        // Strip leading thread counters like "1/4", "(2/8)", "[3/5]", "1/", "1."
        let s = line
          .replace(/^(?:\(|\[)?\d{1,3}\s*\/\s*\d{1,3}(?:\)|\])?[\s:.\-–—]*/g, "")
          .replace(/^\d{1,3}\/\s+/g, "")
          .replace(/^🧵\s*/g, "")
          .replace(/\s*👇\s*$/g, "")
          .trim();

        // Strip trailing thread markers like "(1/4)" or "1/4"
        s = s.replace(/\s*(?:\(|\[)?\d{1,3}\s*\/\s*\d{1,3}(?:\)|\])?$/g, "").trim();
        return s;
      })
      .filter(Boolean);

    if (lines.length > 0) {
      cleanedParagraphs.push(lines.join("\n"));
    }
  }

  return {
    article: cleanedParagraphs.join("\n\n"),
    postCount: rawChunks.length,
  };
}
