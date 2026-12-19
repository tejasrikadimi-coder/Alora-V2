import { useEffect, useRef, useState } from "react";

let gisLoadPromise = null;

function loadGoogleIdentityScript() {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Browser environment required."));
  }
  if (window.google?.accounts?.id) {
    return Promise.resolve();
  }
  if (!gisLoadPromise) {
    gisLoadPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector(
        'script[src="https://accounts.google.com/gsi/client"]'
      );
      if (existing) {
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener(
          "error",
          () => reject(new Error("Failed to load Google Sign-In.")),
          { once: true }
        );
        return;
      }

      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => {
        gisLoadPromise = null;
        reject(new Error("Failed to load Google Sign-In."));
      };
      document.head.appendChild(script);
    });
  }
  return gisLoadPromise;
}

export default function GoogleSignInButton({
  onCredential,
  onError,
  text = "continue_with",
}) {
  const containerRef = useRef(null);
  const credentialHandlerRef = useRef(onCredential);
  const errorHandlerRef = useRef(onError);
  const [scriptFailed, setScriptFailed] = useState(false);

  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();

  useEffect(() => {
    credentialHandlerRef.current = onCredential;
    errorHandlerRef.current = onError;
  }, [onCredential, onError]);

  useEffect(() => {
    if (!clientId || !containerRef.current) return;

    let active = true;

    loadGoogleIdentityScript()
      .then(() => {
        if (!active || !containerRef.current || !window.google?.accounts?.id) return;

        containerRef.current.innerHTML = "";
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => {
            if (response?.credential) {
              credentialHandlerRef.current?.(response.credential);
            } else {
              errorHandlerRef.current?.("Google did not return a valid sign-in token.");
            }
          },
        });

        window.google.accounts.id.renderButton(containerRef.current, {
          theme: "outline",
          size: "large",
          shape: "rectangular",
          text,
          width: Math.min(containerRef.current.offsetWidth || 340, 380),
          logo_alignment: "left",
        });
      })
      .catch(() => {
        if (active) setScriptFailed(true);
      });

    return () => {
      active = false;
    };
  }, [clientId, text]);

  if (!clientId) {
    return (
      <div className="rounded-lg border border-dashed border-stone-300 bg-stone-50 px-4 py-2.5 text-center text-xs text-stone-500">
        Add <code className="font-mono text-stone-700">VITE_GOOGLE_CLIENT_ID</code> in{" "}
        <code className="font-mono text-stone-700">client/.env</code> to enable Google Sign-In.
      </div>
    );
  }

  if (scriptFailed) {
    return (
      <p className="text-center text-xs text-red-600">
        Could not load Google Sign-In. Check your network connection and retry.
      </p>
    );
  }

  return <div ref={containerRef} className="flex min-h-[44px] w-full justify-center" />;
}