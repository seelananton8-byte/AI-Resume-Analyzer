import { useEffect, useState } from "react";
import { Pencil } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import { listAnalyses } from "../services/analysisService";
import { updateProfile } from "../services/accountService";
import { getErrorMessage } from "../services/api";
import { formatDate } from "../utils/format";
import "../styles/profile.css";

function Profile() {
  const { user, updateUser } = useAuth();
  const toast = useToast();

  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(user.name);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [stats, setStats] = useState({ status: "loading", total: 0, average: 0 });

  useEffect(() => {
    let active = true;

    listAnalyses()
      .then((analyses) => {
        if (!active) return;

        const total = analyses.length;
        const average = total
          ? Math.round(analyses.reduce((sum, a) => sum + a.overallScore, 0) / total)
          : 0;

        setStats({ status: "ready", total, average });
      })
      .catch(() => {
        if (active) setStats({ status: "error", total: 0, average: 0 });
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSave = async () => {
    const clean = name.trim().replace(/\s+/g, " ");

    if (clean.length < 2 || clean.length > 60) {
      setError("Name must be 2 to 60 characters.");
      return;
    }

    if (clean === user.name) {
      setName(clean);
      setError("");
      setIsEditing(false);
      return;
    }

    setError("");
    setIsSaving(true);

    try {
      const updated = await updateProfile(clean);
      updateUser(updated);
      setName(updated.name);
      setIsEditing(false);
      toast.success("Profile updated.");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setName(user.name);
    setError("");
    setIsEditing(false);
  };

  const initial = user.name.trim().charAt(0).toUpperCase() || "?";

  let scoreText = "–";
  let scoreNote = "No analyses yet";
  if (stats.status === "loading") scoreNote = "Loading...";
  if (stats.status === "error") scoreNote = "Could not load your analyses";
  if (stats.status === "ready" && stats.total > 0) {
    scoreText = `${stats.average}/100`;
    scoreNote = `Across ${stats.total} ${stats.total === 1 ? "analysis" : "analyses"}`;
  }

  return (
    <div className="profile-page">
      {/* Header */}
      <div className="profile-header">
        <div>
          <span className="profile-breadcrumb">Dashboard / My Profile</span>

          <h1>My Profile</h1>

          <p>Your account details and activity.</p>
        </div>

        {!isEditing && (
          <button
            type="button"
            className="profile-edit-button"
            onClick={() => setIsEditing(true)}
          >
            <Pencil size={14} /> Edit Name
          </button>
        )}
      </div>

      {/* Profile Summary */}
      <div className="profile-summary-card">
        <div className="profile-avatar">{initial}</div>

        <div className="profile-summary-info">
          <h2>{user.name}</h2>
          <p>{user.email}</p>
          <span className="profile-location">
            Member since {formatDate(user.createdAt)}
          </span>
        </div>

        <div className="profile-completion">
          <span>Average Score</span>
          <strong>{scoreText}</strong>

          <div className="completion-progress">
            <div
              style={{ width: `${stats.status === "ready" ? stats.average : 0}%` }}
            ></div>
          </div>

          <small>{scoreNote}</small>
        </div>
      </div>

      {/* Account details */}
      <form
        className="profile-details-card"
        onSubmit={(e) => {
          e.preventDefault();
          handleSave();
        }}
        noValidate
      >
        <div className="profile-section-heading">
          <div>
            <h2>Account Details</h2>
            <p>Your name appears in the dashboard and in your reports.</p>
          </div>
        </div>

        <div className="profile-form-grid">
          <div className="profile-field">
            <label htmlFor="profile-name">Full Name</label>
            <input
              id="profile-name"
              name="name"
              autoComplete="name"
              maxLength={60}
              value={isEditing ? name : user.name}
              onChange={(e) => setName(e.target.value)}
              disabled={!isEditing || isSaving}
            />
          </div>

          <div className="profile-field">
            <label htmlFor="profile-email">Email Address</label>
            <input
              id="profile-email"
              name="email"
              type="email"
              value={user.email}
              disabled
              readOnly
            />
            <span className="profile-hint">Your email can't be changed.</span>
          </div>

          <div className="profile-field full-width">
            <span className="profile-label">Sign-in Methods</span>
            <div className="signin-methods">
              {user.hasPassword && (
                <span className="signin-chip">Email &amp; password</span>
              )}
              {user.hasGoogle && <span className="signin-chip">Google</span>}
            </div>
          </div>
        </div>

        {error && <div className="profile-error">{error}</div>}

        {isEditing && (
          <div className="profile-actions">
            <button
              type="button"
              className="profile-cancel-button"
              onClick={handleCancel}
              disabled={isSaving}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="profile-save-button"
              disabled={isSaving}
            >
              {isSaving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}

export default Profile;
