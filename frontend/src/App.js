import Demo from "./demo/Demo";
import React, { useEffect, useContext } from "react";
import { BrowserRouter as Router, Routes, Route, useLocation, Navigate, useNavigate } from "react-router-dom";
import { AuthContext } from "./context/AuthContext";
import { CssBaseline, ThemeProvider, createTheme } from "@mui/material";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminRoute from "./components/AdminRoute";
import NonAdminRoute from "./components/NonAdminRoute";
import Navbar from "./components/Navbar";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Hotels from "./pages/Hotels";
import AdminDashboard from "./pages/AdminDashboard";
import HotelDetail from "./pages/HotelDetail";
import MyBookings from "./pages/MyBookings";
import AdminLogin from "./pages/AdminLogin";

// Listens for auth-related events emitted by low-level modules (e.g. axios)
// and performs SPA-safe navigation using react-router's `navigate` and AuthContext.
const AuthEventListener = () => {
  const { logout } = useContext(AuthContext);
  const navigate = useNavigate();

  useEffect(() => {
    const onUnauthorized = () => {
      // Clear auth state and navigate using react-router (no full page reload)
      logout();
      navigate("/login");
    };

    window.addEventListener("auth:unauthorized", onUnauthorized);
    return () => window.removeEventListener("auth:unauthorized", onUnauthorized);
  }, [logout, navigate]);

  return null;
};

const theme = createTheme({
  palette: {
    primary: { main: "#066c63", dark: "#064e49", light: "#58a69b" },
    secondary: { main: "#15393c" },
    background: { default: "#fcfcfa", paper: "#fff" },
    text: { primary: "#112f35", secondary: "#52696c" },
    divider: "#dbe4e3"
  },
  shape: {borderRadius: 7},
  typography: {
    fontFamily: 'Inter, "Segoe UI", Arial, sans-serif',
    h4: {fontFamily: "Georgia, serif", fontSize: "clamp(29px, 4vw, 44px)", letterSpacing:"-0.035em"},
    h5: {fontSize:"1.35rem", letterSpacing:"-0.02em"},
    button: {fontWeight:600, textTransform:"none"}
  },
  components: {
    MuiButton: {
      defaultProps: {variant:"contained", disableElevation:true},
      styleOverrides: {root:{borderRadius:12,padding:"10px 19px"},sizeSmall:{padding:"7px 12px"}}
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: {root:{borderRadius:18,backgroundImage:"none",border:"1px solid #dbe4e3"}}
    },
    MuiOutlinedInput: {
      styleOverrides: {root:{borderRadius:12,backgroundColor:"#fff"},notchedOutline:{borderColor:"#bdcfca"}}
    },
    MuiChip: {styleOverrides:{root:{borderRadius:10,fontWeight:600}}},
    MuiTableCell: {styleOverrides:{head:{color:"#264f4c",fontWeight:600,backgroundColor:"#edf5f2"}}},
    MuiDialogTitle: {styleOverrides:{root:{fontFamily:"Georgia, serif",fontSize:"1.55rem"}}}
  }
});

const App = () => (
  <ThemeProvider theme={theme}>
    <CssBaseline />
    <Router>
      <Routes>
        <Route path="/demo/*" element={<Demo />} />
        <Route path="/*" element={<AuthProvider><LiveSite /></AuthProvider>} />
      </Routes>
    </Router>
  </ThemeProvider>
);

function LiveSite() {
  const { pathname } = useLocation();
  if (["/", "/hotels", "/hotels/"].includes(pathname)) {
    return <><AuthEventListener /><NonAdminRoute><Hotels /></NonAdminRoute></>;
  }
  return (
    <div className="rw-live">
      <Navbar />
      <AuthEventListener />
      <Routes>
        <Route path="/admin-ui/*" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
        <Route path="*" element={
          <main className="rw-wrap guest-content">
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/admin-login" element={<AdminLogin />} />
              <Route path="/register" element={<Register />} />
              <Route path="/hotels/:id" element={<HotelDetail />} />
              <Route path="/bookings" element={<ProtectedRoute><MyBookings /></ProtectedRoute>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        }/>
      </Routes>
    </div>
  );
}

export default App;
