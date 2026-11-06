import { BellRing, Boxes, CircleAlert, Info, LogIn, ServerCog } from "lucide-react";
import { Navigate, useSearchParams } from "react-router";
import { apiUrl } from "@/api/client";
import { BrandMark } from "@/components/BrandMark";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useSession } from "./hooks";

// Error codes the API's login callback redirects with (handler/auth.go).
const errors: Record<string, string> = {
  provedor:
    "O provedor de identidade não concluiu o login (acesso negado ou cancelado).",
  "sem-acesso":
    "Sua conta não tem um perfil de acesso a esta plataforma. Peça ao administrador do SSO um dos papéis do Infra Lens (Visualizador, Operador ou Administrador).",
  login: "O login expirou ou não pôde ser validado. Tente de novo.",
  interno:
    "Não foi possível concluir o login agora. Tente de novo em instantes.",
};

// Only paths of this application; the API validates the destination again.
function safeNext(p: string | null): string {
  return p &&
    p.startsWith("/") &&
    !p.startsWith("//") &&
    !p.includes("\\") &&
    !p.startsWith("/login")
    ? p
    : "/";
}

export function LoginPage() {
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const session = useSession();
  if (session.data && !session.isError) return <Navigate to={next} replace />;

  const code = params.get("erro");
  const error = code ? (errors[code] ?? errors.interno) : null;
  const ended = !error && params.get("sessao") === "encerrada";
  return (
    <main className="grid min-h-svh lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      {/* Always the dark console, as the reference's hero; decorative copy, the form is on the right. */}
      <section
        aria-label="Infra Lens"
        className="dark grid-backdrop relative hidden flex-col justify-between gap-10 overflow-hidden p-12 text-foreground lg:flex xl:p-16"
      >
        <BrandMark />
        <div className="max-w-xl space-y-6">
          <p className="kicker">Monitoramento de infraestrutura</p>
          <p className="text-[44px] leading-[1.04] font-bold tracking-[-0.035em] xl:text-[52px]">
            Servidores e containers{" "}
            <span className="text-brand-text">sob controle.</span>
          </p>
          <p className="max-w-md text-md leading-relaxed text-muted-foreground">
            Coleta por SSH, sem agentes: métricas, alertas, incidentes e
            notificações num só lugar.
          </p>
        </div>
        <ul className="grid max-w-2xl gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-3">
          {[
            { icon: ServerCog, title: "Sem agentes", text: "Nada instalado nos servidores monitorados." },
            { icon: Boxes, title: "Docker", text: "Containers observados pelo SSH, sem expor a API do Docker." },
            { icon: BellRing, title: "Notificações", text: "Webhooks e push no navegador com novas tentativas." },
          ].map(({ icon: Icon, title, text }) => (
            <li key={title} className="space-y-1.5 bg-card p-4">
              <Icon aria-hidden className="size-5 text-brand-text" />
              <p className="text-sm font-semibold">{title}</p>
              <p className="text-xs leading-relaxed text-muted-foreground">{text}</p>
            </li>
          ))}
        </ul>
      </section>
      <div className="grid-backdrop grid place-items-center px-4 py-10 lg:bg-none">
        <div className="panel w-full max-w-sm space-y-7 rounded-xl p-8">
          <div className="lg:hidden">
            <BrandMark />
          </div>
          <div className="space-y-2">
            <p className="kicker">Acesso</p>
            <h1 className="text-[28px] leading-tight font-bold tracking-[-0.025em]">
              Entrar
            </h1>
            <p className="text-sm text-muted-foreground">
              Use sua conta do SSO. O que você pode ver e fazer depende dos
              papéis atribuídos a você no provedor de identidade.
            </p>
          </div>
          {error && (
            <Alert variant="destructive" role="alert">
              <CircleAlert aria-hidden />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {ended && (
            <Alert role="status">
              <Info aria-hidden />
              <AlertDescription>
                Sua sessão terminou. Entre de novo para continuar.
              </AlertDescription>
            </Alert>
          )}
          <Button asChild size="lg" className="w-full">
            <a
              href={`${apiUrl("/auth/login")}?redirect_uri=${encodeURIComponent(next)}`}
            >
              <LogIn aria-hidden /> Entrar com SSO
            </a>
          </Button>
        </div>
      </div>
    </main>
  );
}
