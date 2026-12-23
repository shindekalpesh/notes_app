import { useCallback, useEffect, useState } from "react";
import api from "../api";
import { useAuth } from "../auth.jsx";

const PAGE_SIZE = 10; // keep in sync with PAGE_SIZE in backend settings
const EMPTY = { id: null, title: "", content: "", is_pinned: false };

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });

export default function NotesPage() {
  const { user, logout } = useAuth();
  const [notes, setNotes] = useState([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState(EMPTY);
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  // debounce the search box, and go back to page 1 when the term changes
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(query);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const load = useCallback(async () => {
    const { data } = await api.get("/notes/", { params: { page, search: search || undefined } });
    setNotes(data.results);
    setCount(data.count);
  }, [page, search]);

  useEffect(() => {
    load().catch(() => setStatus("Couldn't load your notes."));
  }, [load]);

  const totalPages = Math.max(1, Math.ceil(count / PAGE_SIZE));

  function confirmDiscard() {
    return !dirty || window.confirm("Discard your unsaved changes?");
  }

  function open(note) {
    if (!confirmDiscard()) return;
    setDraft(note);
    setDirty(false);
    setStatus("");
  }

  function startNew() {
    if (!confirmDiscard()) return;
    setDraft(EMPTY);
    setDirty(false);
    setStatus("");
  }

  function edit(patch) {
    setDraft((d) => ({ ...d, ...patch }));
    setDirty(true);
    setStatus("");
  }

  async function save() {
    if (!draft.title.trim()) {
      setStatus("Add a title before saving.");
      return;
    }
    setBusy(true);
    try {
      const body = { title: draft.title, content: draft.content, is_pinned: draft.is_pinned };
      const { data } = draft.id
        ? await api.put(`/notes/${draft.id}/`, body)
        : await api.post("/notes/", body);
      setDraft(data);
      setDirty(false);
      setStatus("Saved");
      await load();
    } catch {
      setStatus("Couldn't save. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!draft.id || !window.confirm(`Delete “${draft.title}”? This can't be undone.`)) return;
    setBusy(true);
    try {
      await api.delete(`/notes/${draft.id}/`);
      setDraft(EMPTY);
      setDirty(false);
      setStatus("Deleted");
      // if that was the last note on this page, step back one page
      if (notes.length === 1 && page > 1) setPage(page - 1);
      else await load();
    } catch {
      setStatus("Couldn't delete. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <header className="side-head">
          <h1>Notes</h1>
          <button className="primary small" onClick={startNew}>New note</button>
        </header>

        <input
          className="search"
          type="search"
          placeholder="Search notes"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search notes"
        />

        <ul className="note-list">
          {notes.map((n) => (
            <li key={n.id}>
              <button
                className={`note-item ${draft.id === n.id ? "active" : ""}`}
                onClick={() => open(n)}
              >
                <span className="note-title">
                  {n.is_pinned && <span className="pin" title="Pinned" aria-label="Pinned" />}
                  {n.title}
                </span>
                <span className="note-snippet">{n.content || "No content"}</span>
                <span className="note-date">{formatDate(n.updated_at)}</span>
              </button>
            </li>
          ))}
          {notes.length === 0 && (
            <li className="empty">
              {search ? `No notes match “${search}”.` : "No notes yet. Choose New note to write your first."}
            </li>
          )}
        </ul>

        <nav className="pager" aria-label="Pagination">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span>{page} of {totalPages}</span>
          <button disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next</button>
        </nav>

        <footer className="side-foot">
          <span>{user.username}</span>
          <button className="link" onClick={logout}>Sign out</button>
        </footer>
      </aside>

      <main className="editor">
        <input
          className="title-input"
          placeholder="Title"
          value={draft.title}
          maxLength={200}
          onChange={(e) => edit({ title: e.target.value })}
        />
        <textarea
          className="body-input"
          placeholder="Start writing…"
          value={draft.content}
          onChange={(e) => edit({ content: e.target.value })}
        />
        <div className="toolbar">
          <label className="check">
            <input
              type="checkbox"
              checked={draft.is_pinned}
              onChange={(e) => edit({ is_pinned: e.target.checked })}
            />
            Pin to top
          </label>
          <span className="status" role="status">{dirty ? "Unsaved changes" : status}</span>
          {draft.id && (
            <button className="danger" onClick={remove} disabled={busy}>Delete</button>
          )}
          <button className="primary" onClick={save} disabled={busy || (!dirty && draft.id)}>
            Save note
          </button>
        </div>
      </main>
    </div>
  );
}
