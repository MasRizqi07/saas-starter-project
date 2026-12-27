export const trackEvent = (
  eventName: string,
  properties?: Record<string, unknown>
) => {
  if (typeof window === "undefined") return;
  if (process.env.NODE_ENV === "development") {
    console.info("[Analytics]", eventName, properties ?? {});
  }
};

export const trackPageView = (page: string) => {
  trackEvent("page_view", { page });
};
