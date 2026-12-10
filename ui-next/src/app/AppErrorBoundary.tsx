import { Component, type ErrorInfo, type ReactNode } from "react";
import { selectServerVersion, useTrebell } from "../store/store";
import { describeError } from "./error-report";
import { ErrorScreen } from "./ErrorScreen";

interface BoundaryState {
  readonly failure: { readonly error: unknown; readonly at: Date } | null;
}

/**
 * The error boundary around the whole app (LAYOUT-ERROR-01): when the new UI breaks while drawing and nothing closer to the break
 * contains it, the window shows the error screen instead of a blank or half-drawn page. The screen draws from what the app already
 * holds (the server's version kept from the start), and the error also goes to the console.
 */
export class AppErrorBoundary extends Component<{ readonly children: ReactNode }, BoundaryState> {
  override state: BoundaryState = { failure: null };

  static getDerivedStateFromError(error: unknown): BoundaryState {
    return { failure: { error, at: new Date() } };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error(`Trebell Code's new UI stopped working: ${describeError(error).message}`, error, info.componentStack ?? "");
  }

  override render(): ReactNode {
    const { failure } = this.state;
    if (failure === null) return this.props.children;
    return <StoredVersionErrorScreen error={failure.error} occurredAt={failure.at} />;
  }
}

// The server's version as the store keeps it: a break in the app's first frame can come before /api/bootstrap answers, so the
// report takes the version once that answer, already asked for as the app started, arrives.
function StoredVersionErrorScreen({ error, occurredAt }: { readonly error: unknown; readonly occurredAt: Date }) {
  const serverVersion = useTrebell(selectServerVersion);
  return <ErrorScreen error={error} occurredAt={occurredAt} serverVersion={serverVersion} />;
}
