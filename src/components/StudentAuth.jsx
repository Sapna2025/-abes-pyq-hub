
import { useState } from "react";
import { supabase } from "../lib/supabase";
import {
  GraduationCap,
  ArrowLeft,
  Mail,
  CheckCircle
} from "lucide-react";

function StudentAuth({ onLogin, onBack }) {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [studentName, setStudentName] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [verificationSent, setVerificationSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      if (isLogin) {
        const { data, error } =
          await supabase.auth.signInWithPassword({
            email,
            password,
          });

        if (error) throw error;

        onLogin(data.user);
      } else {
        const { data, error } =
          await supabase.auth.signUp({
            email,
            password,
            options: {
              data: {
                full_name: studentName,
              },
            },
          });

        if (error) throw error;

        if (data.session) {
          onLogin(data.user);
        } else {
          setVerificationSent(true);
        }
      }
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="student-auth-container">

      <button
        type="button"
        className="back-home-btn"
        onClick={onBack}
      >
        <ArrowLeft size={18} />
        Back to Homepage
      </button>

      <div className="student-auth-card">

        {verificationSent ? (
          <div className="verification-success">

            <div className="verification-icon">
              <Mail size={42} />
            </div>

            <h2>Verify Your Email</h2>

            <p className="verification-brand">
              ABES PYQ HUB
            </p>

            <CheckCircle
              size={38}
              color="#16a34a"
            />

            <h3>Registration Successful!</h3>

            <p>
              We have sent a verification link to:
            </p>

            <strong className="verification-email">
              {email}
            </strong>

            <p>
              Please open your inbox and click the
              verification link to activate your account.
            </p>

            <p className="verification-note">
              If you don't see the email, check your
              spam or junk folder.
            </p>

            <button
              type="button"
              className="auth-toggle"
              onClick={() => {
                setVerificationSent(false);
                setIsLogin(true);
                setPassword("");
                setMessage("");
              }}
            >
              Go to Student Login
            </button>

          </div>
        ) : (
          <>
            <GraduationCap size={42} />

            <h2>
              {isLogin
                ? "Student Login"
                : "Student Registration"}
            </h2>

            <p>ABES PYQ HUB</p>

            <form onSubmit={handleSubmit}>

              {!isLogin && (
                <input
                  type="text"
                  placeholder="Full Name"
                  value={studentName}
                  onChange={(e) =>
                    setStudentName(e.target.value)
                  }
                  required
                />
              )}

              <input
                type="email"
                placeholder="Email Address"
                value={email}
                onChange={(e) =>
                  setEmail(e.target.value)
                }
                required
              />

              <input
                type="password"
                placeholder="Password (minimum 8 characters)"
                value={password}
                onChange={(e) =>
                  setPassword(e.target.value)
                }
                minLength={8}
                required
              />

              <button type="submit" disabled={loading}>
                {loading
                  ? "Please wait..."
                  : isLogin
                  ? "Login"
                  : "Create Account"}
              </button>

            </form>

            {message && (
              <p className="auth-message">{message}</p>
            )}

            <button
              type="button"
              className="auth-toggle"
              onClick={() => {
                setIsLogin(!isLogin);
                setMessage("");
              }}
            >
              {isLogin
                ? "New student? Create an account"
                : "Already registered? Login"}
            </button>
          </>
        )}

      </div>
    </div>
  );
}

export default StudentAuth;
