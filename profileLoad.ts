const profileLoads = new Map<string, { at: number; promise: Promise<void> }>();

/** One in-flight profile read per person. A fresh save can ask again. */
export function shareProfileLoad(id: string, fresh: boolean, run: () => Promise<void>): Promise<void> {
  const existing = profileLoads.get(id);
  if (!fresh && existing && Date.now() - existing.at < 5000) return existing.promise;
  const promise = run().catch((error) => {
    const current = profileLoads.get(id);
    if (current?.promise === promise) profileLoads.delete(id);
    throw error;
  });
  profileLoads.set(id, { at: Date.now(), promise });
  return promise;
}
