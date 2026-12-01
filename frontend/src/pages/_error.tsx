import ErrorScreen from "@/components/ui/error-screen";
import type { NextPageContext } from "next";
import Head from "next/head";

export default function ErrorPage({ statusCode }: { statusCode?: number }) {
  return (
    <>
      <Head>
        <title>Something went wrong | Mountaineer Housing Hub</title>
        <meta name="robots" content="noindex" />
      </Head>
      <ErrorScreen statusCode={statusCode} />
    </>
  );
}

ErrorPage.getInitialProps = ({ res, err }: NextPageContext) => ({
  statusCode: res?.statusCode ?? err?.statusCode ?? 500,
});
