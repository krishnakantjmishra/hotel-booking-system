import React from "react";
import {
  Box,
  Paper,
  Stack,
  Typography,
  Fade,
} from "@mui/material";

const Register = () => {
  // Registration is disabled for normal users per new requirements.
  // Keep the page so old links do not 404; explain how to get admin accounts instead.
  return (
    <Box display="flex" justifyContent="center" alignItems="center" minHeight="60vh">
      <Fade in={true} timeout={600}>
        <Paper
          className="account-panel"
          sx={{
            p: {xs: 3, sm: 4}, width: "100%", maxWidth: 480,
          }}
        >
          <Stack spacing={3}>
            <Box textAlign="center">
              <Typography variant="h4" fontWeight={700} gutterBottom sx={{ mb: 1 }}>
                Registration disabled
              </Typography>
              <Typography color="text.secondary" variant="body1">
                Creating normal user accounts is disabled. Admin users must be created via the Django admin panel.
              </Typography>
            </Box>
          </Stack>
        </Paper>
      </Fade>
    </Box>
  );
};

export default Register;
