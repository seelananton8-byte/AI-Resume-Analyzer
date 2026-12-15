
import { useEffect, useMemo, useRef, useState } from "react";
import {
  NavLink,
  Link,
  Outlet,
  useNavigate,
} from "react-router-dom";
import {
  LayoutDashboard,
  FileText,
  History,
  User,
  Settings,
  LogOut,
  Upload,
  Sparkles,
  Bell,
  Search,
  ChevronRight,
  Menu,
  X,
  CheckCheck,
  Clock,
} from "lucide-react";

import { useAuth } from "../hooks/useAuth";
import { listAnalyses } from "../services/analysisService";
import { getErrorMessage } from "../services/api";
import { socket } from "../services/socket";
import "../styles/dashboard.css";

const linkClass = ({ isActive }) =>
  `sidebar-link ${isActive ? "active" : ""}`;

const NOTIFICATION_LIMIT = 20;

function getNotificationStorageKey(userId) {
  return `resumeai_notifications_${userId}`;
}

function readNotifications(userId) {
  try {
    const saved = localStorage.getItem(
      getNotificationStorageKey(userId)
    );

    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

// This wrapper remounts the dashboard when the logged-in user changes.
function DashboardLayout() {
  const { user, logout } = useAuth();

  return (
    <DashboardLayoutContent
      key={user?.id || "guest"}
      user={user}
      logout={logout}
    />
  );
}

function DashboardLayoutContent({ user, logout }) {
  const navigate = useNavigate();
  const userId = user?.id;

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Dashboard search
  const [search, setSearch] = useState("");
  const [analyses, setAnalyses] = useState([]);
  const [searchLoading, setSearchLoading] = useState(Boolean(userId));
  const [searchOpen, setSearchOpen] = useState(false);

  // Load notifications once for the current user's component instance.
  const [notifications, setNotifications] = useState(() =>
    userId ? readNotifications(userId) : []
  );

  const [notificationOpen, setNotificationOpen] = useState(false);

  const searchRef = useRef(null);
  const notificationRef = useRef(null);

  const initials = (user?.name || "User")
    .split(" ")
    .map((word) => word[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const closeMobileMenu = () => setMobileMenuOpen(false);

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  // Load existing analyses for dashboard search
  useEffect(() => {
    if (!userId) return;

    let active = true;

    listAnalyses()
      .then((data) => {
        if (active) {
          setAnalyses(Array.isArray(data) ? data : []);
        }
      })
      .catch((error) => {
        console.error(
          "Dashboard search loading error:",
          getErrorMessage(error)
        );
      })
      .finally(() => {
        if (active) setSearchLoading(false);
      });

    return () => {
      active = false;
    };
  }, [userId]);

  // Save notifications in this browser for the current user
  useEffect(() => {
    if (!userId) return;

    try {
      localStorage.setItem(
        getNotificationStorageKey(userId),
        JSON.stringify(notifications)
      );
    } catch (error) {
      console.error("Could not save notifications:", error);
    }
  }, [notifications, userId]);

  // Listen for real-time analysis events
  useEffect(() => {
    if (!userId) return;

    const handleAnalysisCreated = (analysis) => {
      if (!analysis?.id) return;

      setAnalyses((previous) => {
        const alreadyExists = previous.some(
          (item) => item.id === analysis.id
        );

        if (alreadyExists) return previous;

        return [analysis, ...previous];
      });

      setNotifications((previous) => {
        const alreadyNotified = previous.some(
          (item) => item.analysisId === analysis.id
        );

        if (alreadyNotified) return previous;

        const notification = {
          id: `${analysis.id}_${Date.now()}`,
          analysisId: analysis.id,
          fileName: analysis.fileName || "Your resume",
          message: "Your resume analysis is ready.",
          createdAt: analysis.createdAt || new Date().toISOString(),
          read: false,
        };

        return [
          notification,
          ...previous,
        ].slice(0, NOTIFICATION_LIMIT);
      });
    };

    const handleAnalysisDeleted = ({ id }) => {
      setAnalyses((previous) =>
        previous.filter((item) => item.id !== id)
      );

      setNotifications((previous) =>
        previous.filter((item) => item.analysisId !== id)
      );
    };

    socket.on("analysis:created", handleAnalysisCreated);
    socket.on("analysis:deleted", handleAnalysisDeleted);

    return () => {
      socket.off("analysis:created", handleAnalysisCreated);
      socket.off("analysis:deleted", handleAnalysisDeleted);
    };
  }, [userId]);

  // Search by resume filename
  const filteredAnalyses = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return [];

    return analyses
      .filter((analysis) =>
        (analysis.fileName || "").toLowerCase().includes(query)
      )
      .slice(0, 6);
  }, [analyses, search]);

  const unreadCount = notifications.filter(
    (item) => !item.read
  ).length;

  const openAnalysis = (analysisId) => {
    if (!analysisId) return;

    setSearch("");
    setSearchOpen(false);
    setNotificationOpen(false);

    navigate(`/results/${analysisId}`);
  };

  const handleSearchKeyDown = (event) => {
    if (event.key === "Enter") {
      event.preventDefault();

      if (filteredAnalyses.length > 0) {
        openAnalysis(filteredAnalyses[0].id);
      } else if (search.trim()) {
        setSearchOpen(false);
        navigate("/history");
      }
    }

    if (event.key === "Escape") {
      setSearchOpen(false);
    }
  };

  const markNotificationAsRead = (notificationId) => {
    setNotifications((previous) =>
      previous.map((item) =>
        item.id === notificationId
          ? { ...item, read: true }
          : item
      )
    );
  };

  const markAllAsRead = () => {
    setNotifications((previous) =>
      previous.map((item) => ({
        ...item,
        read: true,
      }))
    );
  };

  const clearNotifications = () => {
    setNotifications([]);
  };

  const handleNotificationClick = (notification) => {
    markNotificationAsRead(notification.id);
    openAnalysis(notification.analysisId);
  };

  const formatNotificationDate = (date) => {
    if (!date) return "";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) return "";

    return parsedDate.toLocaleString([], {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        searchRef.current &&
        !searchRef.current.contains(event.target)
      ) {
        setSearchOpen(false);
      }

      if (
        notificationRef.current &&
        !notificationRef.current.contains(event.target)
      ) {
        setNotificationOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);

    return () => {
      document.removeEventListener(
        "mousedown",
        handleOutsideClick
      );
    };
  }, []);

  return (
    <div
      className={`dashboard-layout ${
        mobileMenuOpen ? "mobile-menu-open" : ""
      }`}
    >
      {mobileMenuOpen && (
        <button
          className="mobile-sidebar-backdrop"
          aria-label="Close navigation menu"
          onClick={closeMobileMenu}
        />
      )}

      <aside className="dashboard-sidebar">
        <div className="mobile-sidebar-heading">
          <Link
            to="/"
            className="dashboard-logo"
            onClick={closeMobileMenu}
          >
            <FileText size={24} />
            <span>ResumeAI</span>
          </Link>

          <button
            className="mobile-menu-close"
            onClick={closeMobileMenu}
            aria-label="Close menu"
          >
            <X size={21} />
          </button>
        </div>

        <Link to="/" className="dashboard-logo">
          <FileText size={25} />
          <span>ResumeAI</span>
        </Link>

        <p className="sidebar-label">MENU</p>

        <nav className="sidebar-nav" aria-label="Main menu">
          <NavLink
            to="/dashboard"
            className={linkClass}
            onClick={closeMobileMenu}
          >
            <LayoutDashboard size={19} />
            Dashboard
          </NavLink>

          <NavLink
            to="/analyze"
            className={linkClass}
            onClick={closeMobileMenu}
          >
            <Upload size={19} />
            Analyze Resume
          </NavLink>

          <NavLink
            to="/history"
            className={linkClass}
            onClick={closeMobileMenu}
          >
            <History size={19} />
            History
          </NavLink>
        </nav>

        <p className="sidebar-label">ACCOUNT</p>

        <nav className="sidebar-nav" aria-label="Account menu">
          <NavLink
            to="/profile"
            className={linkClass}
            onClick={closeMobileMenu}
          >
            <User size={19} />
            Profile
          </NavLink>

          <NavLink
            to="/settings"
            className={linkClass}
            onClick={closeMobileMenu}
          >
            <Settings size={19} />
            Settings
          </NavLink>
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-help">
            <Sparkles size={20} />
            <h4>Improve your resume</h4>
            <p>
              Get AI-powered insights to boost your career.
            </p>

            <Link to="/analyze" onClick={closeMobileMenu}>
              Analyze now <ChevronRight size={15} />
            </Link>
          </div>

          <button className="logout-btn" onClick={handleLogout}>
            <LogOut size={18} />
            Logout
          </button>
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-topbar">
          <button
            className="mobile-menu-toggle"
            aria-label="Open navigation menu"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen(true)}
          >
            <Menu size={22} />
          </button>

          <Link to="/" className="mobile-topbar-brand">
            <FileText size={21} />
            <span>ResumeAI</span>
          </Link>

          {/* Search */}
          <div className="dashboard-search-wrapper" ref={searchRef}>
            <div className="dashboard-search">
              <Search size={18} />

              <input
                type="search"
                placeholder="Search resumes..."
                aria-label="Search resumes"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setSearchOpen(true);
                }}
                onFocus={() => setSearchOpen(true)}
                onKeyDown={handleSearchKeyDown}
              />

              {search && (
                <button
                  type="button"
                  className="dashboard-search-clear"
                  aria-label="Clear search"
                  onClick={() => {
                    setSearch("");
                    setSearchOpen(false);
                  }}
                >
                  <X size={15} />
                </button>
              )}
            </div>

            {searchOpen && search.trim() && (
              <div className="dashboard-search-dropdown">
                {searchLoading ? (
                  <p className="dashboard-dropdown-message">
                    Searching resumes...
                  </p>
                ) : filteredAnalyses.length > 0 ? (
                  <>
                    <p className="dashboard-dropdown-label">
                      MATCHING RESUMES
                    </p>

                    {filteredAnalyses.map((analysis) => (
                      <button
                        type="button"
                        key={analysis.id}
                        className="dashboard-search-result"
                        onClick={() => openAnalysis(analysis.id)}
                      >
                        <span className="dashboard-result-icon">
                          <FileText size={17} />
                        </span>

                        <span className="dashboard-result-info">
                          <strong>{analysis.fileName}</strong>
                          <small>
                            Score: {analysis.overallScore ?? "–"}/100
                          </small>
                        </span>

                        <ChevronRight size={17} />
                      </button>
                    ))}

                    <button
                      type="button"
                      className="dashboard-search-view-all"
                      onClick={() => {
                        setSearchOpen(false);
                        navigate("/history");
                      }}
                    >
                      View all history
                      <ChevronRight size={15} />
                    </button>
                  </>
                ) : (
                  <div className="dashboard-dropdown-message">
                    <FileText size={20} />
                    <span>No matching resumes found.</span>
                    <small>
                      Press Enter to open Analysis History.
                    </small>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Notifications */}
          <div
            className="dashboard-notification-wrapper"
            ref={notificationRef}
          >
            <button
              type="button"
              className={`notification-btn ${
                notificationOpen ? "active" : ""
              }`}
              aria-label={`Notifications, ${unreadCount} unread`}
              aria-expanded={notificationOpen}
              onClick={() => {
                setNotificationOpen((previous) => !previous);
                setSearchOpen(false);
              }}
            >
              <Bell size={20} />

              {unreadCount > 0 && (
                <span className="notification-badge">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>

            {notificationOpen && (
              <div className="dashboard-notification-dropdown">
                <div className="notification-heading">
                  <div>
                    <h3>Notifications</h3>
                    <p>
                      {unreadCount > 0
                        ? `${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}`
                        : "You're all caught up"}
                    </p>
                  </div>

                  <button
                    type="button"
                    className="notification-close"
                    aria-label="Close notifications"
                    onClick={() => setNotificationOpen(false)}
                  >
                    <X size={18} />
                  </button>
                </div>

                {notifications.length > 0 && (
                  <div className="notification-actions">
                    <button
                      type="button"
                      onClick={markAllAsRead}
                      disabled={unreadCount === 0}
                    >
                      <CheckCheck size={14} />
                      Mark all as read
                    </button>

                    <button
                      type="button"
                      onClick={clearNotifications}
                    >
                      Clear all
                    </button>
                  </div>
                )}

                <div className="notification-list">
                  {notifications.length === 0 ? (
                    <div className="notification-empty">
                      <span>
                        <Bell size={23} />
                      </span>
                      <strong>No notifications yet</strong>
                      <p>
                        Your completed resume analyses will appear here.
                      </p>
                    </div>
                  ) : (
                    notifications.map((notification) => (
                      <button
                        type="button"
                        key={notification.id}
                        className={`notification-item ${
                          notification.read ? "read" : "unread"
                        }`}
                        onClick={() =>
                          handleNotificationClick(notification)
                        }
                      >
                        <span className="notification-item-icon">
                          <FileText size={18} />
                        </span>

                        <span className="notification-item-content">
                          <strong>
                            {notification.fileName}
                          </strong>

                          <span>
                            {notification.message}
                          </span>

                          <small>
                            <Clock size={12} />
                            {formatNotificationDate(
                              notification.createdAt
                            )}
                          </small>
                        </span>

                        {!notification.read && (
                          <span className="notification-unread-dot" />
                        )}
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <Link
            to="/profile"
            className="user-avatar"
            aria-label="Profile"
          >
            {initials}
          </Link>
        </header>

        <Outlet />
      </main>
    </div>
  );
}

export default DashboardLayout;
