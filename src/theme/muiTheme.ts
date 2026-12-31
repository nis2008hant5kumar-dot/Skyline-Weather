import { createTheme } from "@mui/material/styles";
import type { GlassTokens } from "../utils/weatherAtmosphere";

export function createGlassTheme(tokens: GlassTokens) {
  const blurFilter = `blur(${tokens.blurPx}px)`;
  const strongBlur = `blur(${Math.min(24, tokens.blurPx + 4)}px)`;

  return createTheme({
    palette: {
      mode: tokens.isDark ? "dark" : "light",
      primary: {
        main: tokens.accent,
        dark: tokens.accentHover,
        contrastText: tokens.accentContrast,
      },
      success: {
        main: tokens.isDark ? "#22c55e" : "#15803d",
      },
      error: {
        main: tokens.isDark ? "#f87171" : "#dc2626",
      },
      warning: {
        main: tokens.isDark ? "#fbbf24" : "#b45309",
      },
      info: {
        main: tokens.isDark ? "#60a5fa" : "#1d4ed8",
      },
      background: {
        default: "transparent",
        paper: tokens.glassBgMenu,
      },
      text: {
        primary: tokens.textPrimary,
        secondary: tokens.textSecondary,
      },
      divider: tokens.glassDivider,
    },
    shape: {
      borderRadius: 14,
    },
    typography: {
      fontFamily: '"DM Sans", system-ui, -apple-system, sans-serif',
      h1: {
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        fontWeight: 700,
        letterSpacing: "-0.025em",
      },
      h2: {
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        fontWeight: 700,
        letterSpacing: "-0.02em",
      },
      h3: {
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        fontWeight: 600,
        letterSpacing: "-0.015em",
      },
      h4: {
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        fontWeight: 600,
        letterSpacing: "-0.015em",
      },
      h5: {
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        fontWeight: 600,
        letterSpacing: "-0.01em",
      },
      h6: {
        fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif',
        fontWeight: 600,
      },
      button: {
        textTransform: "none",
        fontWeight: 600,
        fontFamily: '"DM Sans", system-ui, sans-serif',
      },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            backgroundColor: "transparent",
            color: tokens.textPrimary,
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: {
            borderRadius: 10,
            paddingLeft: 18,
            paddingRight: 18,
            minHeight: 42,
            boxShadow: "none",
            "&:hover": {
              boxShadow: "none",
            },
          },
          outlined: {
            backgroundColor: tokens.glassBgInput,
            backdropFilter: blurFilter,
            WebkitBackdropFilter: blurFilter,
            borderColor: tokens.glassBorder,
            color: tokens.textPrimary,
            "&:hover": {
              backgroundColor: tokens.glassBgStrong,
              borderColor: tokens.textSecondary,
            },
          },
        },
      },
      MuiTypography: {
        styleOverrides: {
          root: {
            textShadow: tokens.textShadow,
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            backgroundColor: tokens.glassBg,
            backdropFilter: blurFilter,
            WebkitBackdropFilter: blurFilter,
            border: `1px solid ${tokens.glassBorder}`,
            boxShadow: tokens.glassShadow,
            backgroundImage: "none",
            color: tokens.textPrimary,
            transition:
              "background-color 380ms ease, border-color 380ms ease, box-shadow 380ms ease, color 260ms ease",
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 10,
            backgroundColor: tokens.glassBgInput,
            backdropFilter: blurFilter,
            WebkitBackdropFilter: blurFilter,
            color: tokens.textPrimary,
            transition: "background-color 260ms ease, border-color 260ms ease",
            "& .MuiOutlinedInput-notchedOutline": {
              borderColor: tokens.glassBorder,
            },
            "& .MuiOutlinedInput-notchedOutline legend": {
              display: "none",
            },
            "&:hover .MuiOutlinedInput-notchedOutline": {
              borderColor: tokens.textSecondary,
            },
            "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
              borderColor: tokens.accent,
              borderWidth: 1.5,
            },
            "& .MuiSvgIcon-root": {
              color: tokens.textSecondary,
            },
          },
          notchedOutline: {
            top: 0,
          },
          input: {
            color: tokens.textPrimary,
            "&::placeholder": {
              color: tokens.textMuted,
              opacity: 1,
            },
          },
        },
      },
      MuiInputLabel: {
        styleOverrides: {
          root: {
            color: tokens.textSecondary,
            fontWeight: 500,
            "&.Mui-focused": {
              color: tokens.accent,
            },
          },
        },
      },
      MuiFormHelperText: {
        styleOverrides: {
          root: {
            color: tokens.textSecondary,
            textShadow: tokens.textShadow,
          },
        },
      },
      MuiAutocomplete: {
        styleOverrides: {
          paper: {
            backgroundColor: tokens.glassBgMenu,
            backdropFilter: strongBlur,
            WebkitBackdropFilter: strongBlur,
            border: `1px solid ${tokens.glassBorder}`,
            boxShadow: tokens.glassShadow,
            color: tokens.textPrimary,
          },
          groupLabel: {
            backgroundColor: "transparent",
            color: tokens.textMuted,
            fontWeight: 600,
          },
        },
      },
      MuiDrawer: {
        styleOverrides: {
          paper: {
            backgroundColor: tokens.glassBgMenu,
            backdropFilter: strongBlur,
            WebkitBackdropFilter: strongBlur,
            borderLeft: `1px solid ${tokens.glassBorder}`,
            boxShadow: tokens.glassShadow,
            backgroundImage: "none",
            color: tokens.textPrimary,
          },
        },
      },
      MuiAlert: {
        styleOverrides: {
          root: {
            borderRadius: 12,
            backdropFilter: blurFilter,
            WebkitBackdropFilter: blurFilter,
            border: `1px solid ${tokens.glassBorder}`,
            "&.MuiAlert-colorError": {
              backgroundColor: tokens.isDark
                ? "rgba(127, 29, 29, 0.48)"
                : "rgba(254, 226, 226, 0.72)",
              color: tokens.isDark ? "#fecaca" : "#7f1d1d",
            },
            "&.MuiAlert-colorWarning": {
              backgroundColor: tokens.isDark
                ? "rgba(120, 53, 15, 0.48)"
                : "rgba(254, 243, 199, 0.74)",
              color: tokens.isDark ? "#fde68a" : "#78350f",
            },
            "&.MuiAlert-colorInfo": {
              backgroundColor: tokens.isDark
                ? "rgba(30, 58, 138, 0.44)"
                : "rgba(219, 234, 254, 0.72)",
              color: tokens.isDark ? "#dbeafe" : "#1e3a8a",
            },
            "&.MuiAlert-colorSuccess": {
              backgroundColor: tokens.isDark
                ? "rgba(20, 83, 45, 0.48)"
                : "rgba(220, 252, 231, 0.74)",
              color: tokens.isDark ? "#bbf7d0" : "#14532d",
            },
          },
        },
      },
      MuiSkeleton: {
        styleOverrides: {
          root: {
            backgroundColor: tokens.isDark
              ? "rgba(255, 255, 255, 0.12)"
              : "rgba(15, 23, 42, 0.10)",
          },
        },
      },
      MuiDivider: {
        styleOverrides: {
          root: {
            borderColor: tokens.glassDivider,
          },
        },
      },
      MuiIconButton: {
        styleOverrides: {
          root: {
            color: tokens.textPrimary,
          },
        },
      },
      MuiSwitch: {
        styleOverrides: {
          track: {
            backgroundColor: tokens.isDark
              ? "rgba(255, 255, 255, 0.28)"
              : "rgba(15, 23, 42, 0.24)",
          },
        },
      },
      MuiSlider: {
        styleOverrides: {
          rail: {
            backgroundColor: tokens.isDark
              ? "rgba(255, 255, 255, 0.24)"
              : "rgba(15, 23, 42, 0.18)",
          },
        },
      },
    },
  });
}
