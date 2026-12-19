import { useCallback, useEffect, useState } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import GoogleSignInButton from "../../components/common/GoogleSignInButton.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { isNonEmpty, isValidEmail } from "../../utils/validators.js";

function extractErrorMessage(error, fallback) {
  return (
    error?.response?.data?.error ||
    error?.response?.data?.message ||
    error?.message ||
    fallback
  );
}

export default function Register() {
  const { register, loginWithGoogle, isAuthenticated, isLoading, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const redirectTarget = useCallback(
    (signedInUser) => {
      const fromPath = location.state?.from?.pathname;
      if (fromPath && fromPath !== "/login" && fromPath !== "/register") {
        const search = location.state?.from?.search || "";
        return `${fromPath}${search}`;
      }
      return signedInUser?.role === "ADMIN" ? "/admin" : "/";
    },
    [location.state]
  );

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      navigate(redirectTarget(user), { replace: true });
    }
  }, [isLoading, isAuthenticated, user, navigate, redirectTarget]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (!isNonEmpty(trimmedName)) {
      setError("Enter your full name.");
      return;
    }
    if (!isValidEmail(trimmedEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const nextUser = await register({
        name: trimmedName,
        email: trimmedEmail,
        password,
      });
      navigate(redirectTarget(nextUser), { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, "Unable to create account. Please try again."));
    } finally {
      setSubmitting(false);
    }
  }

  const handleGoogleCredential = useCallback(
    async (credential) => {
      setError("");
      setSubmitting(true);
      try {
        const nextUser = await loginWithGoogle(credential);
        navigate(redirectTarget(nextUser), { replace: true });
      } catch (err) {
        setError(extractErrorMessage(err, "Google sign-in failed. Please try again."));
      } finally {
        setSubmitting(false);
      }
    },
    [loginWithGoogle, navigate, redirectTarget]
  );

  return (
    <section className="mx-auto flex min-h-[calc(100vh-140px)] max-w-md items-center px-4 py-12 sm:px-6">
      <div className="w-full rounded-2xl border border-stone-200 bg-white p-7 shadow-xs sm:p-8">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-semibold tracking-tight text-[#29231f]">
            Create your account
          </h1>
          <p className="mt-1.5 text-sm text-stone-500">
            Save favorites, track handmade orders, and enjoy seamless checkout.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="register-name"
              className="mb-1.5 block text-sm font-medium text-stone-700"
            >
              Full name
            </label>
            <input
              id="register-name"
              type="text"
              autoComplete="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Priya Sharma"
              className="w-full rounded-lg border border-stone-300 px-3.5 py-2.5 text-sm text-[#29231f] outline-none transition-colors focus:border-amber-800 focus:ring-2 focus:ring-amber-800/15"
            />
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="mb-1.5 block text-sm font-medium text-stone-700"
            >
              Email address
            </label>
            <input
              id="register-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-stone-300 px-3.5 py-2.5 text-sm text-[#29231f] outline-none transition-colors focus:border-amber-800 focus:ring-2 focus:ring-amber-800/15"
            />
          </div>

          <div>
            <label
              htmlFor="register-password"
              className="mb-1.5 block text-sm font-medium text-stone-700"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="register-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full rounded-lg border border-stone-300 px-3.5 py-2.5 pr-10 text-sm text-[#29231f] outline-none transition-colors focus:border-amber-800 focus:ring-2 focus:ring-amber-800/15"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="register-confirm-password"
              className="mb-1.5 block text-sm font-medium text-stone-700"
            >
              Confirm password
            </label>
            <input
              id="register-confirm-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter your password"
              className="w-full rounded-lg border border-stone-300 px-3.5 py-2.5 text-sm text-[#29231f] outline-none transition-colors focus:border-amber-800 focus:ring-2 focus:ring-amber-800/15"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#29231f] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-amber-900 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {submitting && <Loader2 className="size-4 animate-spin" />}
            {submitting ? "Creating account..." : "Create account"}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-stone-200" />
          <span className="text-xs uppercase tracking-wider text-stone-400">or</span>
          <div className="h-px flex-1 bg-stone-200" />
        </div>

        <GoogleSignInButton
          onCredential={handleGoogleCredential}
          onError={(msg) => setError(msg)}
          text="signup_with"
        />

        <p className="mt-6 text-center text-sm text-stone-600">
          Already have an account?{" "}
          <Link
            to="/login"
            state={location.state}
            className="font-medium text-amber-900 underline underline-offset-4 hover:text-amber-700"
          >
            Sign in
          </Link>
        </p>
      </div>
    </section>
  );
}