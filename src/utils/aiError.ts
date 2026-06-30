export const getAIErrorMessage = (err: any): string => {
  try {
    // Check if the error message is a JSON string (typical for Gemini SDK 429s)
    if (err.message && err.message.startsWith('{')) {
      const parsed = JSON.parse(err.message);
      if (parsed.error?.code === 429 || parsed.error?.status === 'RESOURCE_EXHAUSTED') {
        return "AI Quota Exceeded: The free tier limit has been reached. Please wait a minute and try again.";
      }
      return parsed.error?.message || "An unexpected AI service error occurred.";
    }
  } catch (parseError) {
    // If it's not valid JSON, ignore and fall back
  }

  // Handle standard HTTP 429 status codes if present
  if (err.status === 429 || err.code === 429 || (err.message && err.message.includes('429'))) {
    return "AI Quota Exceeded: The free tier limit has been reached. Please wait a minute and try again.";
  }

  return err.message || 'Failed to communicate with AI service.';
};
