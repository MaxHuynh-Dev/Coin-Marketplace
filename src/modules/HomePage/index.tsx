'use client';

import { Breadcrumb, Layout, theme } from 'antd';
import type React from 'react';
import { BinancePriceTicker } from './BinancePriceTicker';

const { Content } = Layout;

function HomePage(): React.ReactElement {
  const {
    token: { colorBgContainer, borderRadiusLG }
  } = theme.useToken();

  return (
    <Content style={{ padding: '0 48px' }}>
      <Breadcrumb
        style={{ margin: '16px 0' }}
        items={[{ title: 'Home' }, { title: 'List' }, { title: 'App' }]}
      />
      <div
        style={{
          background: colorBgContainer,
          minHeight: 280,
          padding: 24,
          borderRadius: borderRadiusLG
        }}
      >
        <BinancePriceTicker />
      </div>
    </Content>
  );
}

export default HomePage;
