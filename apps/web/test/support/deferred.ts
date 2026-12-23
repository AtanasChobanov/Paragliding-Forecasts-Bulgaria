interface Deferred {
  readonly promise: Promise<void>;
  readonly resolve: () => void;
}

export const createDeferred = (): Deferred => {
  let resolvePromise: () => void = () => {
    // Replaced synchronously by the Promise constructor.
  };
  const promise = new Promise<void>((resolve) => {
    resolvePromise = resolve;
  });

  return { promise, resolve: resolvePromise };
};
