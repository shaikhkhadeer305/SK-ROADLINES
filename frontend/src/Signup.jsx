import React, { useState } from "react";
import "./Auth.css";

const API = "http://127.0.0.1:8000";

function Signup({ onSignup, onShowLogin }) {
  const [companyName, setCompanyName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSignup = async (e) => {
    e.preventDefault();
    setMessage("");

    if (companyName.trim().length < 2) {
      setMessage("Company name must contain at least 2 characters.");
      return;
    }

    if (username.trim().length < 3) {
      setMessage("Username must contain at least 3 characters.");
      return;
    }

    if (password.length < 8) {
      setMessage("Password must contain at least 8 characters.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API}/auth/signup`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          company_name: companyName.trim(),
          username: username.trim(),
          password: password
        })
      });

      const responseText = await response.text();

      let data = {};

      try {
        data = responseText ? JSON.parse(responseText) : {};
      } catch {
        throw new Error(
          `Server returned an unexpected response. HTTP ${response.status}`
        );
      }

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : `Signup failed. HTTP ${response.status}`
        );
      }

      alert("Company account created successfully! Please login.");

      setCompanyName("");
      setUsername("");
      setPassword("");

      if (onSignup) {
        onSignup();
      }

    } catch (error) {
      console.error("Signup Error:", error);

      if (error instanceof TypeError) {
        setMessage(
          "Cannot connect to backend. Check backend server and CORS settings."
        );
      } else {
        setMessage(error.message || "Signup failed. Please try again.");
      }

    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <form className="auth-card" onSubmit={handleSignup}>
        <h1>Truck Matching System</h1>

        <h2>Create Company Account</h2>

        <input
          type="text"
          placeholder="Enter Company Name"
          value={companyName}
          onChange={(e) => setCompanyName(e.target.value)}
          minLength={2}
          maxLength={100}
          required
        />

        <input
          type="text"
          placeholder="Enter Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          minLength={3}
          maxLength={50}
          required
        />

        <input
          type="password"
          placeholder="Enter Password (minimum 8 characters)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={8}
          required
        />

        <button type="submit" disabled={loading}>
          {loading ? "Creating Account..." : "Sign Up"}
        </button>

        {message && (
          <p style={{ color: "red", marginTop: "15px" }}>
            {message}
          </p>
        )}

        <p>
          Already have an account?

          <button
            type="button"
            onClick={onShowLogin}
          >
            Login
          </button>
        </p>
      </form>
    </div>
  );
}

export default Signup;