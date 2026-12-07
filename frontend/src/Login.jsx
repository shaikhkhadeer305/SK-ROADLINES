import React, { useState } from "react";
import "./Auth.css";

function Login({ onLogin, onShowSignup }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");

  const [showForgotPassword, setShowForgotPassword] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [loading, setLoading] = useState(false);

  // LOGIN FUNCTION
  const handleLogin = async (e) => {
    e.preventDefault();

    setMessage("Please wait...");
    setMessageType("");

    setLoading(true);

    try {
      const response = await fetch(
        "http://127.0.0.1:8000/auth/login",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            username,
            password
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.detail || "Login failed");
        setMessageType("error");
        return;
      }

      sessionStorage.setItem("token", data.token);
      sessionStorage.setItem("username", data.username);

      setMessage("Login successful!");
      setMessageType("success");

      onLogin(data);

    } catch (error) {
      setMessage("Backend connection failed. Please check server.");
      setMessageType("error");

    } finally {
      setLoading(false);
    }
  };

  // FORGOT PASSWORD FUNCTION
  const handleForgotPassword = async (e) => {
    e.preventDefault();

    if (newPassword.length < 8) {
      setMessage("New password must contain at least 8 characters.");
      setMessageType("error");
      return;
    }

    if (newPassword !== confirmPassword) {
      setMessage("Passwords do not match.");
      setMessageType("error");
      return;
    }

    setLoading(true);
    setMessage("Resetting password...");
    setMessageType("");

    try {
      const response = await fetch(
        "http://127.0.0.1:8000/auth/forgot-password",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            username: username.trim(),
            new_password: newPassword
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.detail || "Password reset failed.");
        setMessageType("error");
        return;
      }

      setMessage("Password reset successfully! Please login.");
      setMessageType("success");

      setPassword("");
      setNewPassword("");
      setConfirmPassword("");

      setShowForgotPassword(false);

    } catch (error) {
      setMessage("Backend connection failed. Please check server.");

      setMessageType("error");

    } finally {
      setLoading(false);
    }
  };

  // RETURN TO LOGIN
  const backToLogin = () => {
    setShowForgotPassword(false);
    setNewPassword("");
    setConfirmPassword("");
    setMessage("");
    setMessageType("");
  };

  return (
    <div className="auth-container">

      <form
        className="auth-card"
        onSubmit={
          showForgotPassword
            ? handleForgotPassword
            : handleLogin
        }
      >

        <h1>Truck Matching System</h1>

        {showForgotPassword ? (
          <>
            <h2>Forgot Password</h2>

            <input
              type="text"
              placeholder="Enter Registered Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />

            <input
              type="password"
              placeholder="Enter New Password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength="8"
              required
            />

            <input
              type="password"
              placeholder="Confirm New Password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              minLength="8"
              required
            />

            <button type="submit" disabled={loading}>
              {loading ? "Please wait..." : "Reset Password"}
            </button>

            <button
              type="button"
              onClick={backToLogin}
              disabled={loading}
            >
              Back to Login
            </button>
          </>
        ) : (
          <>
            <h2>Login</h2>

            <input
              type="text"
              placeholder="Enter Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />

            <input
              type="password"
              placeholder="Enter Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <button type="submit" disabled={loading}>
              {loading ? "Please wait..." : "Login"}
            </button>

            <p>
              <button
                type="button"
                onClick={() => {
                  setShowForgotPassword(true);
                  setMessage("");
                  setMessageType("");
                }}
              >
                Forgot Password?
              </button>
            </p>

            <p>
              Don't have an account?

              <button
                type="button"
                onClick={onShowSignup}
              >
                Sign Up
              </button>
            </p>
          </>
        )}

        {message && (
          <p
            style={{
              color:
                messageType === "success"
                  ? "green"
                  : messageType === "error"
                  ? "red"
                  : "black",
              fontWeight: "bold"
            }}
          >
            {message}
          </p>
        )}

      </form>
    </div>
  );
}

export default Login;