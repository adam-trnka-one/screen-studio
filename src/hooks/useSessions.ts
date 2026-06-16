import { useCallback, useEffect, useState } from "react";
import {
  deleteSession as dbDelete,
  listSessions,
  renameSession as dbRename,
  saveSession,
  getSessionBlob,
  type NewSession,
  type SessionMeta,
} from "../db";

/** Loads and mutates the persisted recording library. */
export function useSessions() {
  const [sessions, setSessions] = useState<SessionMeta[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      setSessions(await listSessions());
    } catch {
      setSessions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const addSession = useCallback(
    async (input: NewSession): Promise<SessionMeta> => {
      const meta = await saveSession(input);
      await refresh();
      return meta;
    },
    [refresh],
  );

  const removeSession = useCallback(
    async (id: string) => {
      await dbDelete(id);
      await refresh();
    },
    [refresh],
  );

  const renameSession = useCallback(
    async (id: string, name: string) => {
      await dbRename(id, name);
      await refresh();
    },
    [refresh],
  );

  return {
    sessions,
    loading,
    addSession,
    removeSession,
    renameSession,
    getSessionBlob,
    refresh,
  };
}
