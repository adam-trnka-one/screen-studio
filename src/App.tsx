import { useState } from "react";
import { Dashboard } from "./components/Dashboard";
import { Studio } from "./components/Studio";
import { useSessions } from "./hooks/useSessions";

type View = "dashboard" | "studio";

export default function App() {
  const [view, setView] = useState<View>("dashboard");
  const {
    sessions,
    loading,
    addSession,
    removeSession,
    renameSession,
    getSessionBlob,
    refresh,
  } = useSessions();

  if (view === "studio") {
    return (
      <Studio
        onExit={() => {
          refresh();
          setView("dashboard");
        }}
        addSession={addSession}
        removeSession={removeSession}
      />
    );
  }

  return (
    <Dashboard
      sessions={sessions}
      loading={loading}
      onNewSession={() => setView("studio")}
      removeSession={removeSession}
      renameSession={renameSession}
      getSessionBlob={getSessionBlob}
    />
  );
}
