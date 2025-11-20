// src/components/Performance.jsx
import React, { useEffect, useState } from "react";
import API from "../api/api";
import ManagerFeedback from "./ManagerFeedback";

/**
 * Performance component
 * - Employees: view/add their own performance entries
 * - Managers: view ALL entries and add/edit feedback (via ManagerFeedback modal)
 *
 * Minimal assumptions:
 * - API base: /api/performance
 * - Logged-in user object stored in localStorage under "user" (with id, role or roles)
 * - API wrapper (axios) available at ../api/api
 */

export default function Performance() {
  // read user object from localStorage (null if missing)
  const user = JSON.parse(localStorage.getItem("user") || "null");

  // detect manager role (flexible shapes)
  const isManager = (() => {
    if (!user) return false;
    if (user.role) return String(user.role).toLowerCase().includes("manager");
    if (Array.isArray(user.roles)) return user.roles.some(r => String(r).toLowerCase().includes("manager"));
    return false;
  })();

  // form state
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [score, setScore] = useState(5);

  // data + UI state
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  // manager feedback modal
  const [feedbackOpenFor, setFeedbackOpenFor] = useState(null);

  // api base
  const apiBase = "/performance";

  // Verbose loader: loads ALL for manager, otherwise loads employee entries
  const load = async () => {
    setLoading(true);
    setError(null);

    try {
      let res;
      if (isManager) {
        // manager: fetch all entries
        res = await API.get(`${apiBase}/all`);
      } else {
        if (!user?.id) {
          setList([]);
          setLoading(false);
          return;
        }
        res = await API.get(`${apiBase}/employee/${encodeURIComponent(user.id)}`);
      }

      console.debug("load() response:", res);
      setList(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("load() error:", err);

      const resp = err?.response;
      if (resp) {
        // HTTP-level error
        if (resp.status === 401 || resp.status === 403) {
          setError("Access denied — you are not authorized to view these entries.");
        } else if (resp.status >= 500) {
          setError("Server error while loading entries. See console for details.");
        } else {
          const msg = resp.data?.message || resp.statusText || JSON.stringify(resp.data);
          setError("Failed to load performance entries: " + msg);
        }
      } else if (err?.request) {
        // request made but no response = network/CORS
        setError("No response from server — check network or CORS. See console.");
      } else {
        setError("Error: " + (err.message || String(err)));
      }
    } finally {
      setLoading(false);
    }
  };

  // load on mount and whenever user id or manager status changes
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, isManager]);

  // simple validation for creating an entry
  const validate = () => {
    if (!user?.id) { setError("You must be logged in."); return false; }
    if (!title.trim()) { setError("Title is required."); return false; }
    if (!desc.trim()) { setError("Description is required."); return false; }
    const n = Number(score);
    if (!Number.isFinite(n) || n < 1 || n > 10) { setError("Score must be a number between 1 and 10."); return false; }
    return true;
  };

  // add a performance entry (employee)
  const add = async () => {
    setError(null);
    if (!validate()) return;
    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        description: desc.trim(),
        score: Number(score),
        selfRating: Number(score) // optional/back-compat
      };
      await API.post(`${apiBase}/add?empId=${encodeURIComponent(user.id)}`, payload);
      setTitle(""); setDesc(""); setScore(5);
      await load();
    } catch (err) {
      console.error("add() error:", err);
      const msg = err?.response?.data?.message || err.message || "Add failed";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // callback after manager saved feedback: update single item locally
  const handleFeedbackSaved = (updatedPerf) => {
    if (!updatedPerf) {
      // fallback: reload full list
      load();
      setFeedbackOpenFor(null);
      return;
    }
    setList(prev => prev.map(it => it.id === updatedPerf.id ? updatedPerf : it));
    setFeedbackOpenFor(null);
  };

  return (
    <div className="container" style={{ maxWidth: 900, margin: "0 auto", padding: 16 }}>
      <h3>Performance {isManager ? "(Manager view — all employees)" : ""}</h3>

      {error && <div style={{ color: "crimson", marginBottom: 12 }}>{error}</div>}

      <div style={{ marginBottom: 8 }}>
        <input
          placeholder="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          style={{ width: "100%", padding: 8 }}
          disabled={submitting}
        />
      </div>

      <div style={{ marginBottom: 8 }}>
        <textarea
          placeholder="Description"
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
          rows={5}
          style={{ width: "100%", padding: 8 }}
          disabled={submitting}
        />
      </div>

      <div style={{ marginBottom: 8 }}>
        <label>
          Score (1–10)&nbsp;
          <input
            type="number"
            min="1"
            max="10"
            value={score}
            onChange={(e) => setScore(Number(e.target.value))}
            disabled={submitting}
            style={{ width: 90 }}
          />
        </label>
      </div>

      <div style={{ marginBottom: 16 }}>
        <button onClick={add} disabled={submitting}>
          {submitting ? "Submitting..." : "Add"}
        </button>
      </div>

      <hr />

      <h4>{isManager ? "All employee entries" : "Your entries"}</h4>

      {loading ? (
        <div>Loading…</div>
      ) : list.length === 0 ? (
        <div>No entries found.</div>
      ) : (
        <ul style={{ paddingLeft: 0, listStyle: "none" }}>
          {list.map((p) => (
            <li key={p.id} style={{ border: "1px solid #eee", padding: 12, marginBottom: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                <div style={{ flex: 1 }}>
                  <strong>{p.title || "Untitled"}</strong>{" "}
                  <small style={{ color: "#666" }}>{p.createdAt ? new Date(p.createdAt).toLocaleString() : ""}</small>
                  <div style={{ marginTop: 6 }}>{p.description || "-"}</div>
                  <div style={{ marginTop: 8 }}>
                    Score: {p.score ?? p.selfRating ?? "-"} &nbsp;|&nbsp; Manager feedback:{" "}
                    <em>{p.managerFeedback || "-"}</em>
                  </div>
                </div>

                {isManager && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    <button onClick={() => setFeedbackOpenFor(p)}>
                      {p.managerFeedback ? "Edit Feedback" : "Add Feedback"}
                    </button>

                    <button
                      onClick={async () => {
                        try {
                          await API.post(`${apiBase}/feedback?perfId=${encodeURIComponent(p.id)}&feedback=${encodeURIComponent("Reviewed")}`);
                          await load();
                        } catch (err) {
                          console.error("Quick mark error:", err);
                          alert("Quick save failed");
                        }
                      }}
                    >
                      Quick Mark Reviewed
                    </button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {feedbackOpenFor && (
        <ManagerFeedback
          perfId={feedbackOpenFor.id}
          initialFeedback={feedbackOpenFor.managerFeedback || ""}
          onSaved={handleFeedbackSaved}
          onClose={() => setFeedbackOpenFor(null)}
        />
      )}
    </div>
  );
}
