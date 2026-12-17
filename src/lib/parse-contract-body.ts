export type ContractArticle = {
  heading: string;
  paragraphs: string[];
};

const ARTICLE_LINE =
  /^(?:제\s*\d+\s*조(?:\s*\([^)]+\))?|\d+\.\s+\S+)/;

export function parseContractArticles(body: string): ContractArticle[] {
  const lines = body.split(/\r?\n/);
  const articles: ContractArticle[] = [];
  let current: ContractArticle | null = null;

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) {
      if (current && current.paragraphs.length > 0) {
        const last = current.paragraphs[current.paragraphs.length - 1];
        if (last !== "") current.paragraphs.push("");
      }
      continue;
    }

    if (ARTICLE_LINE.test(trimmed)) {
      if (current) articles.push(current);
      current = { heading: trimmed, paragraphs: [] };
      continue;
    }

    if (!current) {
      current = { heading: "", paragraphs: [trimmed] };
    } else {
      current.paragraphs.push(trimmed);
    }
  }

  if (current) articles.push(current);
  return articles;
}

/** 본문 첫 줄이 제목과 같으면 조항 파싱 시 제외 */
export function articlesForDocument(
  body: string,
  title: string,
): ContractArticle[] {
  const articles = parseContractArticles(body);
  if (articles.length === 1 && !articles[0].heading && articles[0].paragraphs.length === 1) {
    const only = articles[0].paragraphs[0] ?? "";
    if (only.trim() === title.trim()) return [];
  }
  if (
    articles[0]?.heading === "" &&
    articles[0].paragraphs[0]?.trim() === title.trim()
  ) {
    const [, ...rest] = articles;
    return rest;
  }
  return articles;
}