import { useEffect, useState } from "react";
import type { SessionMeta } from "../db";
import { formatDate, formatDuration, formatSize } from "../format";

interface DashboardProps {
  sessions: SessionMeta[];
  loading: boolean;
  onNewSession: () => void;
  removeSession: (id: string) => Promise<void>;
  renameSession: (id: string, name: string) => Promise<void>;
  getSessionBlob: (id: string) => Promise<Blob | undefined>;
}

export function Dashboard({
  sessions,
  loading,
  onNewSession,
  removeSession,
  renameSession,
  getSessionBlob,
}: DashboardProps) {
  const [playing, setPlaying] = useState<{ meta: SessionMeta; url: string } | null>(
    null,
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");

  const openPlayer = async (meta: SessionMeta) => {
    const blob = await getSessionBlob(meta.id);
    if (!blob) return;
    setPlaying({ meta, url: URL.createObjectURL(blob) });
  };

  const closePlayer = () => {
    setPlaying((p) => {
      if (p) URL.revokeObjectURL(p.url);
      return null;
    });
  };

  const download = async (meta: SessionMeta) => {
    const blob = await getSessionBlob(meta.id);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${meta.name.replace(/[^\w.-]+/g, "_")}.webm`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const startRename = (meta: SessionMeta) => {
    setEditingId(meta.id);
    setDraftName(meta.name);
  };
  const commitRename = async () => {
    if (editingId && draftName.trim()) {
      await renameSession(editingId, draftName.trim());
    }
    setEditingId(null);
  };

  // Clean up any open object URL when unmounting.
  useEffect(() => () => closePlayer(), []);

  const totalSize = sessions.reduce((n, s) => n + s.size, 0);

  return (
    <div className="dashboard">
      <header className="dash-topbar">
        <div className="brand">
          <span className="dot" />
          Screen Studio
        </div>
        <button className="btn record" onClick={onNewSession}>
          ● New session
        </button>
      </header>

      <main className="dash-main">
        <div className="dash-headline">
          <div>
            <h1>Your sessions</h1>
            <p className="muted-line">
              {loading
                ? "Loading…"
                : sessions.length === 0
                  ? "No recordings yet."
                  : `${sessions.length} recording${sessions.length === 1 ? "" : "s"} · ${formatSize(totalSize)}`}
            </p>
          </div>
        </div>

        {!loading && sessions.length === 0 && (
          <div className="empty-state">
            <div className="empty-icon">🎬</div>
            <h2>Record your first session</h2>
            <p className="muted-line">
              Capture your screen and camera together, style the layout, and your
              recording will appear here.
            </p>
            <button className="btn record" onClick={onNewSession}>
              ● Start recording
            </button>
          </div>
        )}

        {sessions.length > 0 && (
          <div className="session-grid">
            {sessions.map((s) => (
              <div className="session-card" key={s.id}>
                <button
                  className="thumb"
                  onClick={() => openPlayer(s)}
                  aria-label={`Play ${s.name}`}
                >
                  {s.thumbnail ? (
                    <img src={s.thumbnail} alt="" />
                  ) : (
                    <div className="thumb-fallback">🎥</div>
                  )}
                  <span className="thumb-duration">
                    {formatDuration(s.durationMs)}
                  </span>
                  <span className="thumb-play">▶</span>
                </button>
                <div className="card-body">
                  {editingId === s.id ? (
                    <input
                      className="rename-input"
                      value={draftName}
                      autoFocus
                      onChange={(e) => setDraftName(e.target.value)}
                      onBlur={commitRename}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") commitRename();
                        if (e.key === "Escape") setEditingId(null);
                      }}
                    />
                  ) : (
                    <button
                      className="card-title"
                      onClick={() => startRename(s)}
                      title="Click to rename"
                    >
                      {s.name}
                    </button>
                  )}
                  <div className="card-meta">
                    {formatDate(s.createdAt)} · {formatSize(s.size)}
                  </div>
                  <div className="card-actions">
                    <button className="mini-btn" onClick={() => openPlayer(s)}>
                      Play
                    </button>
                    <button className="mini-btn" onClick={() => download(s)}>
                      Download
                    </button>
                    <button
                      className="mini-btn ghost"
                      onClick={() => {
                        if (confirm(`Delete "${s.name}"?`)) removeSession(s.id);
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {playing && (
        <div
          className="result-overlay"
          role="dialog"
          aria-label="Session player"
          onClick={closePlayer}
        >
          <div className="result-card" onClick={(e) => e.stopPropagation()}>
            <header className="result-card-head">
              <div className="result-meta">
                <strong>{playing.meta.name}</strong>
                <span>
                  {formatDate(playing.meta.createdAt)} ·{" "}
                  {formatDuration(playing.meta.durationMs)}
                </span>
              </div>
              <button className="icon-btn" aria-label="Close" onClick={closePlayer}>
                ✕
              </button>
            </header>
            <video className="result-preview" src={playing.url} controls autoPlay />
            <div className="result-actions">
              <button
                className="btn primary"
                onClick={() => download(playing.meta)}
              >
                ↓ Download
              </button>
              <button className="btn ghost" onClick={closePlayer}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
