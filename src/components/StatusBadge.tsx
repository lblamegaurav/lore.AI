export type CaseStatus = "completed" | "ongoing" | "new";

interface StatusBadgeProps {
  status: CaseStatus;
  label?: string;
}

export function StatusBadge({ status, label }: StatusBadgeProps) {
  const styles: Record<CaseStatus, { dot: string; badge: string; text: string }> = {
    completed: {
      dot: "bg-emerald-600",
      badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
      text: label ?? "Completed",
    },
    ongoing: {
      dot: "bg-amber-500",
      badge: "bg-amber-50 text-amber-800 border-amber-200",
      text: label ?? "Ongoing",
    },
    new: {
      dot: "bg-ink-brown",
      badge: "bg-beige text-ink-brown border-border-warm",
      text: label ?? "New Arrival",
    },
  };

  const current = styles[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${current.badge}`}
    >
      <span className={`w-2 h-2 rounded-full ${current.dot}`} />
      {current.text}
    </span>
  );
}
