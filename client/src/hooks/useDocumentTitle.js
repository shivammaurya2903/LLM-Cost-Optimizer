import { useEffect } from 'react';

const BASE_TITLE = 'TokenPilot — LLM API cost optimizer';

/**
 * Keeps the browser tab title in sync with the active page.
 * @param {string} [title] page title; omitted for the marketing default
 */
export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · TokenPilot` : BASE_TITLE;
  }, [title]);
}
