const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '';

/**
 * Shortens the given URL using the backend API.
 *
 * @param {string} originalUrl - The original URL to shorten.
 * @returns {Promise<any>} Parsed JSON response from the server.
 */
export async function shortenUrl(originalUrl) {
  let response;
  try {
    response = await fetch(`${BASE_URL}/api/shorten`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ originalUrl }),
    });
  } catch {
    throw new Error('Could not reach the server');
  }

  if (response.ok) {
    return response.json();
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('Something went wrong');
  }

  throw new Error(data?.error || 'Something went wrong');
}
