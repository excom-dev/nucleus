import fs from "node:fs";
import process from "node:process";

const sarifPath = process.env.SARIF_PATH;
const prNumber = process.env.PR_NUMBER;
const githubRepository = process.env.GITHUB_REPOSITORY;
const githubToken = process.env.GITHUB_TOKEN;
const githubApiUrl = process.env.GITHUB_API_URL || "https://api.github.com";

if (!sarifPath || !fs.existsSync(sarifPath)) {
  console.warn(`SARIF not found at ${sarifPath}`);
  process.exit(0);
}

if (!prNumber || !githubRepository || !githubToken) {
  console.warn("Missing required GitHub env vars for commenting.");
  process.exit(0);
}

const [owner, repo] = githubRepository.split("/");
const marker = "<!-- grype-sarif-summary -->";

const sarif = JSON.parse(fs.readFileSync(sarifPath, "utf8"));
const results = (sarif.runs || []).flatMap((run) => run.results || []);
const counts = results.reduce(
  (acc, result) => {
    const level = result.level || "unknown";
    acc[level] = (acc[level] || 0) + 1;
    return acc;
  },
  { error: 0, warning: 0, note: 0, unknown: 0 },
);

const total = results.length;
const body = [
  marker,
  "## SAST Scan Summary",
  "",
  `Total findings: **${total}**`,
  "",
  `- Errors: **${counts.error}**`,
  `- Warnings: **${counts.warning}**`,
  `- Notes: **${counts.note}**`,
  `- Unknown: **${counts.unknown}**`,
].join("\n");

async function githubRequest(path, options) {
  const response = await fetch(`${githubApiUrl}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${githubToken}`,
      "Content-Type": "application/json",
      Accept: "application/vnd.github+json",
      ...(options?.headers || {}),
    },
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`GitHub API error ${response.status}: ${text}`);
  }

  return response.json();
}

const comments = await githubRequest(
  `/repos/${owner}/${repo}/issues/${prNumber}/comments`,
  { method: "GET" },
);
const existing = comments.find((comment) => comment.body?.includes(marker));

if (existing) {
  await githubRequest(
    `/repos/${owner}/${repo}/issues/comments/${existing.id}`,
    { method: "PATCH", body: JSON.stringify({ body }) },
  );
} else {
  await githubRequest(
    `/repos/${owner}/${repo}/issues/${prNumber}/comments`,
    { method: "POST", body: JSON.stringify({ body }) },
  );
}
