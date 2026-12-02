import SiteLayout from "@/components/navigation/site-layout";
import { ComparisonProvider } from "@/components/properties/comparison-provider";
import { AccountProvider } from "@/components/ui/account-provider";
import { AuthProvider } from "@/components/ui/auth-provider";
import ErrorBoundary from "@/components/ui/error-boundary";
import { Provider } from "@/components/ui/provider";
import WelcomeGuide from "@/components/ui/welcome-guide";
import "@/styles/globals.css";
import type { AppProps } from "next/app";

export default function App({ Component, pageProps, router }: AppProps) {
  return (
    <ErrorBoundary>
      <Provider>
        <AuthProvider>
          <AccountProvider>
            <ComparisonProvider>
              <WelcomeGuide />
              <SiteLayout map={router.pathname === "/map"}>
                <Component {...pageProps} />
              </SiteLayout>
            </ComparisonProvider>
          </AccountProvider>
        </AuthProvider>
      </Provider>
    </ErrorBoundary>
  );
}
