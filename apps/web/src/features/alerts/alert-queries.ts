import { infiniteQueryOptions } from "@tanstack/react-query";

export const watchlistKey = ["watchlist"] as const;
export const alertRefreshPolicy = { staleTime: 30_000, refetchOnWindowFocus: "always" } as const;

export const alertPageOptions = <Page extends { readonly nextCursor: string | null }>(
  list: "unread" | "history",
  read: (signal: AbortSignal, cursor?: string) => Promise<Page>,
) =>
  infiniteQueryOptions({
    ...alertRefreshPolicy,
    queryKey: [...watchlistKey, list],
    queryFn: ({ pageParam, signal }) => read(signal, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });
