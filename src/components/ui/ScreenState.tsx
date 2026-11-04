"use client";

import { Button } from "./Button";
import { Icon, type IconName } from "./Icon";
import { Spinner } from "./Spinner";
import { Screen } from "./Screen";
import { colors } from "@/constants/theme";

/** Full-screen spinner. */
export function LoadingScreen({ label }: { label?: string }) {
  return (
    <Screen className="items-center justify-center">
      <Spinner size={36} color={colors.brand} />
      {label ? <p className="mt-3 text-sm text-ink/60">{label}</p> : null}
    </Screen>
  );
}

/** Full-screen message with an optional action, for errors and empty states. */
export function MessageScreen({
  icon = "alert-circle",
  title,
  body,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
}: {
  icon?: IconName;
  title: string;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}) {
  return (
    <Screen className="items-center justify-center px-8">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-brand-light">
        <Icon name={icon} size={30} color={colors.brandInk} />
      </div>
      <h1 className="mb-2 text-center text-xl font-bold text-ink">{title}</h1>
      {body ? <p className="mb-6 whitespace-pre-line text-center text-sm leading-5 text-ink/60">{body}</p> : null}
      <div className="flex w-full max-w-sm flex-col gap-3">
        {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} /> : null}
        {secondaryLabel && onSecondary ? <Button label={secondaryLabel} onPress={onSecondary} variant="secondary" /> : null}
      </div>
    </Screen>
  );
}
