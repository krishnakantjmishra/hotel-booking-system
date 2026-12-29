import React, { useContext, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Paper,
  Stack,
  TextField,
  Typography,
  Fade,
} from "@mui/material";
import { useLocation, useNavigate } from "react-router-dom";
import api from "../api/axios";
import { AuthContext } from "../context/AuthContext";

const Login = () => {
  const { loginEmail } = useContext(AuthContext);

  // User Form
  const location = useLocation();
  const [userEmail, setUserEmail] = useState(location.state?.bookingEmail || "");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);

  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  const handleSendOTP = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setSubmitting(true);
    try {
      await api.post("/v1/bookings/otp/request/", { email: userEmail });
      setOtpSent(true);
      setSuccessMsg("Check your inbox and spam folder. Your code expires in 10 minutes.");
    } catch (err) {
      setError(err.response?.data?.error || "Failed to send OTP. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setSubmitting(true);
    try {
      const res = await api.post("/v1/bookings/otp/verify/", { email: userEmail, otp });
      // response contains { token: "..." } which is the email_token
      loginEmail(res.data.token, userEmail.trim().toLowerCase());
      navigate("/bookings", {replace:true});
    } catch (err) {
      setError(err.response?.data?.error || "Invalid OTP");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
      <Fade in={true} timeout={600}>
        <Paper
          elevation={8}
          sx={{
            p: 4,
            width: "100%",
            maxWidth: 480,
            borderRadius: 4,
            background: "linear-gradient(145deg, #ffffff 0%, #f8f9fa 100%)",
          }}
        >
          <Box textAlign="center" mb={3}>
            <Typography variant="h4" fontWeight={700} gutterBottom>
              My Bookings
            </Typography>
            <Typography color="text.secondary" variant="body1">
              Use the email from your reservation. We’ll send a one-time code to verify it.
            </Typography>
          </Box>

          <Stack spacing={3}>
            {error && <Alert severity="error">{error}</Alert>}
            {successMsg && <Alert severity="success">{successMsg}</Alert>}

            {!otpSent ? (
              <form onSubmit={handleSendOTP}>
                <Stack spacing={3}>
                  <TextField
                    label="Email Address"
                    type="email"
                    value={userEmail}
                    onChange={(e) => setUserEmail(e.target.value)}
                    fullWidth
                    required
                    helperText="Enter the email you used for booking"
                    autoFocus
                  />
                  <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    disabled={submitting}
                    fullWidth
                  >
                    {submitting ? "Sending..." : "Send OTP"}
                  </Button>
                </Stack>
              </form>
            ) : (
              <form onSubmit={handleVerifyOTP}>
                <Stack spacing={3}>
                  <Typography variant="body2" textAlign="center">
                    Enter the OTP sent to <strong>{userEmail}</strong>
                  </Typography>
                  <TextField
                    label="OTP Code"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    fullWidth
                    required
                    autoFocus
                  />
                  <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    disabled={submitting}
                    fullWidth
                  >
                    {submitting ? "Verifying..." : "Verify & View Bookings"}
                  </Button>
                  <Button disabled={submitting} onClick={() => { setOtpSent(false); setOtp(""); setError(""); setSuccessMsg(""); }} sx={{ alignSelf: 'center' }}>
                    Change email or request another code
                  </Button>
                </Stack>
              </form>
            )}
          </Stack>
        </Paper>
      </Fade>
    </Box>
  );
};

export default Login;
