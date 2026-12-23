/**
 * Auth Store
 * Combined authentication utilities and React Context for auth state management
 */

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from "react";
import { useNavigate } from "react-router";
import apiClient, { tokenStorage, waitForPendingRefresh } from "@/api/axios";
import { queryClient } from "@/api/queryClient";
import { AUTH } from "@/api/endpoints";
import { detectCountry } from "@/utils/locale";
import { myProfileOptions } from "@/features/users/users.hooks";
import { canAccess, homeFor, type ActingOrg } from "./permissions";
import {
  PasswordChangeRequiredError,
  type StoredUser,
  type LoginRequest,
  type LoginResponse,
  type AuthContextType,
  type GymSwitchResponse,
} from "./auth.types";

// Storage Keys
const TOKEN_KEY = "gymmate_access_token";
const REFRESH_TOKEN_KEY = "gymmate_refresh_token";
const USER_KEY = "gymmate_user";

/**
 * Auth Storage Utilities
 */
export const authStorage = {
  // Access Token
  getToken: (): string | null => localStorage.getItem(TOKEN_KEY),
  setToken: (token: string): void => localStorage.setItem(TOKEN_KEY, token),
  removeToken: (): void => localStorage.removeItem(TOKEN_KEY),

  // Refresh Token
  getRefreshToken: (): string | null => localStorage.getItem(REFRESH_TOKEN_KEY),
  setRefreshToken: (token: string): void =>
    localStorage.setItem(REFRESH_TOKEN_KEY, token),
  removeRefreshToken: (): void => localStorage.removeItem(REFRESH_TOKEN_KEY),

  // User
  getUser: (): StoredUser | null => {
    const user = localStorage.getItem(USER_KEY);
    if (!user) return null;
    try {
      return JSON.parse(user);
    } catch {
      // Corrupt data in localStorage â€” clear it and return null
      authStorage.clearDataByKey(USER_KEY);
      return null;
    }
  },
  setUser: (user: StoredUser): void =>
    localStorage.setItem(USER_KEY, JSON.stringify(user)),
  removeUser: (): void => localStorage.removeItem(USER_KEY),

  // Check if authenticated
  isAuthenticated: (): boolean => !!authStorage.getToken(),

  // Clear all auth data
  clearAuth: (): void => {
    authStorage.removeToken();
    authStorage.removeRefreshToken();
    authStorage.removeUser();
    // Otherwise the next account to sign in would send this account's X-Gym-Id header.
    tokenStorage.removeCurrentGym();
  },

  // clear user
  clearUser: (): void => {
    authStorage.removeUser();
  },

  // clear data by key
  clearDataByKey: (key: string): void => {
    localStorage.removeItem(key);
  },

  // Get authorization header
  getAuthHeader: (): string => {
    const token = authStorage.getToken();
    return token ? `Bearer ${token}` : "";
  },
};

// For backward compatibility
export const authUtils = authStorage;

/**
 * Auth API Functions
 */
export const authAPI = {
  login: async (
    data: LoginRequest
  ): Promise<{ success: boolean; message: string; data: LoginResponse }> => {
    const response = await apiClient.post(AUTH.LOGIN, data);
    return response.data;
  },

  logout: async (
    token: string
  ): Promise<{ success: boolean; message: string; data: void }> => {
    const response = await apiClient.post(
      AUTH.LOGOUT,
      {},
      {
        headers: { Authorization: token },
      }
    );
    return response.data;
  },

  switchGym: async (
    gymId: string
  ): Promise<{ success: boolean; message: string; data: GymSwitchResponse }> => {
    const response = await apiClient.post(AUTH.SWITCH_GYM(gymId));
    return response.data;
  },

  changePassword: async (
    currentPassword: string,
    newPassword: string
  ): Promise<{ success: boolean; message: string; data: void }> => {
    const response = await apiClient.post(AUTH.CHANGE_PASSWORD, {
      currentPassword,
      newPassword,
    });
    return response.data;
  },

  getCurrentGym: async (): Promise<{
    success: boolean;
    message: string;
    data: GymSwitchResponse;
  }> => {
    const response = await apiClient.get(AUTH.CURRENT_GYM);
    return response.data;
  },
};

/**
 * Helper to get error message from axios error
 */
