import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  devLoginUrl,
  isDevLoginEnabled,
  resumeDevLogin,
} from "@/lib/dev-login";

/** Shown on the sign-in page after you sign out in local dev-login mode. */
export function DevLoginButton({ destination }: { destination: string }) {
  const { t } = useTranslation();
  if (!isDevLoginEnabled()) return null;

  return (
    <div className="pb-4">
      <Button
        type="button"
        className="w-full"
        onClick={() => {
          resumeDevLogin();
          window.location.href = devLoginUrl(
            new URL(destination, window.location.origin).href,
          );
        }}
      >
        {t("auth:signIn.devLogin")}
      </Button>
    </div>
  );
}
