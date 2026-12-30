
function getAiServiceUrl() {
  return process.env.AI_SERVICE_URL || "http://localhost:8000";
}

async function readResponse(response, serviceName) {
  const text = await response.text();

  let data;

  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(
      `${serviceName} returned a non-JSON response (HTTP ${response.status}): ${text.slice(0, 200)}`
    );
  }

  if (!response.ok) {
    throw new Error(
      data.detail || `${serviceName} request failed`
    );
  }

  return data;
}

export async function ingestRepository(repositoryId, url) {
  const response = await fetch(`${getAiServiceUrl()}/ingest`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      repository_id: repositoryId,
      url,
    }),
  });

  return readResponse(response, "AI service");
}

export async function askRepository(repositoryId, question, topK = 5) {
  const response = await fetch(`${getAiServiceUrl()}/ask`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      repository_id: repositoryId,
      question,
      top_k: topK,
    }),
  });

  return readResponse(response, "AI service");
}
