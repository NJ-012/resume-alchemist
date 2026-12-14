export interface HotKeyword {
    keyword: string;
    present: boolean;
    importance: string;
}

export interface ScoreResponse {
    jd_match_estimate: number;
    matched_keyword_count: number;
    keywords_checked: number;
    hot_keywords: HotKeyword[];
    method: string;
}

const STOP_WORDS = new Set(["the", "and", "or", "to", "a", "in", "for", "of", "with", "on", "as", "an"]);

export function calculateJdMatch(resumeText: string, jobDescription: string): ScoreResponse {
    const originalWords = jobDescription.match(/\b[\w+#.]+\b/g) ?? [];
    const jdWords = originalWords.map((word) => word.toLocaleLowerCase());
    const resumeWords = new Set(resumeText.toLocaleLowerCase().match(/\b[\w+#.]+\b/g) ?? []);
    const frequencies = new Map<string, number>();
    for (const word of jdWords) frequencies.set(word, (frequencies.get(word) ?? 0) + 1);
    const displayWords = new Map<string, string>();
    for (const word of originalWords) {
        const normalized = word.toLocaleLowerCase();
        if (!displayWords.has(normalized)) displayWords.set(normalized, word);
    }
    const keywords = Array.from(frequencies.entries())
        .sort((left, right) => right[1] - left[1])
        .slice(0, 30)
        .filter(([word]) => !STOP_WORDS.has(word))
        .slice(0, 10)
        .map(([word]) => word);
    const hotKeywords = keywords.map((keyword) => ({
        keyword: displayWords.get(keyword) ?? keyword,
        present: resumeWords.has(keyword),
        importance: "JD frequency",
    }));
    const matched = hotKeywords.filter((item) => item.present).length;
    return {
        jd_match_estimate: hotKeywords.length ? Math.round((100 * matched) / hotKeywords.length) : 0,
        matched_keyword_count: matched,
        keywords_checked: hotKeywords.length,
        hot_keywords: hotKeywords,
        method: "JD match estimate: exact token overlap among up to 10 frequent job-description terms; not an ATS score.",
    };
}
