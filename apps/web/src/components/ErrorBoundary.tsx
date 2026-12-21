import React from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "./ui";

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || "Unexpected rendering error" };
  }

  componentDidCatch(error: Error) {
    console.error("Twiggy Genie ErrorBoundary:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#FFFBF7] p-6">
          <div className="max-w-md rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="text-lg font-bold text-stone-900">Something went wrong</h1>
            <p className="mt-2 text-sm text-stone-600">{this.state.message}</p>
            <Button
              className="mt-6"
              onClick={() => {
                this.setState({ hasError: false, message: "" });
                window.location.href = "/";
              }}
            >
              Return Home
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
