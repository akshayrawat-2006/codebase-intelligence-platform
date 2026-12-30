function getAiServiceUrl() {
  return process.env.AI_SERVICE_URL || "http://localhost:8000";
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

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.detail || "AI service failed to ingest repository");
  }
  return data;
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

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.detail || "AI service failed to answer question");
  }
  return data;
}
