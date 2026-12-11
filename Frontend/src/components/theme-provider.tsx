import { createContext, useContext, useEffect, useState } from "react"

type Theme = "dark" | "light" | "system"

type ThemeProviderProps = {
  children: React.ReactNode
  defaultTheme?: Theme
  storageKey?: string
}

type ThemeProviderState = {
  theme: Theme
  setTheme: (theme: Theme) => void
}

const initialState: ThemeProviderState = {
  theme: "system",
  setTheme: () => null,
}

const ThemeProviderContext = createContext<ThemeProviderState>(initialState)

// localStorage can be unavailable (blocked cookies, some in-app browsers).
// The theme then simply is not remembered instead of crashing the app.
const readStoredTheme = (storageKey: string): Theme | null => {
  try {
    const stored = window.localStorage.getItem(storageKey)
    return stored === "dark" || stored === "light" || stored === "system"
      ? stored
      : null
  } catch {
    return null
  }
}

const storeTheme = (storageKey: string, theme: Theme) => {
  try {
    window.localStorage.setItem(storageKey, theme)
  } catch {
    // Ignore: the choice still applies for this visit.
  }
}

export function ThemeProvider({
  children,
  defaultTheme = "system",
  storageKey = "micdrop-ui-theme",
  ...props
}: ThemeProviderProps) {
  const [theme, setTheme] = useState<Theme>(
    () => readStoredTheme(storageKey) || defaultTheme
  )

  useEffect(() => {
    const root = window.document.documentElement

    root.classList.remove("light", "dark")

    if (theme === "system") {
      const systemTheme = window.matchMedia("(prefers-color-scheme: dark)")
        .matches
        ? "dark"
        : "light"

      root.classList.add(systemTheme)
      return
    }

    root.classList.add(theme)
  }, [theme])

  const value = {
    theme,
    setTheme: (theme: Theme) => {
      storeTheme(storageKey, theme)
      setTheme(theme)
    },
  }

  return (
    <ThemeProviderContext.Provider {...props} value={value}>
      {children}
    </ThemeProviderContext.Provider>
  )
}

export const useTheme = () => {
  const context = useContext(ThemeProviderContext)

  if (context === undefined)
    throw new Error("useTheme must be used within a ThemeProvider")

  return context
}