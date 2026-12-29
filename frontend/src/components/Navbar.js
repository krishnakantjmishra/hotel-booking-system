import React, { useContext } from "react";
import { Link } from "react-router-dom";
import DashboardOutlined from "@mui/icons-material/DashboardOutlined";
import LuggageOutlined from "@mui/icons-material/LuggageOutlined";
import { AuthContext } from "../context/AuthContext";
import "../pages/stays.css";

export function Brand({to="/"}) {
  return <Link className="rw-brand" to={to} aria-label="Roamwell home">
    <svg viewBox="0 0 44 40" width="40" height="38" fill="none" aria-hidden="true">
      <path d="M5 24a17 17 0 0 1 34 0" stroke="currentColor" strokeWidth="3"/>
      <circle cx="23" cy="17" r="6" fill="#f3ad53"/>
      <path d="M3 23Q11 19 21 24T41 23M5 29Q12 26 21 30T39 29M10 35Q16 33 21 36T33 35" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
    </svg>Roamwell</Link>;
}
export default function Navbar({demo=false}) {
  const auth = useContext(AuthContext);
  const staff = !demo && auth?.user?.is_staff;
  const prefix = demo ? "/demo" : "";
  const bookings = demo ? "/demo/bookings" : auth?.isAuthenticated ? "/bookings" : "/login";
  function logout() {
    auth.logout();
    window.location.replace("/");
  }
  return <header className="rw-nav rw-wrap">
    <Brand to={staff ? "/admin-ui" : prefix+"/"}/>
    <nav aria-label="Main">
      {staff ? <Link to="/admin-ui"><DashboardOutlined/>Dashboard</Link> : <>
        <Link className="rw-explore" to={prefix+"/hotels"}>Explore stays</Link>
        <Link to={bookings}><LuggageOutlined/>{demo ? "Sample bookings" : "My bookings"}</Link>
        <Link to="/demo/admin" className="rw-admin"><DashboardOutlined/>{demo ? "Admin" : "Try admin"}</Link>
      </>}
    </nav>
    {!demo && <div className="rw-account">
      {!staff && <Link to="/admin-login">Admin</Link>}
      {auth?.isAuthenticated ? <button onClick={logout}>Log out</button> : <>
        <Link className="rw-login" to="/login">Log in</Link>
      </>}
    </div>}
  </header>;
}
