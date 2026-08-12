import GridDebug from '@Components/GridDebug';
import SmoothScroll from '@Components/SmoothScroll';
import Header from '@Layout/Header';
import { AntdRegistry } from '@ant-design/nextjs-registry';
import type React from 'react';
import type { PropsWithChildren } from 'react';

export default function MainLayout({ children }: PropsWithChildren): React.ReactElement {
  return (
    <SmoothScroll>
      <AntdRegistry>
        <Header />
        {children}
      </AntdRegistry>
      <GridDebug />
    </SmoothScroll>
  );
}