const getErrorMessage = (error: unknown): string => {
  if (error && typeof error === "object" && "response" in error) {
    const axiosError = error as { response?: { data?: { message?: string } }; message?: string };
    return axiosError.response?.data?.message || axiosError.message || "An error occurred";
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "An unexpected error occurred";
};

/**
 * Resolve timezone locally without leaking the client IP to third-party services.
 */
const detectBrowserTimezone = (): string | undefined =>
  Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;

/**
 * Registration Functions
 */
export const registerGymOwner = async (
  email: string,
  password: string,
  firstName: string,
  lastName: string,
  phone?: string,
  organisationName?: string,
  gymName?: string,
  timezone?: string,
  country?: string
): Promise<{ userId: string; message: string }> => {
  try {
    // Timezone: explicit -> browser Intl API -> UTC.
    const resolvedTimezone = timezone || detectBrowserTimezone() || "UTC";

    // Country drives the gym's default currency on the server. Infer it from the phone's
    // dial code, then the timezone. When neither is conclusive send nothing, so the server
    // applies the platform default (Nigeria) rather than a wrong "United States".
    const resolvedCountry = country || detectCountry(phone, resolvedTimezone);

    const response = await apiClient.post(AUTH.REGISTER_OWNER, {
      email,
      password,
      firstName,
      lastName,
      phone,
      organisationName: organisationName || `${firstName}'s Organisation`,
      gymName: gymName || `${firstName}'s Gym`,
      timezone: resolvedTimezone,
      country: resolvedCountry,
    });

    return {
      userId: response.data.data.id,
      message: response.data.message,
    };
  } catch (error) {
    throw new Error(getErrorMessage(error) || "Registration failed");
  }
};

export const registerMember = async (
  email: string,
  password: string,
  firstName: string,
  lastName: string,
  phone?: string
): Promise<void> => {
  try {
    await apiClient.post(AUTH.REGISTER_MEMBER, {
      email,
      password,
      firstName,
      lastName,
      phone,
    });
  } catch (error) {
    throw new Error(getErrorMessage(error) || "Registration failed");
  }
};

// BUG-002: backend now issues tokens on successful verification instead of leaving the
// user verified-but-signed-out, so this returns them for the caller to log the user in
// immediately instead of forcing a separate /login round trip.
export const verifyOtp = async (
  userId: string,
  otp: string
): Promise<{
  accessToken?: string;
  refreshToken?: string;
  role?: string;
  organisationId?: string;
}> => {
  try {
    const response = await apiClient.post(AUTH.VERIFY_OTP, {
      userId,
      otp,
    });
    const data = response.data?.data ?? {};
    return {
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      role: data.role,
      organisationId: data.organisationId,
    };
  } catch (error) {
    throw new Error(getErrorMessage(error) || "OTP verification failed");
  }
};

export const resendOtp = async (userId: string): Promise<void> => {
  try {
    await apiClient.post(AUTH.RESEND_OTP, {
      userId,
    });
  } catch (error) {
    throw new Error(getErrorMessage(error) || "Failed to resend OTP");
  }
};

export const requestPasswordReset = async (email: string): Promise<void> => {
  try {
    await apiClient.post(AUTH.PASSWORD_RESET_REQUEST, { email });
  } catch (error) {
    throw new Error(getErrorMessage(error) || "Failed to request password reset");
  }
};

export const confirmPasswordReset = async (
  token: string,
  newPassword: string
): Promise<void> => {
  try {
    await apiClient.post(AUTH.PASSWORD_RESET_CONFIRM, {
      token,
      newPassword,
    });
  } catch (error) {
    throw new Error(getErrorMessage(error) || "Failed to reset password");
  }
};

// Backward compatibility - defaults to gym owner registration
export const register = registerGymOwner;

/**
 * Auth Context
 */
const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<StoredUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();

  // Check for existing auth on mount
  useEffect(() => {
    const initAuth = () => {
      const storedUser = authStorage.getUser();
      const token = authStorage.getToken();

      if (storedUser && token) {
        setUser(storedUser);
      }
      setIsLoading(false);
    };

    initAuth();
  }, []);

  // Refresh permissions from /users/me so backend role/permission changes take effect promptly.
  // Going through the query cache means the several runs this effect makes (mount, the user
  // being restored from storage, StrictMode in dev) and the profile screens share one request.
  useEffect(() => {
    if (!authStorage.getToken() || !authStorage.getUser()) return;
    let cancelled = false;
    queryClient
      .fetchQuery(myProfileOptions)
      .then((profile) => {
        if (cancelled) return;
        const current = authStorage.getUser();
        if (!current) return;
        const latestPermissions: string[] = profile?.permissions ?? [];
        const changed =
          !current.permissions ||
          current.permissions.length !== latestPermissions.length ||
          current.permissions.some((p, i) => p !== latestPermissions[i]);
        if (changed) {
          const updated: StoredUser = { ...current, permissions: latestPermissions };
          authStorage.setUser(updated);
          setUser(updated);
        }
      })
      .catch(() => {
        if (cancelled) return;
        const current = authStorage.getUser();
        if (current && !current.permissions) setUser({ ...current, permissions: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [user?.userId]);

  // NOTE: login deliberately does NOT toggle the global `isLoading` flag —
  // that flag drives full-page spinners in ProtectedRoute/PublicRoute and is
  // reserved for the initial auth bootstrap. Forms show their own pending
  // state (e.g. react-hook-form's isSubmitting) on the submit button.
  const login = async (credentials: LoginRequest, redirectTo?: string) => {
    try {
      const response = await authAPI.login(credentials);

      if (response.success && response.data) {
        const {
          accessToken,
          refreshToken,
          userId,
          email,
          firstName,
          lastName,
          role,
          organisationId,
          gymId,
          emailVerified,
          permissions,
          passwordChangeRequired,
        } = response.data;

        // A member with a temporary password gets no tokens, only a token for the app's
        // set-password step. Members don't use the web: store nothing and say where to go.
        if (passwordChangeRequired) {
          throw new PasswordChangeRequiredError();
        }

        // Check if email is verified
        if (!emailVerified) {
          // Redirect to verify email page with user data
          navigate("/verify-email", {
            state: {
              email,
              userId,
              firstName,
              lastName,
            },
            replace: true,
          });
          return;
        }

        // Email is verified, proceed with normal login
        if (!accessToken || !refreshToken) {
          throw new Error("Invalid login response");
        }

        // Reset any previous session cache / gym context before writing new auth state
        queryClient.clear();
        authStorage.clearAuth();

        // Store tokens
        authStorage.setToken(accessToken);
        authStorage.setRefreshToken(refreshToken);
        if (gymId) {
          tokenStorage.setCurrentGym(gymId);
        }

        // Store user info
        const userData: StoredUser = {
          userId,
          email,
          firstName,
          lastName,
          role,
          organisationId: organisationId || "",
          gymId: gymId || "",
          permissions,
        };
        authStorage.setUser(userData);
        setUser(userData);

        // Navigate to the page the user originally wanted (internal relative path only),
        // otherwise to their home screen.
        const isSafeInternalPath =
          !!redirectTo &&
          redirectTo.startsWith("/") &&
          !redirectTo.startsWith("//");
        const target =
          isSafeInternalPath && canAccess(userData, redirectTo)
            ? redirectTo
            : homeFor(userData);
        navigate(target, { replace: true });
      } else {
        throw new Error(response.message || "Login failed");
      }
    } catch (error) {
      if (error instanceof PasswordChangeRequiredError) throw error;
      console.error("Login error:", getErrorMessage(error));
      throw new Error(getErrorMessage(error));
    }
  };

  const logout = async () => {
    try {
      setIsLoading(true);
      const token = authStorage.getToken();

      if (token) {
        // Call logout API
        await authAPI.logout(`Bearer ${token}`);
      }
    } catch (error) {
      console.error("Logout error:", getErrorMessage(error));
      // Continue with local logout even if API call fails
    } finally {
      // Clear local auth data and cached queries
      queryClient.clear();
      authStorage.clearAuth();
      setUser(null);
      setIsLoading(false);

      // Navigate to login
      navigate("/login");
    }
  };

  const refreshUserData = () => {
    const storedUser = authStorage.getUser();
    setUser(storedUser);
  };

  const switchGym = async (gymId: string) => {
    const current = authStorage.getUser();
    // A platform admin acting inside an organisation has no gym in the token: the API takes the
    // gym from X-Gym-Id (checked against the organisation), so only the stored gym changes.
    if (current?.actingOrg) {
      const updated: StoredUser = { ...current, gymId };
      tokenStorage.setCurrentGym(gymId);
      authStorage.setUser(updated);
      setUser(updated);
      await queryClient.invalidateQueries();
      return;
    }
    try {
      setIsLoading(true);
      await waitForPendingRefresh();
      const response = await authAPI.switchGym(gymId);

      if (response.success && response.data) {
        const {
          accessToken,
          refreshToken,
          gymId: newGymId,
          organisationId,
        } = response.data;

        // Update tokens
        authStorage.setToken(accessToken);
        authStorage.setRefreshToken(refreshToken);

        tokenStorage.setCurrentGym(newGymId);
        await queryClient.invalidateQueries();

        // Update user with new gym context
        const currentUser = authStorage.getUser();
        if (currentUser) {
          const updatedUser: StoredUser = {
            ...currentUser,
            gymId: newGymId,
            organisationId: organisationId,
          };
          authStorage.setUser(updatedUser);
          setUser(updatedUser);
        }
      } else {
        throw new Error(response.message || "Failed to switch gym");
      }
    } catch (error) {
      console.error("Gym switch error:", getErrorMessage(error));
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  // Platform admin acting inside an organisation. A full page load resets cached data from the
  // previous context; axios sends X-Organisation-Id from the stored user.
  const setActingOrg = (actingOrg: ActingOrg | null) => {
    const current = authStorage.getUser();
    if (!current) return;
    const updated: StoredUser = { ...current, actingOrg, gymId: "" };
    authStorage.setUser(updated);
    tokenStorage.removeCurrentGym();
    window.location.assign(homeFor(updated));
  };

  const startActingAs = (org: ActingOrg) => setActingOrg(org);
  const stopActing = () => setActingOrg(null);

  const value: AuthContextType = {
    user,
    isAuthenticated: !!user && authStorage.isAuthenticated(),
    isLoading,
    login,
    logout,
    refreshUserData,
    switchGym,
    startActingAs,
    stopActing,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export { AuthContext };
