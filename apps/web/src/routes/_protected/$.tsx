import { createFileRoute } from "@tanstack/react-router";

import { AppHeader } from "../../app/header";
import { Layout } from "../../app/layout";
import { SideBar } from "../../app/sidebar";
import { BottomTabs } from "../../features/app-shell/components/bottom-tabs";
import { pageTitle } from "../../features/navigation/lib/page-title";
import { NotFoundScreen } from "../../features/not-found/not-found-screen";

export const Route = createFileRoute("/_protected/$")({
  head: () => pageTitle("ページが見つかりません"),
  component: () => (
    <Layout
      renderBottomTab={() => <BottomTabs />}
      renderHeader={() => <AppHeader />}
      renderSideBar={() => <SideBar />}
    >
      <NotFoundScreen />
    </Layout>
  ),
});
