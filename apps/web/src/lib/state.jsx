import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import { api } from "./api";
const Context = createContext(null);
export function AppProvider({ children }) {
  const [user, setUser] = useState(null),
    [loading, setLoading] = useState(true),
    [cart, setCart] = useState([]);
  const refreshCart = useCallback(async () => {
    try {
      setCart(await api("/cart"));
    } catch {
      setCart([]);
    }
  }, []);
  useEffect(() => {
    api("/auth/me")
      .then(setUser)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    if (user && !user.must_change_password) refreshCart();
    else setCart([]);
  }, [user, refreshCart]);
  const logout = async () => {
    await api("/auth/logout", { method: "POST" });
    setUser(null);
    setCart([]);
  };
  return (
    <Context.Provider
      value={{ user, setUser, loading, cart, setCart, refreshCart, logout }}
    >
      {children}
    </Context.Provider>
  );
}
export const useApp = () => useContext(Context);
export function useQuery(path) {
  const [data, setData] = useState(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    api(path)
      .then((x) => {
        if (active) setData(x);
      })
      .catch((e) => {
        if (active) setError(e);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [path, version]);
  return {
    data,
    loading,
    error,
    reload: () => setVersion((v) => v + 1),
    setData,
  };
}
