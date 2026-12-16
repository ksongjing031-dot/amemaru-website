import type { ComponentType } from 'react';
import { createBrowserRouter, type RouteObject } from 'react-router';
import { InitialLoading } from './components/layout/InitialLoading';
import { Layout } from './components/layout/Layout';
import { RouteError } from './components/layout/RouteError';
import HomePage from './pages/HomePage';

/** ページを必要になったときに読み込む（最初の表示を軽くするため） */
function page(load: () => Promise<{ default: ComponentType }>): Pick<RouteObject, 'lazy'> {
  return {
    lazy: async () => {
      const module = await load();
      return { Component: module.default };
    },
  };
}

export const routes: RouteObject[] = [
  {
    path: '/',
    Component: Layout,
    ErrorBoundary: RouteError,
    HydrateFallback: InitialLoading,
    children: [
      { index: true, Component: HomePage },
      { path: 'start', ...page(() => import('./pages/StartPage')) },
      { path: 'news', ...page(() => import('./pages/NewsListPage')) },
      { path: 'news/:id', ...page(() => import('./pages/NewsDetailPage')) },
      { path: 'rules', ...page(() => import('./pages/RulesPage')) },
      { path: 'system', ...page(() => import('./pages/SystemListPage')) },
      { path: 'system/:slug', ...page(() => import('./pages/SystemDetailPage')) },
      { path: 'jobs', ...page(() => import('./pages/JobListPage')) },
      { path: 'jobs/:slug', ...page(() => import('./pages/JobDetailPage')) },
      { path: 'guide', ...page(() => import('./pages/GuidePage')) },
      { path: 'guide/floors/:number', ...page(() => import('./pages/FloorPage')) },
      { path: 'guide/bosses/:id', ...page(() => import('./pages/BossPage')) },
      { path: 'contact', ...page(() => import('./pages/ContactPage')) },
      { path: 'contact/complete', ...page(() => import('./pages/ContactCompletePage')) },
      { path: 'privacy', ...page(() => import('./pages/PrivacyPage')) },
      { path: '*', ...page(() => import('./pages/NotFoundPage')) },
    ],
  },
  {
    // 管理画面（公開ページとは別のファイルにして、ふつうの訪問者には読み込ませない）
    path: '/admin',
    lazy: async () => {
      const { AdminLayout } = await import('./admin/AdminLayout');
      return { Component: AdminLayout };
    },
    ErrorBoundary: RouteError,
    HydrateFallback: InitialLoading,
    children: [
      { index: true, ...page(() => import('./admin/AdminHomePage')) },
      { path: 'login', ...page(() => import('./admin/AdminLoginPage')) },
      { path: 'floors', ...page(() => import('./admin/FloorsPage')) },
      { path: 'ultimates', ...page(() => import('./admin/UltimatesPage')) },
      { path: 'inquiries', ...page(() => import('./admin/InquiriesPage')) },
      { path: 'inquiries/:id', ...page(() => import('./admin/InquiryDetailPage')) },
      { path: 'site/:name', ...page(() => import('./admin/SiteContentPage')) },
      { path: 'c/*', ...page(() => import('./admin/CollectionPage')) },
      { path: 'd/*', ...page(() => import('./admin/DocEditPage')) },
      { path: 'new/*', ...page(() => import('./admin/DocEditPage')) },
      { path: '*', ...page(() => import('./pages/NotFoundPage')) },
    ],
  },
];

export const router = createBrowserRouter(routes);
