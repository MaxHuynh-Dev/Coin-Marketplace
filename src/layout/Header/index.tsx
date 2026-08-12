'use client';

import { ROUTER } from '@Constants/router';
import { Layout, Menu } from 'antd';
import type React from 'react';

const { Header } = Layout;

const items = Array.from({ length: 15 }).map((_, index) => ({
  key: index + 1,
  label: `nav ${index + 1}`
}));

function HeaderWrapper(): React.ReactElement {
  return (
    <Header style={{ display: 'flex', alignItems: 'center' }}>
      <div className="demo-logo" />
      <Menu
        theme="dark"
        mode="horizontal"
        defaultSelectedKeys={['2']}
        items={items}
        style={{ flex: 1, minWidth: 0 }}
      />
    </Header>
  );
}

export default HeaderWrapper;
