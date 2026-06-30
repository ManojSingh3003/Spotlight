import React, { createContext, useContext, useEffect, useState } from "react";
import { auth, db, googleProvider } from "../config/firebase";
import { onAuthStateChanged, signInWithPopup, signOut } from "firebase/auth";
import type { User } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";

interface AuthContextType {
  user: User | null;
  role: "citizen" | "coordinator" | null;
  points: number;
  loading: boolean;
  login: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
};

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<"citizen" | "coordinator" | null>(null);
  const [points, setPoints] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        try {
          const userRef = doc(db, "users", currentUser.uid);
          const userSnap = await getDoc(userRef);
          
          if (!userSnap.exists()) {
            // ponytail: create if missing, keep it simple
            await setDoc(userRef, {
              uid: currentUser.uid,
              email: currentUser.email,
              displayName: currentUser.displayName,
              photoURL: currentUser.photoURL,
              role: "citizen",
              reputationPoints: 0,
              createdAt: new Date(),
              lastActiveAt: new Date()
            });
            setRole("citizen");
            setPoints(0);
          } else {
            const data = userSnap.data();
            setRole(data.role || "citizen");
            setPoints(data.reputationPoints || 0);
          }
        } catch (error) {
          console.error("Firestore Error:", error);
          // Fallback so the app doesn't freeze
          setRole("citizen");
          setPoints(0);
        }
      } else {
        setRole(null);
        setPoints(0);
      }
      setLoading(false);
    });
  }, []);

  const login = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const logout = async () => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider value={{ user, role, points, loading, login, logout }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
