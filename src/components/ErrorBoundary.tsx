import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  public state: State = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): State {
    let readable = 'Si è verificato un errore imprevisto durante l’esecuzione.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string };
      if (parsed?.error) {
        if (parsed.error.toLowerCase().includes('permission')) {
          readable =
            'Permessi insufficienti per completare l’operazione sul database. Verifica di aver effettuato l’accesso con il tuo account Google.';
        } else {
          readable = parsed.error;
        }
      }
    } catch {
      if (error.message) readable = error.message;
    }
    return { hasError: true, message: readable };
  }

  public componentDidCatch(error: Error) {
    console.error('Applicazione bloccata da ErrorBoundary:', error);
  }

  private handleReload = () => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0d0914] text-[#f8f5fc] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#171126] border border-white/12 rounded-2xl p-8 space-y-5">
            <h1 className="font-display text-3xl tracking-wide text-white">
              Interruzione imprevista
            </h1>
            <p className="text-sm leading-relaxed text-[#d7cfe6]">{this.state.message}</p>
            <button
              type="button"
              onClick={this.handleReload}
              className="px-5 py-2.5 rounded-lg bg-[#ff6b9d] text-[#140c1f] font-semibold text-sm hover:bg-[#ff85ae] transition-colors cursor-pointer whitespace-nowrap"
            >
              Ricarica pagina
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
