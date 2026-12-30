function getAiServiceUrl() {
  const url = process.env.AI_SERVICE_URL || "http://localhost:8000";
  return url.replace(/\/+$/, "");
}

async function parseResponse(response, fallbackMessage) {
  const text = await response.text();
  let data = null;

  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(
      `AI service (${response.url}) returned HTTP ${response.status} instead of JSON`
    );
  }

  if (!response.ok) {
    const detail =
      typeof data.detail === "string"
        ? data.detail
        : data.detail
        ? JSON.stringify(data.detail)
        : fallbackMessage;
    throw new Error(detail);
  }
  return data;
}

export async function ingestRepository(repositoryId, { localPath = null, url = null } = {}) {
  const response = await fetch(`${getAiServiceUrl()}/ingest`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      repository_id: repositoryId,
      local_path: localPath,
      url,
    }),
  });

  return parseResponse(response, "AI service failed to ingest repository");
}

export async function askRepository(repositoryId, question, topK = 5) {
  const response = await fetch(`${getAiServiceUrl()}/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      repository_id: repositoryId,
      question,
      top_k: topK,
    }),
  });

  return parseResponse(response, "AI service failed to answer question");
}
