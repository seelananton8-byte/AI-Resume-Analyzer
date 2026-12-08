import { useEffect, useRef, useState } from "react";
import { GOOGLE_CLIENT_ID } from "../config";
import "../styles/google.css";

const SCRIPT_SRC = "https://accounts.google.com/gsi/client";

let scriptPromise = null;
let initialized = false;

// Google must be initialised only once per page. The callback it calls is
// swapped here, so it always runs the latest handler of the visible page.
const handler = { current: () => {} };

function loadGoogleScript() {
  if (window.google?.accounts?.id) return Promise.resolve();

  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      script.onload = resolve;
      script.onerror = () => {
        scriptPromise = null;
        reject(new Error("Could not load the Google script"));
      };
      document.head.appendChild(script);
    });
  }

  return scriptPromise;
}

function GoogleSignInButton({ onCredential }) {
  const containerRef = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    handler.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;

    let active = true;

    loadGoogleScript()
      .then(() => {
        const container = containerRef.current;
        if (!active || !container) return;

        if (!initialized) {
          window.google.accounts.id.initialize({
            client_id: GOOGLE_CLIENT_ID,
            callback: (response) => handler.current(response.credential),
          });
          initialized = true;
        }

        // Google allows button widths from 200 to 400 px
        const width = Math.min(Math.max(container.clientWidth, 200), 400);

        // Clear first so React StrictMode never leaves two buttons
        container.replaceChildren();
        window.google.accounts.id.renderButton(container, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: "continue_with",
          shape: "rectangular",
          width,
        });
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
    };
  }, []);

  if (!GOOGLE_CLIENT_ID || failed) return null;

  return <div ref={containerRef} className="google-button-wrap" />;
}

export default GoogleSignInButton;