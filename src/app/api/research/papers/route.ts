import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const ARXIV_API = "https://export.arxiv.org/api/query";
const PAGE_SIZE = 20;

type PaperRecord = {
  id: string;
  arxivId: string;
  title: string;
  authors: string[];
  abstract: string;
  published: string;
  updated: string;
  journalReference: string | null;
  doi: string | null;
  absUrl: string;
  pdfUrl: string;
  primaryCategory: string | null;
  categories: string[];
};

function decodeXml(value: string) {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_match, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_match, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function textOnly(value: string) {
  return decodeXml(value.replace(/<[^>]*>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function readElement(xml: string, name: string) {
  const match = xml.match(
    new RegExp("<" + name + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + name + "\\s*>", "i")
  );
  return match ? textOnly(match[1]) : "";
}

function readAttribute(attributes: string, name: string) {
  const match = attributes.match(
    new RegExp("(?:^|\\s)" + name + "\\s*=\\s*\"([^\"]*)\"", "i")
  );
  return match ? decodeXml(match[1]) : "";
}

function parseEntry(entry: string): PaperRecord | null {
  const rawId = readElement(entry, "id");
  const absUrl = rawId.replace(/^http:/i, "https:");
  const idMatch = absUrl.match(/arxiv\.org\/abs\/(.+)$/i);
  const arxivId = idMatch ? idMatch[1].replace(/v\d+$/i, "") : "";
  const title = readElement(entry, "title");
  const abstract = readElement(entry, "summary");

  if (!arxivId || !title) return null;

  const authors = Array.from(
    entry.matchAll(/<author\b[^>]*>([\s\S]*?)<\/author>/gi),
    (match) => readElement(match[1], "name")
  ).filter(Boolean);

  const linkAttributes = Array.from(entry.matchAll(/<link\b([^>]*)\/?\s*>/gi), (match) => match[1]);
  const links = linkAttributes.map((attributes) => ({
    href: readAttribute(attributes, "href").replace(/^http:/i, "https:"),
    title: readAttribute(attributes, "title").toLowerCase(),
    rel: readAttribute(attributes, "rel").toLowerCase(),
  }));
  const pdfLink = links.find((link) => link.title === "pdf" || /\/pdf\//i.test(link.href));

  const categoryAttributes = Array.from(entry.matchAll(/<category\b([^>]*)\/?\s*>/gi), (match) => match[1]);
  const categories = categoryAttributes
    .map((attributes) => readAttribute(attributes, "term"))
    .filter(Boolean);
  const primaryMatch = entry.match(/<arxiv:primary_category\b([^>]*)\/?\s*>/i);

  const rawDoi = readElement(entry, "arxiv:doi");
  const doi = rawDoi
    ? (rawDoi.startsWith("http") ? rawDoi : "https://doi.org/" + rawDoi)
    : null;

  return {
    id: arxivId,
    arxivId,
    title: title.replace(/\s+/g, " "),
    authors: authors.slice(0, 30),
    abstract: abstract.slice(0, 5000),
    published: readElement(entry, "published"),
    updated: readElement(entry, "updated"),
    journalReference: readElement(entry, "arxiv:journal_ref") || null,
    doi,
    absUrl: absUrl || "https://arxiv.org/abs/" + arxivId,
    pdfUrl: pdfLink?.href || "https://arxiv.org/pdf/" + arxivId,
    primaryCategory: primaryMatch ? readAttribute(primaryMatch[1], "term") || null : null,
    categories: categories.slice(0, 8),
  };
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const rawQuery = request.nextUrl.searchParams.get("q") || "";
  const query = rawQuery
    .replace(/[\u0000-\u001f<>"]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (query.length < 2) {
    return NextResponse.json({ error: "Enter at least two characters to search the literature archive." }, { status: 400 });
  }
  if (query.length > 160) {
    return NextResponse.json({ error: "Search phrases must be 160 characters or fewer." }, { status: 400 });
  }

  const requestedPage = Number(request.nextUrl.searchParams.get("page") || "1");
  const page = Number.isInteger(requestedPage) ? Math.min(20, Math.max(1, requestedPage)) : 1;
  const requestedSort = request.nextUrl.searchParams.get("sort");
  const sortBy = requestedSort === "submittedDate" ? "submittedDate" : "relevance";
  const searchQuery = 'all:"' + query + '"';

  const url = new URL(ARXIV_API);
  url.searchParams.set("search_query", searchQuery);
  url.searchParams.set("start", String((page - 1) * PAGE_SIZE));
  url.searchParams.set("max_results", String(PAGE_SIZE));
  url.searchParams.set("sortBy", sortBy);
  url.searchParams.set("sortOrder", "descending");

  try {
    const response = await fetch(url, {
      headers: { Accept: "application/atom+xml" },
      cache: "force-cache",
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(18000),
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: "The arXiv API is temporarily unavailable.", providerStatus: response.status },
        { status: 502 }
      );
    }

    const xml = await response.text();
    const entryMatches = Array.from(xml.matchAll(/<entry\b[^>]*>([\s\S]*?)<\/entry>/gi));
    const results = entryMatches
      .map((match) => parseEntry(match[1]))
      .filter((paper): paper is PaperRecord => paper !== null);

    const totalMatch = xml.match(/<opensearch:totalResults\b[^>]*>([\s\S]*?)<\/opensearch:totalResults>/i);
    const totalResults = totalMatch ? Number(textOnly(totalMatch[1])) || 0 : results.length;

    return NextResponse.json(
      {
        success: true,
        query,
        page,
        pageSize: PAGE_SIZE,
        totalResults,
        hasMore: page * PAGE_SIZE < totalResults && results.length > 0,
        source: "arXiv API",
        retrievedAt: new Date().toISOString(),
        results,
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (cause) {
    const timedOut = cause instanceof Error && cause.name === "TimeoutError";
    return NextResponse.json(
      { error: timedOut ? "The arXiv search timed out. Try again shortly." : "Unable to retrieve arXiv literature records." },
      { status: timedOut ? 504 : 503 }
    );
  }
}
