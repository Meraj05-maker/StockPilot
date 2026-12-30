import React, { useState, useEffect } from "react";
import { LogOut, Menu, Plus, RefreshCw } from "lucide-react";
import { api, logout } from "../api.js";
import { nav, actions } from "../navigation.js";
import { Logo } from "../components/Logo.jsx";
import { Editor } from "../components/Editor.jsx";
import { Overview } from "../components/Overview.jsx";
import { Records } from "../components/Records.jsx";
import { Access } from "./Access.jsx";

export function Dashboard() {
  const [recover, setRecover] = useState(false);
  const [data, setData] = useState(null),
    [page, change] = useState("Overview"),
    [modal, edit] = useState(null),
    [error, setError] = useState(""),
    [menu, toggle] = useState(false);
  async function refresh() {
    try {
      setData(await api("dashboard"));
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    refresh();
  }, []);
  function go(name) {
    change(name);
    toggle(false);
  }
  function open(kind, row) {
    edit({ kind, row });
  }
  if (!data)
    return (
      <div className="loading">
        {error || "Loading inventory…"}
        {error && <button onClick={refresh}>Retry</button>}
      </div>
    );
  const admin = data.user.role === "Admin";
  const action = page === "Overview" ? "Sales" : page;
  return (
    <>
      {menu && (
        <button
          className="menu-overlay"
          onClick={() => toggle(false)}
          aria-label="Close navigation"
        />
      )}
      <aside className={menu ? "show" : ""}>
        <Logo />
        <div className="nav-label">{data.user.business}</div>
        {Object.entries(nav).map(
          ([key, Icon]) =>
            (admin || key !== "Team") && (
              <button
                key={key}
                className={page === key ? "active" : ""}
                onClick={() => go(key)}
              >
                <Icon size={18} />
                {key}
              </button>
            ),
        )}
        <div className="account">
          <div className="account-info">
            <b className="avatar">{data.user.name.slice(0, 2).toUpperCase()}</b>
            <div className="account-name">
              {data.user.name}
              <div className="account-role">{data.user.role}</div>
            </div>
          </div>
          <button
            onClick={() => {
              toggle(false);
              setRecover(true);
            }}
          >
            Recovery code
          </button>
          <button onClick={logout}>
            <LogOut size={18} />
            Sign out
          </button>
        </div>
      </aside>
      {recover && <Access account close={() => setRecover(false)} />}
      <main>
        <div className="between page-heading">
          <div className="page-title">
            <button
              className="menu-button"
              onClick={() => toggle(true)}
              aria-label="Menu"
            >
              <Menu />
            </button>
            <div>
              <h1>{page}</h1>
              <p className="page-date">
                {page === "Activity"
                  ? "Latest 100 changes"
                  : new Date().toLocaleDateString("en-IN", {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
              </p>
            </div>
          </div>
          <div className="page-actions">
            <button
              className="secondary"
              aria-label="Refresh"
              onClick={refresh}
            >
              <RefreshCw size={16} />
            </button>
            {actions[action] && (admin || action === "Sales") && (
              <button className="primary" onClick={() => open(action)}>
                <Plus size={17} />
                {actions[action]}
              </button>
            )}
          </div>
        </div>
        {error && <div role="alert">{error}</div>}
        {page === "Overview" && <Overview data={data} go={go} />}
        <Records key={page} {...{ data, page, open, admin }} />
      </main>
      {modal && (
        <Editor {...{ data, modal, refresh }} close={() => edit(null)} />
      )}
    </>
  );
}
