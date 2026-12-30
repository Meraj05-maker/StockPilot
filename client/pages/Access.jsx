import React, { useState } from "react";
import { ArrowRight } from "lucide-react";
import { api } from "../api.js";
import { Logo } from "../components/Logo.jsx";

export function Access({ account = false, close }) {
  const [mode, setMode] = useState(account ? "recovery" : "login");
  const [result, done] = useState(null);
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const signup = mode === "signup",
    reset = mode === "reset";
  function change(next) {
    fail("");
    setMode(next);
  }
  async function submit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    data.sample = !!data.sample;
    if (data.confirm !== undefined && data.confirm !== data.password)
      return fail("Passwords do not match");
    delete data.confirm;
    wait(true);
    try {
      const response = await api(mode, "POST", data);
      if (response.code) done(response);
      else {
        sessionStorage.token = response.token;
        location.reload();
      }
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  const title = {
    signup: "Create your workspace",
    login: "Welcome back",
    reset: "Reset your password",
    recovery: "Replace recovery code",
  }[mode];
  const action = {
    signup: "Create workspace",
    login: "Sign in",
    reset: "Reset password",
    recovery: "Generate code",
  }[mode];
  return (
    <div className={"access" + (account ? " overlay" : "")}>
      {result ? (
        <section className="panel recovery-card form-stack">
          <Logo />
          <h1>Save your recovery code</h1>
          <p>
            Keep this code in your password manager. You’ll need it with your
            email if you forget your password. Only this latest code will work.
          </p>
          <code>{result.code}</code>
          <button
            className="primary submit-button"
            onClick={() => {
              if (account) close();
              else {
                sessionStorage.token = result.token;
                location.reload();
              }
            }}
          >
            {account ? "Done" : "Open dashboard"}
          </button>
        </section>
      ) : (
        <form key={mode} className="panel form-stack" onSubmit={submit}>
          <Logo />
          <h1>{title}</h1>
          {signup && (
            <>
              <p>
                You’ll be the admin of a new business. To join an existing
                store, ask its admin for a staff login.
              </p>
              <label>
                Business name
                <input
                  name="business"
                  maxLength={80}
                  required
                  placeholder="Meraj Electronics"
                />
              </label>
              <label>
                Your name
                <input
                  name="name"
                  maxLength={80}
                  required
                  autoComplete="name"
                />
              </label>
            </>
          )}
          {!account && (
            <label>
              Email
              <input
                name="email"
                type="email"
                autoComplete="username"
                required
                placeholder="you@example.com"
              />
            </label>
          )}
          {reset && (
            <>
              <p>
                Use the latest code you saved. If you lost it, contact the site
                owner. No email is sent.
              </p>
              <label>
                Recovery code
                <input name="code" required autoComplete="off" />
              </label>
            </>
          )}
          {account && (
            <p>
              Enter your password to generate a new recovery code. The previous
              code will stop working.
            </p>
          )}
          <label>
            {reset ? "New password" : "Password"}
            <input
              name="password"
              type="password"
              autoComplete={
                signup || reset ? "new-password" : "current-password"
              }
              minLength={10}
              required
              placeholder="At least 10 characters"
            />
          </label>
          {(signup || reset) && (
            <label>
              Confirm password
              <input
                name="confirm"
                type="password"
                autoComplete="new-password"
                minLength={10}
                required
              />
            </label>
          )}
          {signup && (
            <label className="sample-option">
              <input type="checkbox" name="sample" defaultChecked />
              Load sample inventory and sales
            </label>
          )}
          <div role="alert">{error}</div>
          <button disabled={busy} className="primary submit-button">
            {busy ? "Please wait…" : action}
            <ArrowRight size={16} />
          </button>
          {account ? (
            <button
              type="button"
              className="link"
              disabled={busy}
              onClick={close}
            >
              Cancel
            </button>
          ) : mode === "login" ? (
            <div className="auth-links">
              <button
                type="button"
                disabled={busy}
                className="link"
                onClick={() => change("signup")}
              >
                Sign up
              </button>
              <button
                type="button"
                disabled={busy}
                className="link"
                onClick={() => change("reset")}
              >
                Forgot password?
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="link"
              disabled={busy}
              onClick={() => change("login")}
            >
              Back to sign in
            </button>
          )}
        </form>
      )}
    </div>
  );
}
