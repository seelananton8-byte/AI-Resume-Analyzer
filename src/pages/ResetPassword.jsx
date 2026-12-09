import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Lock, Eye, EyeOff, ArrowLeft } from "lucide-react";
import api, { getErrorMessage } from "../services/api";
import { useToast } from "../hooks/useToast";
import "../styles/forget-page.css";

function ResetPassword() {
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();

  // Read once from the link, then keep it in state
  const [token] = useState(() => params.get("token") || "");

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Remove the token from the address bar so it does not stay in the history
  useEffect(() => {
    if (window.location.search) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (password.length < 8 || !/[A-Z]/.test(password) || !/\d/.test(password)) {
      setError(
        "Password must be at least 8 characters with one uppercase letter and one number."
      );
      return;
    }

    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setError("");
    setIsLoading(true);

    try {
      await api.post("/auth/reset-password", { token, password });
      toast.success("Password updated. Please log in.");
      navigate("/login", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  // Link without a proper token (opened by hand or copied incompletely)
  if (!/^[a-f0-9]{64}$/.test(token)) {
    return (
      <div className="simple-page">
        <div className="simple-card">
          <h1>Invalid reset link</h1>
          <p>This link is incomplete or has expired. Please request a new one.</p>

          <Link to="/forgot-password" className="simple-btn simple-btn-link">
            Request a new link
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="simple-page">
      <div className="simple-card">
        <Link to="/login" className="simple-back">
          <ArrowLeft size={16} />
          Back to login
        </Link>

        <h1>Set a new password</h1>
        <p>Choose a strong password you don't use anywhere else.</p>

        <form onSubmit={handleSubmit} noValidate>
          <div className="simple-field">
            <label htmlFor="reset-password">New Password</label>
            <div className="simple-input">
              <Lock size={18} />
              <input
                id="reset-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="simple-toggle"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div className="simple-field">
            <label htmlFor="reset-confirm">Confirm Password</label>
            <div className="simple-input">
              <Lock size={18} />
              <input
                id="reset-confirm"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Repeat your password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </div>
          </div>

          {error && <div className="simple-error">{error}</div>}

          <button type="submit" className="simple-btn" disabled={isLoading}>
            {isLoading ? "Saving..." : "Update Password"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default ResetPassword;