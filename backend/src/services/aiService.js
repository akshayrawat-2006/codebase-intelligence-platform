function getAiServiceUrl() {
  const url = process.env.AI_SERVICE_URL || "http://localhost:8000";
  return url.replace(/\/+$/, "");
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(url, options, maxAttempts = 10) {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await fetch(url, options);
      const isColdStart = [502, 503, 504].includes(response.status);
      if (!isColdStart || attempt === maxAttempts) {
        return response;
      }
    } catch (err) {
      if (attempt === maxAttempts) {
        throw err;
      }
    }
    // Wait briefly while Render's free AI service finishes waking up
    await sleep(6000);
  }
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

export async function ingestRepository(
  repositoryId,
  { localPath = null, url = null, files = null } = {}
) {
  const response = await fetchWithRetry(`${getAiServiceUrl()}/ingest`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      repository_id: repositoryId,
      local_path: localPath,
      url,
      files,
    }),
  });

  return parseResponse(response, "AI service failed to ingest repository");
}

export async function askRepository(repositoryId, question, topK = 5) {
  const response = await fetchWithRetry(`${getAiServiceUrl()}/ask`, {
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
