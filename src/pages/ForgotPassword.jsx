import { useState } from "react";
import { Link } from "react-router-dom";
import { Mail, ArrowLeft, MailCheck } from "lucide-react";
import api, { getErrorMessage } from "../services/api";
import "../styles/forget-page.css";

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [sentTo, setSentTo] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();

    const cleanEmail = email.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }

    setError("");
    setIsLoading(true);

    try {
      await api.post("/auth/forgot-password", { email: cleanEmail });
      setSentTo(cleanEmail);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  const tryAnotherEmail = () => {
    setSentTo("");
    setEmail("");
  };

  return (
    <div className="simple-page">
      <div className="simple-card">
        <Link to="/login" className="simple-back">
          <ArrowLeft size={16} />
          Back to login
        </Link>

        {sentTo ? (
          <div className="simple-success">
            <div className="simple-success-icon">
              <MailCheck size={28} />
            </div>

            <h1>Check your email</h1>

            <p className="simple-hint">
              If an account exists for <strong>{sentTo}</strong>, we have sent
              a link to reset the password. It works once and expires in 1
              hour.
            </p>

            <p className="simple-hint">
              Can't see it? Check your spam folder.
            </p>

            <Link to="/login" className="simple-btn simple-btn-link">
              Back to login
            </Link>

            <button
              type="button"
              className="simple-link-button"
              onClick={tryAnotherEmail}
            >
              Use a different email
            </button>
          </div>
        ) : (
          <>
            <h1>Forgot password?</h1>
            <p>Enter your email and we'll send you a link to reset it.</p>

            <form onSubmit={handleSubmit} noValidate>
              <div className="simple-field">
                <label htmlFor="forgot-email">Email Address</label>
                <div className="simple-input">
                  <Mail size={18} />
                  <input
                    id="forgot-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              {error && <div className="simple-error">{error}</div>}

              <button
                type="submit"
                className="simple-btn"
                disabled={isLoading}
              >
                {isLoading ? "Sending..." : "Send Reset Link"}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

export default ForgotPassword;