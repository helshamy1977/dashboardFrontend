"use client";

import { createContext, useContext } from "react";

/**
 * Context for embed mode detection.
 * Used to conditionally hide/show UI elements in embed mode.
 */
const EmbedContext = createContext({
  isEmbed: false,
  hideFilters: false,
  hideTitle: false,
  hideEdit: false,
  token: null,
  autoRefresh: 0,
});

export function useEmbed() {
  return useContext(EmbedContext);
}

export function EmbedProvider({ children, value }) {
  return (
    <EmbedContext.Provider value={value}>
      {children}
    </EmbedContext.Provider>
  );
}

export default EmbedContext;


