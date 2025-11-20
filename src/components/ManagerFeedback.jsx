// src/components/ManagerFeedback.jsx
import React, { useEffect, useState } from "react";
import API from "../api/api";

export default function ManagerFeedback({ perfId, initialFeedback = "", onSaved, onClose }) {
  const [comment, setComment] = useState(initialFeedback);
  const [score, setScore] = useState("");
  const [saving, setSaving] = useState(false);
  const apiBase = "/performance";

  useEffect(() => {
    setComment(initialFeedback || "");
  }, [initialFeedback]);

  const save = async () => {
    if (!comment.trim() && (score === "" || score === null)) {
      alert("Please provide feedback text or a score.");
      return;
    }

    let s = null;
    if (String(score).trim() !== "") {
      const n = Number(score);
      if (!Number.isFinite(n) || n < 1 || n > 10) {
        alert("Score must be a number between 1 and 10.");
        return;
      }
      s = Math.round(n);
    }

    setSaving(true);
    try {
      // Keep compatibility with backend: use query params
      const params = new URLSearchParams();
      params.append("perfId", String(perfId));
      params.append("feedback", comment);
      if (s !== null) params.append("score", String(s));

      // POST to /api/performance/feedback?perfId=...&feedback=...&score=...
      const res = await API.post(`${apiBase}/feedback?${params.toString()}`);
      console.debug("ManagerFeedback.save success:", res);

      const updated = res?.data;
      if (onSaved) onSaved(updated);
    } catch (err) {
      console.error("ManagerFeedback.save error object:", err);
      const resp = err?.response;
      if (resp) {
        console.error("HTTP status:", resp.status, "body:", resp.data);
        if (resp.status === 401 || resp.status === 403) {
          alert("Not authorized to save feedback.");
        } else if (resp.status >= 500) {
          alert("Server error while saving feedback. See console.");
        } else {
          const msg = resp.data?.message || JSON.stringify(resp.data) || resp.statusText;
          alert("Save failed: " + msg);
        }
      } else if (err?.request) {
        console.error("No response (network/CORS):", err.request);
        alert("No response from server — check network/CORS. See console.");
      } else {
        alert("Save failed: " + (err.message || String(err)));
      }
    } finally {
      setSaving(false);
      if (onClose) onClose();
    }
  };

  return (
    <div style={{
      position: "fixed", inset: 0, display: "flex", alignItems: "center", justifyContent: "center",
      background: "rgba(0,0,0,0.3)", zIndex: 1200
    }}>
      <div style={{ background: "white", padding: 16, width: 520, borderRadius: 6 }}>
        <h4 style={{ marginTop: 0 }}>Manager feedback</h4>

        <div style={{ marginBottom: 8 }}>
          <label style={{ display: "block", marginBottom: 6 }}>Feedback</label>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={6}
            style={{ width: "100%", padding: 8 }}
            disabled={saving}
          />
        </div>

        <div style={{ marginBottom: 12 }}>
          <label>
            Score (optional, 1–10)&nbsp;
            <input
              type="number"
              min="1"
              max="10"
              value={score}
              onChange={(e) => setScore(e.target.value)}
              style={{ width: 90 }}
              disabled={saving}
            />
          </label>
        </div>

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
          <button onClick={() => { if (!saving && onClose) onClose(); }} disabled={saving}>Cancel</button>
          <button onClick={save} disabled={saving}>{saving ? "Saving…" : "Save"}</button>
        </div>
      </div>
    </div>
  );
}
