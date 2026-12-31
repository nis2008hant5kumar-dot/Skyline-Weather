import { useState } from "react";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Alert from "@mui/material/Alert";
import DeleteIcon from "@mui/icons-material/Delete";
import SendIcon from "@mui/icons-material/Send";
import type { GlassTokens } from "../utils/weatherAtmosphere";

interface ButtonTestProps {
  glass: GlassTokens;
}

/**
 * Module 1 Hands-On Exercise:
 * ButtonTest component with three MUI buttons:
 * 1. A red "Delete" button with a Trash icon.
 * 2. A green "Submit" button with a Send icon.
 * 3. An outlined disabled button.
 */
export default function ButtonTest({ glass }: ButtonTestProps) {
  const [feedback, setFeedback] = useState<{
    severity: "error" | "success" | "info";
    text: string;
  } | null>(null);

  return (
    <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-8">
        <Typography
          variant="h4"
          component="h1"
          sx={{
            color: glass.textPrimary,
            fontSize: { xs: "1.6rem", sm: "2rem" },
          }}
        >
          Module 1 · ButtonTest
        </Typography>
        <Typography
          variant="body1"
          sx={{ color: glass.textSecondary, mt: 1, maxWidth: 640 }}
        >
          Standard Material UI buttons configured with color variants, leading and trailing icons, and disabled state styling.
        </Typography>
      </div>

      <Card className="rounded-2xl">
        <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
          <div className="flex flex-wrap items-center gap-4">
            <Button
              variant="contained"
              color="error"
              startIcon={<DeleteIcon />}
              onClick={() =>
                setFeedback({
                  severity: "error",
                  text: "Delete button clicked — triggered red error-variant MUI Button with DeleteIcon.",
                })
              }
              sx={{ whiteSpace: "nowrap" }}
            >
              Delete
            </Button>

            <Button
              variant="contained"
              color="success"
              endIcon={<SendIcon />}
              onClick={() =>
                setFeedback({
                  severity: "success",
                  text: "Submit button clicked — triggered green success-variant MUI Button with SendIcon.",
                })
              }
              sx={{ whiteSpace: "nowrap" }}
            >
              Submit
            </Button>

            <Button variant="outlined" disabled sx={{ whiteSpace: "nowrap" }}>
              Disabled Action
            </Button>
          </div>

          <div
            className="mt-6 pt-5 grid grid-cols-1 md:grid-cols-3 gap-6 text-sm"
            style={{
              borderTop: `1px solid ${glass.glassDivider}`,
              textShadow: glass.textShadow,
            }}
          >
            <div>
              <p
                className="font-semibold"
                style={{ color: glass.textPrimary }}
              >
                1. Delete
              </p>
              <p className="mt-1" style={{ color: glass.textSecondary }}>
                Contained error variant (red) paired with a leading Trash icon.
              </p>
            </div>
            <div>
              <p
                className="font-semibold"
                style={{ color: glass.textPrimary }}
              >
                2. Submit
              </p>
              <p className="mt-1" style={{ color: glass.textSecondary }}>
                Contained success variant (green) paired with a trailing Send icon.
              </p>
            </div>
            <div>
              <p
                className="font-semibold"
                style={{ color: glass.textPrimary }}
              >
                3. Disabled
              </p>
              <p className="mt-1" style={{ color: glass.textSecondary }}>
                Outlined variant locked in the disabled state for unavailable actions.
              </p>
            </div>
          </div>

          {feedback && (
            <div className="mt-6">
              <Alert
                severity={feedback.severity}
                onClose={() => setFeedback(null)}
              >
                {feedback.text}
              </Alert>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
