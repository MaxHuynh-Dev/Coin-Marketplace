import GridDebug from '@Components/GridDebug';
import SmoothScroll from '@Components/SmoothScroll';
import Header from '@Layout/Header';
import { AntdRegistry } from '@ant-design/nextjs-registry';
import { Layout } from 'antd';
import type React from 'react';
import type { PropsWithChildren } from 'react';

export default function MainLayout({ children }: PropsWithChildren): React.ReactElement {
  return (
    <SmoothScroll>
      <AntdRegistry>
        <Layout>
          <Header />
          {children}
        </Layout>
      </AntdRegistry>
      <GridDebug />
    </SmoothScroll>
  );
}
