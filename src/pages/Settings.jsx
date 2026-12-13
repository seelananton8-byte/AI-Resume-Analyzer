import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import { changePassword, deleteAccount } from "../services/accountService";
import { getErrorMessage } from "../services/api";
import GoogleSignInButton from "../components/GoogleSignInButton";
import { validatePassword } from "../utils/passwordPolicy";
import "../styles/settings.css";

const EMPTY_PASSWORDS = { current: "", next: "", confirm: "" };

function Settings() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user, updateUser, endSession } = useAuth();

  // Appearance
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem("theme") || "light";
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
  }, [theme]);

  // Change password
  const [passwords, setPasswords] = useState(EMPTY_PASSWORDS);
  const [passwordError, setPasswordError] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);

  const handlePasswordChange = (e) => {
    setPasswords({ ...passwords, [e.target.name]: e.target.value });
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();

    if (!passwords.current) {
      setPasswordError("Please enter your current password.");
      return;
    }

    const rule = validatePassword(passwords.next);
    if (rule) {
      setPasswordError(rule);
      return;
    }

    if (passwords.next !== passwords.confirm) {
      setPasswordError("The new passwords do not match.");
      return;
    }

    if (passwords.next === passwords.current) {
      setPasswordError("The new password must be different from the current one.");
      return;
    }

    setPasswordError("");
    setIsUpdating(true);

    try {
      const updated = await changePassword(passwords.current, passwords.next);
      updateUser(updated);
      setPasswords(EMPTY_PASSWORDS);
      toast.success("Password updated. Your other devices were signed out.");
    } catch (err) {
      setPasswordError(getErrorMessage(err));
    } finally {
      setIsUpdating(false);
    }
  };

  // Delete account
  const [showDelete, setShowDelete] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  const closeDelete = () => {
    setShowDelete(false);
    setDeletePassword("");
    setConfirmText("");
    setDeleteError("");
  };

  const runDelete = async (proof) => {
    setDeleteError("");
    setIsDeleting(true);

    try {
      await deleteAccount(proof);
      toast.success("Your account and all of its data were deleted.");
      navigate("/", { replace: true });
      endSession();
    } catch (err) {
      setDeleteError(getErrorMessage(err));
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDeleteSubmit = (e) => {
    e.preventDefault();
    runDelete({ password: deletePassword });
  };

  // Accounts without a password confirm with a fresh Google sign-in
  const handleGoogleDelete = (credential) => {
    if (confirmText !== "DELETE") {
      setDeleteError("Type DELETE in the box first, then confirm with Google.");
      return;
    }
    runDelete({ credential });
  };

  return (
    <div className="settings-page">
      <div className="settings-header">
        <h1>Settings</h1>
        <p>Manage your appearance, password and account.</p>
      </div>

      {/* Appearance */}
      <section className="settings-card">
        <div className="settings-card-header">
          <h2>Appearance</h2>
          <p>Customize how the application looks.</p>
        </div>

        <div className="setting-row">
          <div>
            <h3>Theme Preference</h3>
            <p>Choose your preferred interface theme.</p>
          </div>

          <select
            value={theme}
            onChange={(e) => setTheme(e.target.value)}
            className="settings-select"
            aria-label="Theme"
          >
            <option value="light">Light Mode</option>
            <option value="dark">Dark Mode</option>
          </select>
        </div>
      </section>

      {/* Password */}
      <section className="settings-card">
        <div className="settings-card-header">
          <h2>Change Password</h2>
          <p>Update your account password.</p>
        </div>

        {user.hasPassword ? (
          <form onSubmit={handlePasswordSubmit} noValidate>
            <div className="password-form">
              <div className="password-field">
                <label htmlFor="current-password">Current Password</label>
                <input
                  id="current-password"
                  type="password"
                  name="current"
                  autoComplete="current-password"
                  placeholder="Enter current password"
                  value={passwords.current}
                  onChange={handlePasswordChange}
                />
              </div>

              <div className="password-field">
                <label htmlFor="new-password">New Password</label>
                <input
                  id="new-password"
                  type="password"
                  name="next"
                  autoComplete="new-password"
                  placeholder="Enter new password"
                  value={passwords.next}
                  onChange={handlePasswordChange}
                />
              </div>

              <div className="password-field">
                <label htmlFor="confirm-password">Confirm New Password</label>
                <input
                  id="confirm-password"
                  type="password"
                  name="confirm"
                  autoComplete="new-password"
                  placeholder="Confirm new password"
                  value={passwords.confirm}
                  onChange={handlePasswordChange}
                />
              </div>
            </div>

            <p className="settings-hint">
              Use 8 to 72 characters with an uppercase letter and a number.
              Changing your password signs you out of all other devices.
            </p>

            {passwordError && (
              <div className="settings-error">{passwordError}</div>
            )}

            <div className="settings-footer">
              <button
                type="submit"
                className="save-settings-btn"
                disabled={isUpdating}
              >
                {isUpdating ? "Updating..." : "Update Password"}
              </button>
            </div>
          </form>
        ) : (
          <p className="settings-hint">
            You sign in with Google, so there is no password to change. If you
            also want to sign in with a password, create one with{" "}
            <Link to="/forgot-password">Forgot password</Link>.
          </p>
        )}
      </section>

      {/* Danger zone */}
      <section className="settings-card danger-card">
        <div className="settings-card-header">
          <h2>Delete Account</h2>
          <p>Permanently remove your account and everything stored with it.</p>
        </div>

        {!showDelete ? (
          <button
            type="button"
            className="danger-outline-button"
            onClick={() => setShowDelete(true)}
          >
            Delete my account
          </button>
        ) : (
          <form onSubmit={handleDeleteSubmit} noValidate>
            <p className="settings-hint">
              This deletes your profile, uploaded resumes, every analysis and
              all of your sessions. It cannot be undone.
            </p>

            <div className="password-form">
              {user.hasPassword && (
                <div className="password-field">
                  <label htmlFor="delete-password">Your Password</label>
                  <input
                    id="delete-password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                  />
                </div>
              )}

              <div className="password-field">
                <label htmlFor="delete-confirm">
                  Type <strong>DELETE</strong> to confirm
                </label>
                <input
                  id="delete-confirm"
                  type="text"
                  autoComplete="off"
                  placeholder="DELETE"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                />
              </div>
            </div>

            {!user.hasPassword && (
              <div className="settings-google-confirm">
                <p className="settings-hint">
                  Confirm with your Google account to finish:
                </p>
                <GoogleSignInButton onCredential={handleGoogleDelete} />
              </div>
            )}

            {deleteError && <div className="settings-error">{deleteError}</div>}

            <div className="settings-footer danger-actions">
              <button
                type="button"
                className="danger-cancel-button"
                onClick={closeDelete}
                disabled={isDeleting}
              >
                Cancel
              </button>

              {user.hasPassword && (
                <button
                  type="submit"
                  className="danger-button"
                  disabled={
                    isDeleting || confirmText !== "DELETE" || !deletePassword
                  }
                >
                  {isDeleting ? "Deleting..." : "Delete Permanently"}
                </button>
              )}
            </div>
          </form>
        )}
      </section>
    </div>
  );
}

export default Settings;
