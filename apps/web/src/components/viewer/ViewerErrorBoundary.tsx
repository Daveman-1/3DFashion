"use client";

import React from "react";

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ViewerErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || "Unexpected WebGL rendering error.",
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-[#eae6df] p-8 text-center">
          <div className="max-w-md rounded-2xl border border-zinc-900/10 bg-white/80 p-6 shadow-sm backdrop-blur-md">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-zinc-500">
              3D Viewport Notice
            </p>
            <h2 className="mt-2 text-lg font-medium text-zinc-900">
              Unable to initialize the 3D fitting room
            </h2>
            <p className="mt-2 text-sm text-zinc-600">{this.state.message}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: "" })}
              className="mt-4 rounded-full bg-zinc-900 px-5 py-2 text-xs font-medium uppercase tracking-wider text-white transition hover:bg-zinc-800"
            >
              Retry Viewport
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
